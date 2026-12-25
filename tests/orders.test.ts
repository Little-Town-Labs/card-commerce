import { test } from 'node:test';
import { randomUUID } from 'node:crypto';
import assert from 'node:assert/strict';
import { orderQuantities, paidState, quote, type OrderList } from '@card/contracts';
import { fixture, race, stockItem, type Client } from './support.ts';
const api = await fixture();
const history = (owner: Client, location: string): Promise<OrderList> =>
  owner.get('/orders?locationId=' + location);
const units = (skuId: string, quantity = 1) => ({ skuId, quantity });
function purchase(locationId: string, skuId: string, quantity = 1, priceCents = 499, taxBps = 0) {
  const line = units(skuId, quantity);
  return {
    locationId,
    items: [line],
    quote: quote([{ ...line, priceCents }], taxBps),
    tender: { method: 'cash', cashCents: 20000 },
  };
}
test('cash requires complete quoted amounts and change uses exact per unit tax', async () => {
  const { owner, locationId } = await api.store();
  const a = await stockItem(owner, locationId, 'A', 6);
  const manager = api.client();
  await manager.login('manager');
  await manager.post('/checkout-settings', { taxBps: 800 }, 403);
  await owner.post('/checkout-settings', { taxBps: 800 });
  assert.equal((await owner.workspace()).taxBps, 800);
  const order = purchase(locationId, a, 2, 499, 800);
  order.tender.cashCents = 1200;
  await owner.post('/sales', { ...order, quote: undefined }, 400);
  await owner.post('/sales', { ...order, quote: { ...order.quote, taxBps: 0, totalCents: 998 } }, 409);
  await owner.post('/sales', { ...order, quote: { ...order.quote, totalCents: 1 } }, 409);
  await owner.post('/sales', { ...order, tender: { method: 'cash', cashCents: 999 } }, 400);
  assert.equal((await owner.workspace()).items[0]!.onHand, 6);
  const receipt = await owner.post('/sales', order);
  assert.equal(receipt.totalCents, 1078);
  assert.equal(receipt.checkout.changeCents, 122);
  assert.equal(receipt.checkout.taxCents, 80);
  const { orders } = await history(owner, locationId);
  assert.equal(orders[0]!.payments[0]!.amountCents, 1078);
  assert.equal(orderQuantities(orders[0]!)[0]!.handed, 2);
  assert.equal(orders[0]!.events[0]!.kind, 'placed');
  assert.equal((await owner.workspace()).items[0]!.onHand, 4);
});
test('declines preserve stock and a live hold, card retry and replay produce one paid order', async () => {
  const { owner, locationId } = await api.store();
  const skuId = await stockItem(owner, locationId, 'LAST', 1);
  const input = purchase(locationId, skuId);
  const hold = await owner.post('/holds', { locationId, items: input.items });
  const declined = { ...input, holdId: hold.id, tender: { method: 'card', simulation: 'decline' } };
  const attempt = randomUUID();
  for (let i = 0; i < 2; i++)
    assert.equal((await owner.post('/sales', declined, 201, attempt)).declined, true);
  const snapshot = await owner.workspace();
  assert.equal(snapshot.holds.length, 1);
  assert.equal(snapshot.items[0]!.onHand, 1);
  assert.equal(snapshot.receipts.length, 0);
  const approved = { ...declined, tender: { method: 'card', simulation: 'approve' } };
  await owner.post(
    '/sales',
    { ...approved, tender: { ...approved.tender, unexpected: 'no payment details' } },
    400,
  );
  await owner.post('/sales', approved, 409, attempt);
  const key = randomUUID();
  const receipt = await owner.post('/sales', approved, 201, key);
  assert.deepEqual(await owner.post('/sales', approved, 201, key), receipt);
  const state = await history(owner, locationId);
  assert.equal(state.declines.length, 1);
  assert.equal(state.orders.length, 1);
  assert.equal(paidState(state.orders[0]!).netCents, 499);
  assert.deepEqual((await owner.workspace()).holds, []);
});
test('restock a returned kit once, preserve price at sale and prevent over-refunds including competing attempts', async () => {
  const { owner, locationId } = await api.store();
  const a = await stockItem(owner, locationId, 'P', 6),
    b = await stockItem(owner, locationId, 'S', 2);
  const { id: kit } = await owner.post('/bundles', {
    components: [units(a, 3), units(b)],
    name: 'Bundle',
    code: 'MIXED',
    variant: 'Standard',
    art: 'Ocean',
    collection: 'Sky',
    barcode: null,
    priceCents: 1199,
  });
  await owner.post('/checkout-settings', { taxBps: 800 });
  const sale = await owner.post('/sales', purchase(locationId, kit, 2, 1199, 800));
  const path = '/orders/' + sale.id + '/returns';
  const input = { items: [units(kit)], restock: true, reason: 'Sealed return' };
  const second = await api.store();
  await second.owner.post(path, input, 404);
  const c = api.client();
  await c.login('cashier');
  await c.post(path, input, 403);
  await owner.post('/checkout-settings', { taxBps: 1000 });
  await owner.post(path, { ...input, items: [units(kit, 3)] }, 409);
  const key = randomUUID();
  const ret = await owner.post(path, input, 201, key);
  assert.equal(ret.refundCents, 1295);
  assert.deepEqual(await owner.post(path, input, 201, key), ret);
  const damaged = { ...input, restock: false, reason: 'Damaged' };
  assert.deepEqual(
    (
      await race(owner, [
        [path, damaged],
        [path, damaged],
      ])
    )
      .map((r) => r.status)
      .sort(),
    [201, 409],
  );
  const data = await owner.workspace();
  assert.deepEqual(
    [a, b, kit].map((id) => data.items.find((x) => x.id === id)!.available),
    [3, 1, 1],
  );
  const order = (await history(owner, locationId)).orders[0]!;
  assert.equal(paidState(order).netCents, 0);
  assert.equal(paidState(order).state, 'refunded');
  assert.equal(orderQuantities(order)[0]!.returnable, 0);
  assert.equal(order.events.length, 3);
  await owner.post(path, input, 409);
  assert.deepEqual((await owner.get('/reconciliation')).differences, []);
});
