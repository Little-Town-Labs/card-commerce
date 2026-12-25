import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { fixture, stockItem, race } from './support.ts';
import type { Line, Workspace } from '@card/contracts';
const api = await fixture();
const recipe = (components: Line[], code = 'START') => ({
  components,
  code,
  name: 'Starter kit',
  variant: 'Standard',
  collection: 'Store',
  barcode: null,
  priceCents: 1199,
  art: 'Ocean',
});
const line = (skuId: string, quantity = 1) => ({ skuId, quantity });
const item = (data: Workspace, id: string) => data.items.find((x) => x.id === id)!;

test('case → boxes → packs → mixed test checkout, replay and immutable prices', async () => {
  const { owner, locationId } = await api.store();
  const carton = await stockItem(owner, locationId, 'CASE', 1, 59999, 'case');
  const box = await stockItem(owner, locationId, 'BOX', 0, 11999, 'box');
  const pack = await stockItem(owner, locationId, 'PACK');
  const sleeves = await stockItem(owner, locationId, 'SLEEVES', 5, 700, 'sleeves');
  await owner.post('/packaging', { parentId: carton, childId: box, units: 6 });
  await owner.post('/packaging', { parentId: box, childId: pack, units: 36 });
  const opening = { locationId, parentId: carton, quantity: 1 };
  const key = randomUUID();
  await owner.post('/openings', opening, 201, key);
  await owner.post('/openings', opening, 201, key);
  await owner.post('/openings', opening, 409);
  await owner.post('/openings', { ...opening, parentId: box });
  const { id: bundle } = await owner.post('/bundles', recipe([line(pack, 3), line(sleeves)]));
  const { id: multi } = await owner.post('/bundles', recipe([line(pack, 3)], 'MULTI'));
  const before = await owner.workspace();
  assert.deepEqual(
    [carton, box, pack, bundle, multi].map((id) => item(before, id).available),
    [0, 5, 36, 5, 12],
  );
  const basket = { locationId, items: [line(bundle, 2), line(pack)] };
  const saleKey = randomUUID();
  const receipt = await owner.post('/sales', basket, 201, saleKey);
  assert.equal(receipt.totalCents, 2897);
  assert.deepEqual(await owner.post('/sales', basket, 201, saleKey), receipt);
  await owner.post('/sales', { ...basket, items: [line(bundle)] }, 409, saleKey);
  const after = await owner.workspace();
  assert.deepEqual(
    [carton, box, pack, sleeves, bundle, multi].map((id) => item(after, id).available),
    [0, 5, 29, 3, 3, 9],
  );
  assert.equal(item(after, bundle).onHand, 0);
  await owner.patch('/skus/' + pack, {
    name: 'Changed',
    code: 'PACK',
    collection: 'Test',
    variant: 'Standard',
    priceCents: 599,
    art: 'Rose',
    barcode: null,
  });
  const current = await owner.workspace();
  assert.deepEqual(current.receipts, [receipt]);
  assert.equal(current.history.filter((h) => h.action === 'sale').length, 2);
  assert.equal((await owner.get('/reconciliation')).differences.length, 0);
});

test('prevent circular opening paths, empty, repeated, nested or cross-tenant recipes and direct bundle stock', async () => {
  const { owner, locationId } = await api.store();
  const a = await stockItem(owner, locationId, 'A', 1, 300, 'case');
  const b = await stockItem(owner, locationId, 'B', 1, 200, 'box');
  const attempts = await race(owner, [
    ['/packaging', { parentId: a, childId: b, units: 2 }],
    ['/packaging', { parentId: b, childId: a, units: 3 }],
  ]);
  assert.deepEqual(attempts.map((r) => r.status).sort(), [201, 409]);
  await owner.post('/packaging', { parentId: a, childId: a, units: 1 }, 400);
  const other = await api.store();
  const foreign = await stockItem(other.owner, other.locationId, 'A', 1);
  await owner.post('/bundles', recipe([line(a), line(foreign)]), 404);
  await owner.post('/bundles', recipe([]), 400);
  await owner.post('/bundles', recipe([line(a), line(a)]), 400);
  await owner.post('/bundles', recipe([line(a, 0)]), 400);
  const { id } = await owner.post('/bundles', recipe([line(a)]));
  await owner.post('/bundles', recipe([line(id)], 'NESTED'), 400);
  await owner.post('/stock', { action: 'receive', locationId, skuId: id, quantity: 2 }, 400);
  await owner.post('/sales', { locationId, items: [line(a), line(foreign)] }, 404);
  assert.equal((await owner.workspace()).items.length, 3);
});

