import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { fixture, stockItem, race } from './support.ts';
import { guestCode, guestOrder, guest, shopFixture } from './shop-fixture.ts';
const api = await fixture();

test('owners curate a public shop, staff cookies confer no extra access and disabled previews stop accepting orders', async () => {
  const { config, owner, locationId, skuId, site, shop, buyer } = await shopFixture(api);
  const hidden = await stockItem(owner, locationId, 'PRIVATE', 4);
  const other = await api.store();
  const invader = await stockItem(other.owner, other.locationId, 'PRIVATE', 1);
  const visible = await other.owner.get(site);
  assert.deepEqual(visible, shop);
  assert.equal(visible.items.length, 1);
  assert.deepEqual(Object.keys(visible.items[0]!).sort(), [
    'art',
    'code',
    'collection',
    'id',
    'inStock',
    'kind',
    'name',
    'priceCents',
    'variant',
  ]);
  assert.doesNotMatch(
    JSON.stringify(visible),
    /costCents|retailerId|staff|locationId|@|onHand|reserved|barcode|components|PRIVATE/,
  );
  const cashier = api.client();
  await cashier.login('cashier');
  await cashier.get('/storefront', 403);
  await cashier.post('/storefront', config, 403);
  assert.equal((await owner.workspace()).members.length, 1);
  await other.owner.post(
    '/storefront',
    { ...config, skuIds: [invader], locationId: other.locationId },
    409,
  );
  for (const id of [hidden, invader]) {
    const response = await guest(
      api.url,
      site + '/checkout',
      buyer,
      guestOrder(shop, [{ skuId: id, quantity: 1 }]),
    );
    assert.equal(response.status, 409);
    assert.doesNotMatch(JSON.stringify(response), /PRIVATE/);
  }
  const changed = { ...config, version: 1, enabled: false };
  await owner.post('/storefront', changed);
  await owner.get(site, 404);
  assert.equal(
    (await guest(api.url, site + '/checkout', buyer, guestOrder(shop, [{ skuId, quantity: 1 }]))).status,
    404,
  );
  assert.equal((await owner.workspace()).receipts.length, 0);
});

test('quote, guest possession and current stock are verified, retry never duplicates or leaks payment', async () => {
  const { owner, site, shop, buyer, skuId, config, locationId } = await shopFixture(api);
  const body = guestOrder(shop, [{ skuId, quantity: 2 }], 'shipping');
  const purchase = (input: unknown, who = buyer, key: string = randomUUID()) =>
    guest(api.url, site + '/checkout', who, input, key);
  assert.equal((await purchase({ ...body, quote: undefined })).status, 400);
  assert.equal(
    (await purchase({ ...body, quote: { ...body.quote, shippingCents: 0, totalCents: 998 } })).status,
    409,
  );
  assert.equal(
    (await purchase({ ...body, destination: 'Real address field not accepted' })).status,
    400,
  );
  const key = randomUUID(),
    r = await purchase(body, buyer, key);
  assert.equal(r.status, 201);
  assert.equal(r.data.totalCents, 1548);
  assert.deepEqual(await purchase(body, buyer, key), r);
  assert.equal((await purchase(body, guestCode(), key)).status, 409);
  const path = site + '/orders/' + r.data.id;
  const order = await guest(api.url, path, buyer);
  assert.equal(order.status, 200);
  assert.equal(order.data.status, 'Received');
  assert.doesNotMatch(JSON.stringify(order), /actor|cost|member|verifier|proof|guestId|@/i);
  assert.equal((await guest(api.url, path, guestCode())).status, 404);
  await owner.get(path, 404);
  const other = await shopFixture(api);
  assert.equal((await guest(api.url, other.site + '/orders/' + r.data.id, buyer)).status, 404);
  assert.equal((await owner.workspace()).items[0]!.onHand, 8);
  await owner.post('/storefront', { ...config, version: 1, shippingCents: 1000 });
  assert.equal((await purchase(body)).status, 409);
  assert.deepEqual(await purchase(body, buyer, key), r);
  const list = await owner.get('/orders?locationId=' + locationId);
  assert.equal(list.orders[0].actor, 'Web store');
  assert.equal(list.orders[0].fulfillments.length, 0);
  assert.equal(list.orders[0].payments.length, 1);
});
test('the store and storefront cannot both sell the last physical component', async () => {
  const { owner, site, shop, buyer, skuId, locationId } = await shopFixture(api, 1);
  const items = [{ skuId, quantity: 1 }];
  const [web, counter] = await Promise.all([
    guest(api.url, site + '/checkout', buyer, guestOrder(shop, items)),
    race(owner, [['/sales', { locationId, items }]]),
  ]);
  assert.deepEqual([web.status, counter[0]!.status].sort(), [201, 409]);
  const w = await owner.workspace();
  assert.equal(w.receipts.length, 1);
  assert.equal(w.items[0]!.onHand, 0);
});
