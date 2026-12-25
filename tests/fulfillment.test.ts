import { test } from 'node:test';
import { randomUUID } from 'node:crypto';
import assert from 'node:assert/strict';
import { fulfillmentStatus, orderQuantities, paidState, type OrderList } from '@card/contracts';
import { fixture, race, stockItem } from './support.ts';
import { shopFixture, guest, guestOrder, guestCode } from './shop-fixture.ts';
const api = await fixture();
const setup = async (delivery: 'pickup' | 'shipping' = 'shipping', count = 3) => {
  const shop = await shopFixture(api);
  const { owner, site, buyer, skuId, locationId } = shop;
  const r = await guest(
    api.url,
    site + '/checkout',
    buyer,
    guestOrder(shop.shop, [{ skuId, quantity: count }], delivery),
  );
  assert.equal(r.status, 201);
  const id = r.data.id as string;
  const path = '/orders/' + id + '/fulfillment';
  const read = async () =>
    ((await owner.get('/orders?locationId=' + locationId)) as OrderList).orders[0]!;
  const inspect = async () => (await guest(api.url, site + '/orders/' + id, buyer)).data;
  const action = (action: string, quantity = 1) => ({
    action,
    locationId,
    items: [{ skuId, quantity }],
    ...(action === 'ship' ? { carrier: 'Test carrier', tracking: 'SIM-0001' } : {}),
    ...(action === 'cancel' ? { reason: 'Customer request' } : {}),
  });
  return { ...shop, path, id, read, action, inspect };
};
test('partial packing and shipping, then exact cancellation and return with no additional sale movements', async () => {
  const { owner, skuId, read, path, action, inspect, id } = await setup();
  assert.equal((await owner.workspace()).items[0]!.available, 7);
  await owner.post(path, action('ship', 1), 409);
  await owner.post(path, { ...action('prepare'), locationId: randomUUID() }, 404);
  await owner.post(path, action('prepare', 2));
  await owner.post(path, { ...action('ship'), tracking: '' }, 400);
  await owner.post(path, action('ship', 3), 409);
  await owner.post(path, action('collect'), 409);
  const key = randomUUID();
  const first = await owner.post(path, action('ship', 2), 201, key);
  assert.deepEqual(await owner.post(path, action('ship', 2), 201, key), first);
  assert.equal((await inspect()).status, 'Partially shipped');
  assert.deepEqual((await inspect()).tracking, [{ carrier: 'Test carrier', tracking: 'SIM-0001' }]);
  assert.equal((await owner.workspace()).items[0]!.available, 7);
  await owner.post(path, action('cancel', 2), 409);
  const refund = await owner.post(path, action('cancel', 1));
  assert.equal(refund.refundCents, 499);
  const order = await read();
  assert.equal(paidState(order).netCents, 1548);
  const q = orderQuantities(order)[0]!;
  assert.deepEqual([q.handed, q.canceled, q.remaining, q.returnable], [2, 1, 0, 2]);
  assert.equal((await owner.workspace()).items[0]!.available, 8);
  await owner.post('/orders/' + id + '/returns', {
    items: [{ skuId, quantity: 2 }],
    restock: true,
    reason: 'Sealed',
  });
  assert.equal(paidState(await read()).netCents, 550);
  assert.equal((await owner.workspace()).items[0]!.available, 10);
  assert.deepEqual((await owner.get('/reconciliation')).differences, []);
});
test('pickup requires staging, correct method, authorized worker and single handover', async () => {
  const { owner, read, inspect, path, action, locationId, skuId } = await setup('pickup', 1);
  const outsider = await api.store();
  await outsider.owner.post(path, action('prepare'), 404);
  const { code } = await owner.post('/invitations', {
    name: 'Pat',
    email: 'pat@example.test',
    role: 'fulfillment',
  });
  const staff = api.client();
  await staff.post('/invitations/accept', { code });
  const { code: cashierCode } = await owner.post('/invitations', {
    name: 'Uma',
    email: 'uma@example.test',
    role: 'cashier',
  });
  const cashier = api.client();
  await cashier.post('/invitations/accept', { code: cashierCode });
  await cashier.post(path, action('prepare'), 403);
  await staff.post(path, action('collect'), 409);
  await staff.post(path, action('cancel'), 403);
  await staff.post(path, action('prepare'));
  assert.equal((await inspect()).status, 'Ready for pickup');
  await staff.post(path, action('ship'), 409);
  await staff.post(path, action('collect'));
  await staff.post(path, action('collect'), 409);
  assert.equal(fulfillmentStatus(await read()), 'Collected');
  assert.equal((await inspect()).status, 'Collected');
  await owner.post('/sales', { locationId, items: [{ skuId, quantity: 1 }] });
  const queue = await staff.get('/orders?locationId=' + locationId);
  assert.equal(queue.orders.length, 1);
  assert.equal(queue.declines.length, 0);
});
test('concurrent shipment and cancellation cannot both claim the same prepared unit', async () => {
  const { owner, read, path, action } = await setup('shipping', 1);
  await owner.post(path, action('prepare'));
  const responses = await race(owner, [
    [path, action('ship')],
    [path, action('cancel')],
  ]);
  assert.deepEqual(responses.map((r) => r.status).sort(), [201, 409]);
  const order = await read(),
    q = orderQuantities(order)[0]!;
  assert.equal(q.handed + q.canceled, 1);
  assert.equal(paidState(order).netCents, q.canceled ? 0 : 1049);
  assert.equal((await owner.workspace()).items[0]!.available, q.canceled ? 10 : 9);
});
test('full unshipped cancellation refunds the fee once and restores shared bundle components once', async () => {
  const { owner, locationId, skuId, config, site } = await shopFixture(api);
  const sleeves = await stockItem(owner, locationId, 'SLEEVE', 2, 199, 'sleeves');
  const { id } = await owner.post('/bundles', {
    name: 'Kit',
    code: 'KIT',
    variant: 'Standard',
    collection: 'Sky',
    art: 'Ocean',
    components: [
      { skuId, quantity: 2 },
      { skuId: sleeves, quantity: 1 },
    ],
    priceCents: 899,
    barcode: null,
  });
  await owner.post('/storefront', { ...config, skuIds: [skuId, id], version: 1 });
  const items = [
    { skuId, quantity: 1 },
    { skuId: id, quantity: 1 },
  ];
  const order = await guest(
    api.url,
    site + '/checkout',
    guestCode(),
    guestOrder(await owner.get(site), items, 'shipping'),
  );
  assert.equal(order.status, 201);
  const path = '/orders/' + order.data.id + '/fulfillment';
  const input = { locationId, items, action: 'cancel', reason: 'Canceled before shipment' };
  const key = randomUUID();
  const result = await owner.post(path, input, 201, key);
  assert.equal(result.refundCents, 1948);
  await owner.post(path, input, 201, key);
  await owner.post(path, input, 409);
  const data = await owner.workspace();
  assert.equal(data.items.find((i) => i.id === skuId)!.onHand, 10);
  assert.equal(data.items.find((i) => i.id === sleeves)!.onHand, 2);
  assert.equal(data.history.filter((m) => m.action === 'cancel').length, 2);
});

test('a second parcel needs distinct tracking even with a fresh request key', async () => {
  const { owner, path, action, read } = await setup('shipping', 2);
  await owner.post(path, action('prepare', 2));
  const key = randomUUID();
  const shipment = await owner.post(path, action('ship'), 201, key);
  assert.deepEqual(await owner.post(path, action('ship'), 201, key), shipment);
  await owner.post(path, { ...action('ship'), tracking: 'sim-0001' }, 409);
  assert.equal(orderQuantities(await read())[0]!.staged, 1);
  await owner.post(path, { ...action('ship'), tracking: 'SIM-0002' });
  assert.equal(fulfillmentStatus(await read()), 'Shipped');
});
