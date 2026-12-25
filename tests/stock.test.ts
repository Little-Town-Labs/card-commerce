import { test } from 'node:test';
import { randomUUID } from 'node:crypto';
import assert from 'node:assert/strict';
import { fixtureEdit, fixture, race, stockItem } from './support.ts';
const api = await fixture();
test('identical receive requests replay once, divergent retries conflict and a count posts a delta', async () => {
  const { owner, locationId } = await api.store();
  const skuId = await stockItem(owner, locationId, 'ONE');
  const key = randomUUID();
  const input = { action: 'receive', quantity: 12, locationId, skuId };
  const attempts = await race(
    owner,
    [
      ['/stock', input],
      ['/stock', input],
    ],
    key,
  );
  assert.deepEqual(
    attempts.map((x) => x.status),
    [201, 201],
  );
  assert.deepEqual(attempts[0]!.data, attempts[1]!.data);
  await owner.post('/stock', { ...input, quantity: 14 }, 409, key);
  for (const quantity of [0, -1, 2.3, 1000001]) await owner.post('/stock', { ...input, quantity }, 400);
  await owner.post('/stock', { ...input, action: 'count', quantity: 10, reason: 'Cycle count' });
  const data = await owner.workspace();
  assert.equal(data.items[0]!.onHand, 10);
  assert.deepEqual(
    data.history.map((x) => x.delta),
    [-2, 12],
  );
  assert.equal(data.history[0]!.actor, data.member.name);
  assert.deepEqual(await owner.get('/reconciliation'), { differences: [] });
  await fixtureEdit('UPDATE balances SET on_hand=17 WHERE sku_id=$1', [skuId]);
  assert.deepEqual((await owner.get('/reconciliation')).differences, [
    { locationId, skuId, balance: 17, ledger: 10 },
  ]);
});
test('transfer never debits one side alone or crosses retailers', async () => {
  const { owner, locationId } = await api.store();
  const skuId = await stockItem(owner, locationId, 'TRANSFER', 10);
  const { id: destinationId } = await owner.post('/locations', { name: 'West' });
  const input = { action: 'transfer', locationId, skuId, destinationId, quantity: 3 };
  await owner.post('/stock', input);
  await owner.post('/stock', { ...input, quantity: 8 }, 409);
  await owner.post('/stock', { ...input, destinationId: locationId }, 400);
  const other = await api.store();
  await owner.post('/stock', { ...input, destinationId: other.locationId }, 404);
  await other.owner.post(
    '/stock',
    { action: 'receive', locationId: other.locationId, skuId, quantity: 2 },
    404,
  );
  const a = await owner.workspace(locationId),
    b = await owner.workspace(destinationId);
  assert.equal(a.items[0]!.onHand, 7);
  assert.equal(b.items[0]!.onHand, 3);
  assert.equal(a.history.length, 2);
  assert.equal(b.history.length, 1);
  assert.equal(a.history[0]!.operationId, b.history[0]!.operationId);
  assert.equal((await owner.get('/reconciliation')).differences.length, 0);
});
test('competing reservations, releases, expiry and counts honor available units', async () => {
  const { owner, locationId } = await api.store();
  const skuId = await stockItem(owner, locationId, 'HOLD', 3);
  const basket = { locationId, items: [{ skuId, quantity: 2 }] };
  const attempts = await race(owner, [
    ['/holds', basket],
    ['/holds', basket],
  ]);
  assert.deepEqual(attempts.map((x) => x.status).sort(), [201, 409]);
  const data = await owner.workspace();
  assert.equal(data.items[0]!.available, 1);
  assert.equal(data.items[0]!.reserved, 2);
  await owner.post('/stock', { action: 'count', skuId, locationId, quantity: 1, reason: 'Short' }, 409);
  const release = '/holds/' + data.holds[0]!.id + '/release';
  const key = randomUUID();
  await owner.post(release, {}, 201, key);
  await owner.post(release, {}, 201, key);
  await owner.post(release, {}, 409);
  const held = await owner.post('/holds', basket);
  await fixtureEdit("UPDATE holds SET expires_at=clock_timestamp()-interval '1 second' WHERE id=$1", [
    held.id,
  ]);
  const after = await owner.workspace();
  assert.equal(after.items[0]!.available, 3);
  assert.equal(after.holds.length, 0);
});
test('a hold competing with a transfer cannot create negative availability', async () => {
  const { owner, locationId } = await api.store();
  const skuId = await stockItem(owner, locationId, 'FINAL', 1);
  const { id: destinationId } = await owner.post('/locations', { name: 'Annex' });
  const result = await race(owner, [
    ['/stock', { locationId, destinationId, action: 'transfer', skuId, quantity: 1 }],
    ['/holds', { locationId, items: [{ skuId, quantity: 1 }] }],
  ]);
  assert.deepEqual(result.map((r) => r.status).sort(), [201, 409]);
  assert.equal((await owner.workspace(locationId)).items[0]!.available, 0);
  const clerk = api.client();
  await clerk.login('fulfillment');
  await clerk.post('/stock', {}, 403);
  await clerk.post('/holds', {}, 403);
});

test('an expired hold cannot be sold or released after availability returns', async () => {
  const { owner, locationId } = await api.store();
  const skuId = await stockItem(owner, locationId, 'EXP', 1);
  const basket = { locationId, items: [{ skuId, quantity: 1 }] };
  const h = await owner.post('/holds', basket);
  await fixtureEdit("UPDATE holds SET expires_at=clock_timestamp()-interval '1 minute' WHERE id=$1", [
    h.id,
  ]);
  await owner.post('/sales', { ...basket, holdId: h.id }, 409);
  await owner.post('/holds/' + h.id + '/release', {}, 409);
  assert.equal((await owner.workspace()).items[0]!.available, 1);
  await owner.post('/sales', basket);
  assert.equal((await owner.workspace()).items[0]!.available, 0);
});
test('overflow at the destination rolls back the source debit and receipt key', async () => {
  const { owner, locationId } = await api.store();
  const skuId = await stockItem(owner, locationId, 'MAX', 1);
  const { id: destinationId } = await owner.post('/locations', { name: 'Full' });
  await owner.post('/stock', { locationId: destinationId, action: 'receive', skuId, quantity: 1000000 });
  const attempt = { locationId, destinationId, skuId, action: 'transfer', quantity: 1 };
  const key = randomUUID();
  await owner.post('/stock', attempt, 400, key);
  assert.equal((await owner.workspace(locationId)).items[0]!.available, 1);
  await owner.post('/stock', {
    locationId: destinationId,
    action: 'count',
    skuId,
    quantity: 999999,
    reason: 'One removed',
  });
  await owner.post('/stock', attempt, 201, key);
  assert.equal((await owner.workspace(locationId)).items[0]!.available, 0);
  assert.deepEqual(await owner.get('/reconciliation'), { differences: [] });
});
