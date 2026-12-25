import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import {
  sourceSystems,
  type DailyObservation,
  type PilotReport,
  type SourceSystem,
} from '@card/contracts';
import { fixture, fixtureEdit, stockItem, type Client } from './support.ts';
import { previousReceipt } from './prior-receipt.ts';
import { activate, proposal, purchase } from './channel-fixture.ts';
const api = await fixture();
const compare = '/pilot/comparisons';
const path = (id: string) => '/pilot?locationId=' + id;
const read = (owner: Client, id: string, day?: string): Promise<PilotReport> =>
  owner.get(path(id) + (day ? '&day=' + day : ''));
function evidence(
  locationId: string,
  day: string,
  source: SourceSystem = 'Cart.com',
  reference = 'TEST-' + day,
): DailyObservation {
  return {
    locationId,
    day,
    source,
    reference,
    timezone: 'America/Chicago',
    orders: 0,
    netCents: '0',
    taxCents: '0',
    ...(source === 'Cart.com' ? { stock: [] } : {}),
  };
}
async function backdate(owner: Client, day: string) {
  const key = (await owner.workspace()).retailer.id;
  await fixtureEdit(
    "UPDATE skus SET created_at=($1::date+time '12:00') AT TIME ZONE 'America/Chicago' WHERE retailer_id=$2",
    [day, key],
  );
  await fixtureEdit(
    "UPDATE operations SET created_at=($1::date+time '12:00') AT TIME ZONE 'America/Chicago' WHERE retailer_id=$2",
    [day, key],
  );
}
test('a store comparison detects equal totals on different SKUs, keeps corrections and separates the three channels', async () => {
  const { owner, locationId } = await api.store();
  const a = await stockItem(owner, locationId, 'MOON', 5);
  const b = await stockItem(owner, locationId, 'SUN', 9);
  await owner.post('/sales', { locationId, items: [{ skuId: a, quantity: 1 }] });
  const listing = await activate(owner, proposal(locationId, b, 3));
  await owner.post('/channels/events', purchase(listing));
  const initial = await read(owner, locationId);
  const day = initial.selected;
  await backdate(owner, day);
  const wrong = {
    ...evidence(locationId, day),
    stock: [
      { code: 'SUN', quantity: 4 },
      { code: 'moon', quantity: 8 },
    ],
    orders: 1,
    netCents: '1085',
    taxCents: '36',
  };
  const key = randomUUID();
  const original = await owner.post(compare, wrong, 201, key);
  assert.deepEqual(await owner.post(compare, wrong, 201, key), original);
  const first = await read(owner, locationId);
  const cart = first.checks.find((c) => c.source === 'Cart.com')!;
  assert.equal(cart.state, 'different');
  assert.deepEqual(cart.differences.map((g) => g.code).sort(), ['MOON', 'SUN']);
  assert.deepEqual(first.checks.find((c) => c.source === 'Lightspeed')?.expected, {
    orders: 1,
    netCents: '499',
    taxCents: '0',
  });
  assert.equal(first.checks.find((c) => c.source === 'Shopify')!.state, 'missing');
  const right = {
    ...wrong,
    reference: 'CORRECTED',
    stock: [
      { code: 'MOON', quantity: 4 },
      { code: 'SUN', quantity: 8 },
    ],
  };
  await owner.post(compare, { ...right, reference: wrong.reference }, 409);
  await owner.post(compare, right);
  await owner.post(compare, { ...wrong, stock: wrong.stock.slice().reverse() });
  const current = await read(owner, locationId);
  assert.equal(current.checks[0]!.state, 'matched');
  assert.equal(current.history.length, 2);
  assert.equal(current.history[0]!.reference, 'CORRECTED');
  await owner.post(compare, {
    ...right,
    reference: 'OMISSION',
    stock: [
      { code: 'MOON', quantity: 4 },
      { code: 'EXTRA', quantity: 8 },
    ],
  });
  const mistakes = (await read(owner, locationId)).checks[0]!.differences;
  assert.deepEqual(mistakes.map((x) => x.code).sort(), ['EXTRA', 'SUN']);
});
test('only owners can compare complete local days with the exact source schema, date and location', async () => {
  const { owner, locationId } = await api.store();
  const r = await read(owner, locationId);
  const body = evidence(locationId, r.selected);
  const clerk = api.client();
  await clerk.login('manager');
  await clerk.get(path(locationId), 403);
  await clerk.post(compare, body, 403);
  const other = await api.store();
  await other.owner.post(compare, body, 404);
  await other.owner.get(path(locationId), 404);
  for (const changes of [
    { reference: '' },
    { taxCents: '1.23' },
    { netCents: Number.MAX_SAFE_INTEGER + 1 },
    { stock: undefined },
    { source: 'Shopify' },
    { unknown: 'no' },
    {
      stock: [
        { code: 'ABC', quantity: 2 },
        { code: 'abc', quantity: 1 },
      ],
    },
  ])
    await owner.post(compare, { ...body, ...changes }, 400);
  for (const day of [r.today, '2001-01-01']) await owner.post(compare, { ...body, day }, 400);
  await owner.post(compare, { ...body, timezone: 'UTC' }, 409);
  const atLimit = {
    ...body,
    stock: Array.from({ length: 10000 }, (_, i) => ({ code: 'TEST-' + i, quantity: 0 })),
  };
  await owner.post(compare, { ...atLimit, stock: [...atLimit.stock, { code: 'A', quantity: 1 }] }, 400);
  await owner.post(compare, atLimit);
  const output = await read(owner, locationId);
  assert.equal(output.checks[0]!.differences.length, 10000);
  assert.equal(output.history.length, 1);
  assert.equal((await read(other.owner, other.locationId)).history.length, 0);
});