test('a hold reserves expanded components, only the matching actor and basket may redeem once', async () => {
  const { owner, locationId } = await api.store();
  const pack = await stockItem(owner, locationId, 'PACK', 4);
  const { id } = await owner.post('/bundles', recipe([line(pack, 3)]));
  const basket = { locationId, items: [line(pack), line(id)] };
  const hold = await owner.post('/holds', basket);
  assert.equal(item(await owner.workspace(), pack).reserved, 4);
  await owner.post('/sales', { locationId, items: [line(pack)], holdId: hold.id }, 409);
  await owner.post('/sales', basket, 409);
  const { code } = await owner.post('/invitations', {
    name: 'Clerk',
    email: 'clerk@example.test',
    role: 'cashier',
  });
  const clerk = api.client();
  await clerk.post('/invitations/accept', { code });
  await clerk.post('/sales', { ...basket, holdId: hold.id }, 409);
  const held = { ...basket, holdId: hold.id };
  const results = await race(owner, [
    ['/sales', held],
    ['/sales', held],
  ]);
  assert.deepEqual(results.map((x) => x.status).sort(), [201, 409]);
  const after = await owner.workspace();
  assert.equal(after.holds.length, 0);
  assert.equal(after.receipts.length, 1);
  assert.equal(item(after, pack).onHand, 0);
  assert.equal(item(after, pack).reserved, 0);
});

test('last-unit races, duplicate lines and failed transactions leave no partial movements', async () => {
  const { owner, locationId } = await api.store();
  const pack = await stockItem(owner, locationId, 'PACK');
  const other = await stockItem(owner, locationId, 'EXTRA', 15);
  const { id } = await owner.post('/bundles', recipe([line(pack), line(other)]));
  const single = { locationId, items: [line(pack)] };
  const mixed = { locationId, items: [line(id)] };
  for (let i = 0; i < 10; i++) {
    await owner.post('/stock', { action: 'receive', locationId, skuId: pack, quantity: 1 });
    await owner.post('/sales', { locationId, items: [line(id), line(pack)] }, 409);
    await owner.post('/sales', { locationId, items: [line(pack), line(pack)] }, 409);
    const attempts = await race(owner, [
      ['/sales', single],
      ['/sales', mixed],
    ]);
    assert.deepEqual(attempts.map((r) => r.status).sort(), [201, 409]);
  }
  const after = await owner.workspace();
  assert.equal(after.receipts.length, 10);
  assert.equal(item(after, pack).onHand, 0);
  assert.equal(
    item(after, other).onHand,
    15 - after.receipts.filter((r) => r.totalCents === 1199).length,
  );
  assert.equal((await owner.get('/reconciliation')).differences.length, 0);
});

test('opening and selling the same sealed item cannot both succeed', async () => {
  const { owner, locationId } = await api.store();
  const parentId = await stockItem(owner, locationId, 'BOX', 1, 399, 'box');
  const childId = await stockItem(owner, locationId, 'PACK');
  await owner.post('/packaging', { parentId, childId, units: 4 });
  const result = await race(owner, [
    ['/sales', { locationId, items: [line(parentId)] }],
    ['/openings', { locationId, parentId, quantity: 1 }],
  ]);
  assert.deepEqual(result.map((r) => r.status).sort(), [201, 409]);
  const after = await owner.workspace();
  assert.equal(item(after, parentId).onHand, 0);
  assert.equal(item(after, childId).onHand, after.receipts.length ? 0 : 4);
});

test('each normalized hold can be redeemed from its own returned items', async () => {
  const { owner, locationId } = await api.store();
  const pack = await stockItem(owner, locationId, 'MIXED-LOT', 15000);
  const oversized = { locationId, items: [line(pack, 6000), line(pack, 6000)] };
  await owner.post('/holds', oversized, 400);
  await owner.post('/sales', oversized, 400);
  assert.equal(item(await owner.workspace(), pack).available, 15000);
  const hold = await owner.post('/holds', { locationId, items: [line(pack, 5000), line(pack, 4999)] });
  assert.deepEqual(hold.items, [line(pack, 9999)]);
  await owner.post('/sales', { locationId, items: hold.items, holdId: hold.id }, 201);
  assert.equal(item(await owner.workspace(), pack).available, 5001);
});
