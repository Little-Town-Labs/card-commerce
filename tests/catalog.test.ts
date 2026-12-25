import { test } from 'node:test';
import assert from 'node:assert/strict';
import { matches, findSku, parsePrice } from '@card/contracts';
import { fixture } from './support.ts';
const api = await fixture();
const red = { variant: 'Red', code: 'slv-red', barcode: '00018', priceCents: 895, art: 'Ember' };
const input = { ...red, name: 'Tournament sleeves', kind: 'sleeves', collection: 'Atlas' };

test('codes normalize without losing leading zeros or leaking between stores', async () => {
  const { owner } = await api.store();
  const first = await owner.post('/products', input);
  const data = await owner.workspace();
  assert.equal(data.items.length, 1);
  const sku = data.items[0]!;
  assert.equal(sku.code, 'SLV-RED');
  assert.equal(sku.barcode, '00018');
  assert.equal(sku.onHand, 0);
  assert.equal(sku.id, first.id);
  await owner.post('/products', { ...input, code: '00018', barcode: null }, 409);
  await owner.post('/products', { ...input, barcode: '00019', code: 'SLV-RED' }, 409);
  await owner.post('/products', { ...input, priceCents: 5.6 }, 400);
  assert.equal((await owner.workspace()).items.length, 1);
  const other = await api.store();
  await other.owner.post('/products', input);
  await other.owner.post(
    '/products/' + sku.productId + '/variants',
    { ...red, code: 'OTH', barcode: null },
    404,
  );
  await other.owner.patch('/skus/' + sku.id, { ...red, name: 'Stolen', collection: 'Unknown' }, 404);
});
test('variants retain their price, failed code edits roll back the parent and codes', async () => {
  const { owner } = await api.store();
  const { productId } = await owner.post('/products', input);
  const blue = { ...red, code: 'slv-blue', variant: 'Blue', art: 'Ocean', barcode: null };
  const { id } = await owner.post('/products/' + productId + '/variants', blue);
  const edit = { ...blue, priceCents: 929, name: input.name, collection: input.collection };
  await owner.patch('/skus/' + id, edit);
  await owner.patch('/skus/' + id, { ...edit, name: 'Wrong', code: '00018' }, 409);
  const { items } = await owner.workspace();
  assert.equal(findSku(items, 'slv-BLUE')?.priceCents, 929);
  assert.equal(findSku(items, '00018')?.priceCents, 895);
  assert.equal(items[0]!.name, input.name);
});
test('lookup matches tokenized names and exact scans, prices are cents', async () => {
  const { owner } = await api.store();
  await owner.post('/products', input);
  const { items } = await owner.workspace();
  assert.ok(matches(items[0]!, 'Red tournament'));
  assert.ok(!matches(items[0]!, 'blue'));
  assert.equal(findSku(items, '18'), undefined);
  assert.equal(parsePrice('89.95'), 8995);
  assert.equal(parsePrice('0.29'), 29);
  assert.throws(() => parsePrice('89.999'));
  const staff = api.client();
  await staff.login('cashier');
  await staff.post('/products', input, 403);
});

test('OP18 reference is restricted to catalog staff and does not mutate stock', async () => {
  await api.client().get('/card-data', 401);
  const staff = api.client();
  await staff.login('cashier');
  await staff.get('/card-data', 403);
  const { owner } = await api.store();
  const result = await owner.get('/card-data', 200);
  assert.equal(result.source, 'fixture');
  assert.deepEqual(
    result.products.map((p: { id: string }) => p.id),
    ['p01', 'p02', 'p03', 'p04'],
  );
  assert.equal(result.products[2].marketCents, null);
  assert.equal((await owner.workspace()).items.length, 0);
});