test('a 30-day window needs all 90 observations, reevaluates corrections, late postings and timezone changes, never permits live cutover', async () => {
  const { owner, locationId } = await api.store();
  const base = await read(owner, locationId);
  assert.equal(base.days.length, 30);
  const oldest = base.days.at(-1)!.day;
  for (const { day } of base.days)
    for (const source of sourceSystems) {
      if (day !== oldest || source !== 'Shopify')
        await owner.post(compare, evidence(locationId, day, source));
    }
  const check = () => read(owner, locationId, oldest);
  const short = await check();
  assert.deepEqual([short.streak, short.matchedDays, short.complete], [29, 29, false]);
  assert.match(short.blockers.join(' '), /30 consecutive/);
  const last = evidence(locationId, oldest, 'Shopify');
  await owner.post(compare, { ...last, netCents: '-99' });
  const mismatch = await check();
  assert.equal(mismatch.streak, 29);
  assert.equal(mismatch.checks.find((c) => c.source === 'Shopify')!.differences[0]!.measure, 'netCents');
  await owner.post(compare, { ...last, reference: 'REVISED' });
  const all = await check();
  assert.deepEqual(
    [all.streak, all.matchedDays, all.complete, all.mode, all.cutoverAllowed],
    [30, 30, true, 'simulation', false],
  );
  for (const issue of [/No sales/, /device/i, /migration/i, /staff/i, /owner/i, /rollback/i])
    assert.match(all.blockers.join(' '), issue);
  const skuId = await stockItem(owner, locationId, 'LATE', 1);
  await owner.post('/sales', { locationId, items: [{ skuId, quantity: 1 }] });
  await backdate(owner, base.selected);
  const yesterday = await read(owner, locationId);
  assert.deepEqual([yesterday.matchedDays, yesterday.streak, yesterday.complete], [29, 0, false]);
  // A physical SKU exists from its creation onward even when its ending count is zero.
  await backdate(owner, oldest);
  const altered = await check();
  assert.deepEqual([altered.matchedDays, altered.streak, altered.complete], [0, 0, false]);
  assert.ok(altered.days.every((d) => d.states['Cart.com'] === 'different'));
  assert.equal(altered.days[0]!.states.Lightspeed, 'matched');
  assert.equal(altered.days.at(-1)!.states.Lightspeed, 'different');
  await owner.patch('/retailer', { name: 'Different zone', timezone: 'America/New_York' });
  const changed = await read(owner, locationId);
  assert.equal(changed.matchedDays, 0);
  assert.ok(changed.days.some((d) => d.states['Cart.com'] === 'stale'));
  assert.match(changed.blockers.join(' '), /time zone/);
  await owner.post('/pilot/switch', {}, 404);
});
test('holds, not-yet-verified updates, exception inbox, open register and shipping work are separate blockers', async () => {
  const { owner, locationId } = await api.store();
  const skuId = await stockItem(owner, locationId, 'NEW', 10);
  const items = [{ skuId, quantity: 1 }];
  const hold = await owner.post('/holds', { locationId, items });
  const listing = await activate(owner, proposal(locationId, skuId, 4));
  await owner.post('/channels/events', purchase(listing));
  await owner.post('/channels/events', purchase(listing, 5, 'ORDER-2', 'EVENT-2'));
  const { devicePost, proof } = await import('./device-fixture.ts');
  await devicePost(
    owner,
    'open',
    { locationId, name: 'Front', openingCents: 0, units: items, reader: null },
    proof(),
  );
  const r = await read(owner, locationId);
  for (const reason of [
    /active hold/i,
    /open register/i,
    /marketplace update/i,
    /inbox/i,
    /fulfillment/i,
  ])
    assert.match(r.blockers.join(' '), reason);
  await owner.post('/holds/' + hold.id + '/release', {});
  assert.doesNotMatch((await read(owner, locationId)).blockers.join(' '), /active hold/i);
});

