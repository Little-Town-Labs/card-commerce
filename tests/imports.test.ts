import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sampleImport, type ImportPreview, type Observation } from '@card/contracts';
import { fixture, fixtureEdit, race, stockItem, type Client } from './support.ts';

const api = await fixture();
const preview = '/imports/preview';
const inspect = (
  owner: Client,
  locationId: string,
  rows: Observation[] = sampleImport(),
): Promise<ImportPreview> => owner.post(preview, { locationId, rows });
test('an owner sees three proposals for nine fictional rows with counts kept separate, never changed stock', async () => {
  const { owner, locationId } = await api.store();
  const r = await inspect(owner, locationId);
  assert.equal(r.blocked, false);
  assert.equal(r.groups.length, 3);
  const box = r.groups.find((g) => g.code === 'PRISM-BX')!;
  assert.deepEqual(
    box.rows.map((x) => x.quantity),
    [6, 5, 6],
  );
  assert.deepEqual(box.issues, ['Different counts']);
  const rows = sampleImport().slice(0, 2);
  rows[1]!.priceCents = 6600;
  rows[1]!.code = rows[1]!.code.toLowerCase();
  const partial = await inspect(owner, locationId, rows);
  assert.deepEqual(partial.groups[0]!.issues, [
    'Missing Lightspeed',
    'Different prices',
    'Different counts',
  ]);
  assert.equal(partial.groups.length, 1);
  assert.equal((await owner.workspace()).items.length, 0);
  await api.client().post(preview, { locationId, rows }, 401);
  const manager = api.client();
  await manager.login('manager');
  await manager.post(preview, { locationId: (await manager.workspace()).locationId, rows }, 403);
  const other = await api.store();
  await other.owner.post(preview, { locationId, rows }, 404);
});
test('conflicting IDs, product families, variants, barcode namespace and unsupported stock are visible blockers', async () => {
  const { owner, locationId } = await api.store();
  async function reject(edit: (batch: Observation[]) => void, reason: RegExp) {
    const rows = sampleImport();
    edit(rows);
    const result = await inspect(owner, locationId, rows);
    assert.equal(result.blocked, true);
    assert.match(result.groups.flatMap((g) => g.blockers).join(' '), reason);
  }
  await reject((r) => (r[3]!.sourceId = r[0]!.sourceId), /Duplicate source ID/);
  await reject((r) => (r[0]!.name = 'Other product'), /Product details differ/);
  await reject((r) => r.push({ ...r[2]!, sourceId: 'OTHER' }), /Duplicate source row/);
  await reject((r) => r.slice(0, 3).forEach((x) => (x.kind = 'single')), /Unsupported/);
  await reject((r) => r.slice(3, 6).forEach((x) => (x.name = 'Different product')), /Product key/);
  await reject((r) => r.slice(3, 6).forEach((x) => (x.variant = 'BLACK')), /Duplicate variant/);
  await reject((r) => r.slice(3, 6).forEach((x) => (x.barcode = 'prism-bx')), /Barcode or SKU/);
  await reject((r) => r.slice(3, 6).forEach((x) => (x.barcode = '990003')), /Barcode or SKU/);
  await reject((r) => r.slice(3, 6).forEach((x) => (x.barcode = x.code)), /Barcode or SKU/);
  const other = await api.store();
  await stockItem(other.owner, other.locationId, 'PRISM-BX');
  assert.equal((await inspect(owner, locationId)).blocked, false);
  await stockItem(owner, locationId, '990002');
  await reject(() => {}, /Already in the catalog/);
  assert.equal((await owner.workspace()).items.length, 1);
});
test('unknown fields, malformed money, native data and out-of-bounds batches are rejected safely', async () => {
  const { owner, locationId } = await api.store();
  const row = sampleImport()[0]!;
  for (const change of [
    { source: 'Other' },
    { sourceId: '' },
    { phone: 'fake' },
    { apiKey: 'synthetic' },
    { quantity: 1.2 },
    { quantity: 1000001 },
    { priceCents: -5 },
  ]) {
    await owner.post(preview, { locationId, rows: [{ ...row, ...change }] }, 400);
  }
  await owner.post(preview, { locationId, rows: [] }, 400);
  await owner.post(preview, { locationId, rows: Array(97).fill(row) }, 400);
  const large = Array(96).fill({
    ...row,
    name: 'g'.repeat(89),
    variant: 'v'.repeat(89),
    collection: 'q'.repeat(89),
  });
  assert.ok(Buffer.byteLength(JSON.stringify(large)) > 40960);
  await owner.post(preview, { locationId, rows: large }, 413);
  await owner.post(preview, { locationId, raw: 'x'.repeat(70000) }, 413);
});

