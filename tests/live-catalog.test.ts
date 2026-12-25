import { retailKind } from '@card/contracts';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { fixture } from './support.ts';

const api = await fixture();
const secret = randomBytes(32).toString('hex');
process.env.CARD_CATALOG_SYNC = secret;
const key = { g: 2, p: 14, finish: 'Normal' };
const pack = {
  ...key,
  name: 'Test Booster Pack',
  code: 'OP04',
  number: null,
  kind: 'sealed',
  cents: 315,
  bps: 800,
};
const stamp = new Date(Date.now() - 60000).toISOString();
const initial = {
  version: 1,
  category: 68,
  stamp,
  items: [pack, { ...pack, kind: 'printing', finish: 'Foil', number: 'OP04-002' }],
};
const post = (body: unknown, auth = secret, extra = {}) =>
  fetch(api.url + '/card-data/sync', {
    method: 'POST',
    headers: { authorization: 'Bearer ' + auth, 'content-type': 'application/json', ...extra },
    body: JSON.stringify(body),
  });
test('authorized, atomic and monotone snapshot, exact links, isolation, receipts and removal', async () => {
  assert.equal((await post(initial, 'wrong')).status, 403);
  assert.equal((await post(initial, secret, { origin: 'https://invalid.test' })).status, 403);
  assert.equal((await post(initial)).status, 200);
  assert.equal((await post(initial)).status, 200);
  for (const bad of [
    { stamp: new Date(Date.now() - 90000).toISOString() },
    { items: [pack, pack] },
    { items: [{ ...pack, image: 'x' }] },
    { items: [{ ...pack, cents: 5 }, initial.items[1]] },
  ]) {
    assert.equal((await post({ ...initial, ...bad })).status, 409);
  }
  const url = 'https://tcgplayer-cdn.tcgplayer.com/product/14_200w.jpg';
  const withArt = { ...initial, version: 2, items: initial.items.map((i) => ({ ...i, imageUrl: url })) };
  for (const imageUrl of [
    url + '?q=1',
    url.replace('14', '15'),
    url.replace('https', 'http'),
    url.replace('tcgplayer.com', 'example.org'),
  ]) {
    assert.equal(
      (await post({ ...withArt, items: withArt.items.map((i) => ({ ...i, imageUrl })) })).status,
      409,
    );
  }
  assert.equal(
    (await post({ ...withArt, items: withArt.items.map((i) => ({ ...i, cents: 5 })) })).status,
    409,
  );
  assert.equal((await post(withArt)).status, 200);
  assert.equal((await post(withArt)).status, 200);
  assert.equal((await post(initial)).status, 409);
  const { owner, locationId } = await api.store();
  const other = await api.store();
  const cashier = api.client();
  await cashier.login('cashier');
  await api.client().get('/card-data/live', 401);
  await cashier.get('/card-data/live', 403);
  const search = await owner.get('/card-data/live?q=op04%20foil');
  assert.equal(search.items.length, 1);
  assert.equal(search.items[0].cents, 315);
  const fields = {
    code: 'LIVE-1',
    variant: 'Normal',
    name: pack.name,
    collection: 'OP04',
    art: 'Ocean',
    kind: 'pack',
    priceCents: 699,
    barcode: null,
    reference: key,
  };
  await owner.post('/products', { ...fields, reference: { ...key, finish: 'Foil' } }, 409);
  await owner.post('/products', { ...fields, kind: 'box' }, 409);
  assert.equal((await owner.workspace()).items.length, 0);
  const { id } = await owner.post('/products', fields);
  const path = '/skus/' + id + '/reference';
  await other.owner.get(path, 404);
  await other.owner.post(path, { action: 'attach', key }, 404);
  await cashier.get(path, 403);
  await cashier.post(path, { action: 'detach', key }, 403);
  assert.deepEqual((await owner.get(path)).key, key);
  const art = '/card-data/artwork?ids=' + id;
  await cashier.get(art, 403);
  await api.client().get(art, 401);
  assert.deepEqual(await other.owner.get(art), []);
  assert.deepEqual(await owner.get(art), [{ sku: id, p: key.p, imageUrl: url }]);
  assert.equal((await owner.get(path)).items[0].imageUrl, url);
  const file = await owner.post('/reports/export', {});
  assert.ok(!JSON.stringify(file).includes(url));
  assert.equal(file.datasets.card_references[0].sku_id, id);
  assert.equal((await other.owner.post('/reports/export', {})).datasets.card_references.length, 0);
  const newer = {
    ...initial,
    version: 2,
    stamp: new Date().toISOString(),
    items: [
      { ...pack, cents: 999, imageUrl: null },
      { ...pack, p: 16, imageUrl: null },
    ],
  };
  assert.equal((await post(newer)).status, 200);
  assert.equal((await owner.get(path)).items[0].cents, 999);
  assert.deepEqual(await owner.get(art), []);
  await owner.post(path, { action: 'attach', key: { ...key, p: 16 } }, 409);
  await owner.post(path, { action: 'detach', key: { ...key, p: 16 } }, 404);
  await owner.post('/stock', { locationId, skuId: id, action: 'receive', quantity: 2 });
  const receipt = await owner.post('/sales', { locationId, items: [{ skuId: id, quantity: 1 }] });
  assert.equal(receipt.lines[0].priceCents, 699);
  await owner.post(path, { action: 'detach', key });
  assert.equal((await owner.get(path)).key, null);
  await owner.post(path, { action: 'attach', key });
  assert.equal((await owner.workspace()).items[0]!.onHand, 1);
});

test('ambiguous sealed names are never one stock unit', () => {
  const row = { ...pack, kind: 'sealed' as const };
  for (const name of [
    'Starter Deck + Booster Pack',
    'Booster Box or Booster Pack',
    'Lot of 3 Booster Box',
    '2x Booster Pack',
    '2 × Booster Pack',
    'Booster Box + 2 Booster Pack',
    'Display / Booster Pack',
  ])
    assert.equal(retailKind({ ...row, name }), null);
  assert.equal(retailKind({ ...row, name: 'Test Booster Box Case' }), 'case');
});