const checkpoints = '/pilot/checkpoints',
  rehearsals = '/pilot/rehearsals';
async function boundary(owner: Client, locationId: string) {
  const request = { locationId };
  const key = randomUUID();
  const start = await owner.post(checkpoints, request, 201, key);
  assert.deepEqual(await owner.post(checkpoints, request, 201, key), start);
  return { locationId, checkpointId: start.id };
}
test('replay accounts for exact movements, a sale, partial refund and handover once, detects stale and wrong checkpoints', async () => {
  const { owner, locationId } = await api.store();
  const skuId = await stockItem(owner, locationId, 'OPEN', 6);
  const manager = api.client();
  await manager.login('manager');
  await manager.post(checkpoints, { locationId }, 403);
  await owner.post(rehearsals, { locationId, checkpointId: randomUUID() }, 409);
  const first = await boundary(owner, locationId);
  const current = await boundary(owner, locationId);
  await owner.post(rehearsals, first, 409);
  await manager.post(rehearsals, current, 403);
  const other = await api.store();
  await other.owner.post(rehearsals, { ...current, locationId: other.locationId }, 409);
  const sale = await owner.post('/sales', { locationId, items: [{ skuId, quantity: 3 }] });
  const returned = await owner.post('/orders/' + sale.id + '/returns', {
    restock: true,
    reason: 'Rehearsal',
    items: [{ skuId, quantity: 1 }],
  });
  const key = randomUUID();
  const replay = await owner.post(rehearsals, current, 201, key);
  assert.deepEqual(await owner.post(rehearsals, current, 201, key), replay);
  const state = await read(owner, locationId);
  const r = state.rehearsal!;
  assert.equal(state.checkpoint!.id, current.checkpointId);
  assert.deepEqual([r.matched, r.stale, r.differences], [true, false, []]);
  assert.deepEqual(
    r.operations.map((o) => o.operationId),
    [sale.id, returned.id],
  );
  const effects = r.operations.flatMap((o) => o.effects);
  assert.deepEqual(
    effects.filter((x) => x.kind === 'stock').map((x) => x.units),
    [-3, 1],
  );
  assert.deepEqual(
    effects.filter((x) => x.kind === 'capture' || x.kind === 'refund').map((x) => x.amountCents),
    ['1497', '499'],
  );
  assert.equal(effects.find((x) => x.kind === 'counter')?.units, 3);
  assert.equal((await owner.workspace()).items[0]!.onHand, 4);
  assert.doesNotMatch(state.blockers.join(' '), /current rollback/);
  await owner.post('/stock', { locationId, skuId, action: 'receive', quantity: 1 });
  assert.equal((await read(owner, locationId)).rehearsal?.stale, true);
  await owner.post(rehearsals, current);
  assert.equal((await read(owner, locationId)).rehearsal?.stale, false);
  await owner.patch('/retailer', { name: 'New zone', timezone: 'UTC' });
  assert.equal((await read(owner, locationId)).rehearsal?.stale, true);
  await owner.post(rehearsals, current, 409);
  const file = await owner.post('/reports/export', {});
  assert.equal(file.counts.pilot_rehearsals, 2);
  assert.equal(file.counts.pilot_checkpoints, 2);
});
test('preparation then shipment alone invalidates the last rehearsal and preserves the tracking reference', async () => {
  const { guest, guestOrder, shopFixture } = await import('./shop-fixture.ts');
  const { owner, locationId, site, buyer, skuId, shop } = await shopFixture(api);
  const items = [{ skuId, quantity: 1 }];
  const web = await guest(api.url, site + '/checkout', buyer, guestOrder(shop, items, 'shipping'));
  const request = await boundary(owner, locationId);
  const url = '/orders/' + web.data.id + '/fulfillment';
  await owner.post(url, { action: 'prepare', items, locationId });
  await owner.post(rehearsals, request);
  const before = (await read(owner, locationId)).rehearsal!;
  assert.equal(before.matched, true);
  assert.equal(before.operations[0]!.effects[0]!.kind, 'prepare');
  await owner.post(url, {
    action: 'ship',
    items,
    locationId,
    carrier: 'Test carrier',
    tracking: 'TEST-88',
  });
  assert.equal((await read(owner, locationId)).rehearsal!.stale, true);
  await owner.post(rehearsals, request);
  const after = (await read(owner, locationId)).rehearsal!;
  assert.equal(after.operations[1]!.effects[0]!.tracking, 'TEST-88');
  assert.equal(after.boundary.payments, before.boundary.payments);
  assert.equal(after.boundary.movements, before.boundary.movements);
  assert.notEqual(after.boundary.fulfillments, before.boundary.fulfillments);
  assert.equal(after.matched, true);
});
test('a balance inconsistent with the journal fails a rehearsal without altering physical stock', async () => {
  const { owner, locationId } = await api.store();
  const skuId = await stockItem(owner, locationId, 'DIFFERENCE', 8);
  const original = await boundary(owner, locationId);
  await owner.post('/stock', { action: 'receive', locationId, skuId, quantity: 1 });
  await fixtureEdit('UPDATE balances SET on_hand=6 WHERE sku_id=$1', [skuId]);
  await owner.post(rehearsals, original);
  const result = await read(owner, locationId);
  assert.equal(result.rehearsal!.matched, false);
  assert.ok(result.rehearsal!.differences.some((s) => s.includes(skuId)));
  assert.equal((await owner.workspace()).items[0]!.onHand, 6);
  assert.match(result.blockers.join(' '), /rollback/i);
  await owner.post(checkpoints, { locationId }, 409);
});