const review = '/imports/review';
const choice = { code: 'PRISM-BX', source: 'Shopify', reason: 'Checked a synthetic physical count' };
async function plan(owner: Client, locationId: string, rows = sampleImport()) {
  const { preview } = await inspect(owner, locationId, rows);
  return { locationId, rows, preview, choices: [choice] };
}
test('each decision names an observed source and reason, cannot change preview identity, and freezes count and price', async () => {
  const { owner, locationId } = await api.store();
  const rows = sampleImport().slice(0, 2);
  rows[1]!.priceCents = 4200;
  const body = await plan(owner, locationId, rows);
  for (const choices of [
    [],
    [{ ...choice, source: 'Lightspeed' }],
    [choice, choice],
    [choice, { ...choice, code: 'UNKNOWN' }],
  ]) {
    await owner.post(review, { ...body, choices }, 409);
  }
  await owner.post(review, { ...body, choices: [{ ...choice, reason: '   ' }] }, 400);
  await owner.post(review, { ...body, rows: [rows[0], { ...rows[1], quantity: 6 }] }, 409);
  const other = await owner.post('/locations', { name: 'Annex' });
  await owner.post(review, { ...body, locationId: other.id }, 409);
  const key = randomUUID();
  const reviewed = await owner.post(review, body, 201, key);
  assert.deepEqual(await owner.post(review, body, 201, key), reviewed);
  await owner.post(review, { ...body, choices: [{ ...choice, source: 'Cart.com' }] }, 409, key);
  assert.deepEqual(
    reviewed.items.map(
      ({ quantity, priceCents, sourceId, reason }: Observation & { reason: string }) => [
        quantity,
        priceCents,
        sourceId,
        reason,
      ],
    ),
    [[5, 4200, rows[1]!.sourceId, choice.reason]],
  );
  assert.equal((await owner.workspace()).items.length, 0);
});
test('review rejects a changed catalog and refuses automatic resolution of conflicting identities', async () => {
  const { owner, locationId } = await api.store();
  const idConflict = sampleImport();
  idConflict[1]!.barcode = '123000';
  await owner.post(review, await plan(owner, locationId, idConflict), 409);
  const body = await plan(owner, locationId);
  const manager = api.client();
  await manager.login('manager');
  await manager.post(review, body, 403);
  const r = await owner.post(review, body);
  assert.equal(r.items.length, 3);
  assert.equal(r.items[1].quantity, 20);
  await stockItem(owner, locationId, 'NIMBUS-B', 2);
  await owner.post(review, body, 409);
});