test('pending card, decline and replacement appear as distinct effects, a register at another location is excluded', async () => {
  const { owner, locationId } = await api.store();
  const { devicePost, proof, ticket } = await import('./device-fixture.ts');
  const skuId = await stockItem(owner, locationId, 'REG-A', 3);
  const other = await owner.post('/locations', { name: 'Annex' });
  const current = await boundary(owner, locationId);
  const second = await boundary(owner, other.id);
  const device = proof();
  const shift = await devicePost(
    owner,
    'open',
    {
      locationId,
      name: 'Ambler',
      openingCents: 0,
      units: [{ skuId, quantity: 2 }],
      reader: { count: 2, perTicketCents: 600, totalCents: 1200 },
    },
    device,
  );
  const t = ticket(shift, skuId, 1, 1, true);
  const orderId = t.operationId;
  await devicePost(owner, shift.id + '/tickets', t, device, 201, orderId);
  await owner.post('/register/' + shift.id + '/settle', { orderId, decision: 'decline' });
  assert.match((await read(owner, locationId)).blockers.join(' '), /declined payments/);
  await owner.post('/register/' + shift.id + '/settle', { orderId, decision: 'replace-cash' });
  await owner.post(rehearsals, current);
  const replay = (await read(owner, locationId)).rehearsal!;
  assert.equal(replay.matched, true);
  assert.equal(replay.operations.length, 3);
  assert.deepEqual(
    replay.operations
      .flatMap((o) => o.effects)
      .filter((e) => e.method)
      .map((e) => [e.kind, e.method, e.amountCents]),
    [
      ['pending', 'card', '499'],
      ['decline', 'card', '499'],
      ['capture', 'cash', '499'],
    ],
  );
  await owner.post(rehearsals, second);
  const unrelated = await read(owner, other.id);
  assert.deepEqual(unrelated.rehearsal?.operations, []);
  assert.doesNotMatch(unrelated.blockers.join(' '), /open registers/);
});

test('a receipt retained from before payment journals never makes a quiet day match', async () => {
  const { owner, locationId } = await api.store();
  const skuId = await stockItem(owner, locationId, 'PREVIOUS', 3);
  const initial = await read(owner, locationId);
  const day = initial.selected;
  await backdate(owner, day);
  await previousReceipt(await owner.workspace(), skuId, day);
  for (const source of sourceSystems) {
    const entry = evidence(locationId, day, source);
    if (entry.stock) entry.stock.push({ code: 'PREVIOUS', quantity: 2 });
    await owner.post(compare, entry);
  }
  const check = await read(owner, locationId);
  assert.equal(check.days[0]!.matched, false);
  assert.equal(check.days[0]!.states.Lightspeed, 'unresolved');
  assert.equal(check.days[0]!.states['Cart.com'], 'matched');
  assert.equal(check.days[0]!.states.Shopify, 'matched');
  assert.equal(check.checks.find((r) => r.source === 'Lightspeed')?.unjournaled, 1);
  assert.ok(check.blockers.some((s) => s.includes('without payment journals')));
  const report = await owner.get('/reports?locationId=' + locationId + '&from=' + day + '&to=' + day);
  assert.deepEqual(report.unjournaled, [{ day, receipts: 1, faceCents: '499' }]);
  assert.equal(report.totals.captured, '0');
  assert.equal(report.totals.margin, null);
  assert.equal(report.stock.onHand, 2);
  const before = await owner.post('/reports/export', {});
  assert.equal(before.datasets.sales[0].checkout, null);
  assert.equal(before.datasets.payment_events.length, 0);
  await owner.post('/sales', { locationId, items: [{ skuId, quantity: 1 }] });
  const today = await owner.get('/reports?locationId=' + locationId);
  assert.deepEqual(today.unjournaled, []);
  assert.equal(today.totals.captured, '499');
  const alternate = await owner.post('/locations', { name: 'Empty location' });
  assert.deepEqual(
    (await owner.get('/reports?locationId=' + alternate.id + '&from=' + day + '&to=' + day)).unjournaled,
    [],
  );
  const other = await api.store();
  assert.deepEqual(
    (await other.owner.get('/reports?locationId=' + other.locationId + '&from=' + day + '&to=' + day))
      .unjournaled,
    [],
  );
});