const apply = '/imports/apply';
const history = (id: string) => '/imports?locationId=' + id;
async function prepared(owner: Client, locationId: string, rows = sampleImport()) {
  const { reviewId } = await owner.post(review, await plan(owner, locationId, rows));
  return { reviewId, locationId };
}
test('commits only the reviewed quantities with provenance, same-key recovery, linked variants and export across locations', async () => {
  const { owner, locationId } = await api.store();
  const body = await prepared(owner, locationId);
  const manager = api.client();
  await manager.login('manager');
  await manager.post(apply, body, 403);
  await manager.get(history(locationId), 403);
  const other = await api.store();
  await other.owner.post(apply, { ...body, locationId: other.locationId }, 404);
  const annex = await owner.post('/locations', { name: 'Annex' });
  await owner.post(apply, { ...body, locationId: annex.id }, 404);
  await owner.post(apply, { ...body, quantity: 88 }, 400);
  const key = randomUUID();
  const committed = await owner.post(apply, body, 201, key);
  assert.deepEqual(await owner.post(apply, body, 201, key), committed);
  await owner.post(apply, body, 409);
  const ws = await owner.workspace(locationId);
  const otherLocation = await owner.workspace(annex.id);
  assert.equal(otherLocation.history.length, 0);
  assert.ok(otherLocation.items.every((i) => i.onHand === 0));
  assert.equal(ws.items.length, 3);
  assert.equal(new Set(ws.items.map((x) => x.productId)).size, 2);
  assert.equal(ws.items.find((x) => x.code === 'PRISM-BX')?.onHand, 5);
  assert.equal(
    ws.items.reduce((s, i) => s + i.onHand, 0),
    40,
  );
  assert.equal(ws.history.length, 3);
  assert.ok(ws.history.every((r) => r.operationId === key));
  const entries = await owner.get(history(locationId));
  assert.equal(entries.length, 1);
  assert.equal(entries[0].rows.length, 9);
  assert.equal(entries[0].items[0].reason, choice.reason);
  assert.deepEqual(await owner.get(history(annex.id)), []);
  assert.equal((await inspect(owner, annex.id, sampleImport().reverse())).blocked, true);
  const changed = sampleImport()
    .slice(0, 3)
    .map((x) => ({ ...x, productKey: 'ANOTHER', code: 'NEW', name: 'Different', barcode: null }));
  assert.ok(
    (await inspect(owner, locationId, changed)).groups[0]!.blockers.includes(
      'Source ID already imported',
    ),
  );
  const file = await owner.post('/reports/export', {});
  assert.equal(file.counts.import_batches, 1);
  assert.equal(file.counts.import_links, 9);
  assert.equal(file.datasets.import_batches[0].decisions[0].reason, choice.reason);
  assert.deepEqual(
    file.datasets.import_links.map((l: { source_id: string }) => l.source_id).sort(),
    sampleImport()
      .map((r) => r.sourceId)
      .sort(),
  );
  assert.equal((await other.owner.post('/reports/export', {})).counts.import_links, 0);
  const newPlan = await prepared(other.owner, other.locationId);
  await other.owner.post(apply, newPlan);
});
test('two concurrent approved batches cannot double-count and a stale review cannot partially write', async () => {
  const { owner, locationId } = await api.store();
  const first = await prepared(owner, locationId);
  const second = await prepared(owner, locationId);
  const replies = await race(owner, [
    [apply, first],
    [apply, second],
  ]);
  assert.deepEqual(replies.map((x) => x.status).sort(), [201, 409]);
  assert.equal((await owner.workspace()).history.length, 3);
  const stale = await api.store();
  const pending = await prepared(stale.owner, stale.locationId);
  await stockItem(stale.owner, stale.locationId, 'NIMBUS-B', 1);
  await stale.owner.post(apply, pending, 409);
  assert.equal((await stale.owner.workspace()).items.length, 1);
  assert.deepEqual(await stale.owner.get(history(stale.locationId)), []);
});
test('a late constraint failure rolls back the entire opening and a zero stock item retains links without a movement', async () => {
  const { owner, locationId } = await api.store();
  const rows = sampleImport();
  rows[8]!.sourceId = 'REJECT-THIS-TEST-ONLY';
  const bad = await prepared(owner, locationId, rows);
  // Fail the very last insert on the disposable test schema.
  await fixtureEdit(
    "ALTER TABLE import_links ADD CONSTRAINT synthetic_refusal CHECK(source_id<>'REJECT-THIS-TEST-ONLY') NOT VALID",
    [],
  );
  await owner.post(apply, bad, 400);
  assert.equal((await owner.workspace()).items.length, 0);
  assert.equal((await owner.workspace()).history.length, 0);
  const clear = await owner.post('/reports/export', {});
  assert.equal(clear.counts.import_links, 0);
  assert.equal(clear.counts.import_batches, 0);
  const fixed = sampleImport();
  fixed.slice(6).forEach((x) => (x.quantity = 0));
  const good = await prepared(owner, locationId, fixed);
  await owner.post(apply, good);
  assert.equal((await owner.workspace()).history.length, 2);
  assert.equal((await owner.post('/reports/export', {})).counts.import_links, 9);
});

test('opening counts reject control characters before trimming and malformed Unicode without losing valid text', async () => {
  const { owner, locationId } = await api.store();
  const row = sampleImport()[0]!;
  for (const change of [
    { code: 'PRISM-BX\t' },
    { productKey: '\nPRISM' },
    { barcode: ' 990001\r' },
    { name: 'Pack\n' },
    { variant: '\tMint' },
    { collection: 'A\u0085B' },
    { kind: 'box\u000b' },
    { name: '\ud800' },
    { sourceId: 'TEST\n' },
    { name: 'Bad\udfffvalue' },
  ]) {
    await owner.post(preview, { locationId, rows: [{ ...row, ...change }] }, 400);
  }
  const rows = [{ ...row, name: '  星 🌠  ', code: ' prism-bx ' }];
  const p = await inspect(owner, locationId, rows);
  assert.equal(p.groups[0]!.rows[0]!.name, '星 🌠');
  assert.equal(p.groups[0]!.code, 'PRISM-BX');
  const choice = { code: 'PRISM-BX', source: 'Cart.com', reason: '  Shelf check 🌠  ' };
  const input = { locationId, rows, preview: p.preview };
  for (const change of [{ code: 'PRISM-BX\n' }, { reason: '\tCorrect' }, { reason: '\ud800' }])
    await owner.post(review, { ...input, choices: [{ ...choice, ...change }] }, 400);
  const confirmed = await owner.post(review, { ...input, choices: [choice] });
  assert.equal(confirmed.items[0].reason, 'Shelf check 🌠');
  assert.equal(confirmed.items[0].name, '星 🌠');
  assert.equal((await owner.workspace()).items.length, 0);
});
