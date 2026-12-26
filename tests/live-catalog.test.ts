import { devicePost, proof } from './device-fixture.ts';
import { draft } from './channel-fixture.ts';
import { retailKind } from '@card/contracts';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { fixture, fixtureEdit, race, stockItem } from './support.ts';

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

test('private singles keep a tenant-specific physical identity through receiving and source removal', async () => {
  const printing = {
    ...pack,
    name: 'Sunrise',
    kind: 'printing',
    number: 'OP04-007',
    p: 31,
    imageUrl: null,
  };
  const now = Date.now() + 1000;
  const items = [
    printing,
    { ...printing, finish: 'Foil' },
    { ...printing, p: 32 },
    { ...printing, p: 33, number: null, name: 'DON!!' },
    { ...pack, imageUrl: null },
  ];
  const publish = (time: number, rows: typeof items) =>
    post({ ...initial, version: 2, stamp: new Date(time).toISOString(), items: rows });
  assert.equal((await publish(now, items)).status, 200);
  const { owner, locationId } = await api.store();
  const other = await api.store();
  const cashier = api.client();
  await cashier.login('cashier');
  const route = '/products/single';
  const reference = { g: 2, p: 31, finish: 'Normal', language: 'EN', condition: 'NM' };
  const input = { code: 'ONE', art: 'Ocean', priceCents: 750, barcode: null, reference };
  await cashier.post(route, input, 403);
  for (const bad of [
    { condition: undefined },
    { language: '' },
    { condition: 'PSA10' },
    { language: 'Guess' },
  ])
    await owner.post(route, { ...input, reference: { ...reference, ...bad } }, 400);
  for (const bad of [{ p: 14 }, { g: 3 }, { finish: 'Missing' }])
    await owner.post(route, { ...input, reference: { ...reference, ...bad } }, 409);
  assert.equal((await owner.workspace()).items.length, 0);
  const attempts = await race(owner, [
    [route, input],
    [route, { ...input, code: 'RACE' }],
  ]);
  assert.deepEqual(attempts.map((x) => x.status).sort(), [201, 409]);
  assert.match(attempts.find((x) => x.status === 409)!.data.message, /Receive additional copies/);
  const [sku] = (await owner.workspace()).items;
  assert.deepEqual(sku!.single, { ...reference, number: printing.number });
  const { id, productId } = sku!;
  const path = '/skus/' + id + '/reference';
  await other.owner.get(path, 404);
  await other.owner.post(route, input);
  await owner.post(path, { action: 'detach', key: { ...key, p: 31 } }, 409);
  const variant = { code: 'EDIT', variant: 'Other', art: 'Ocean', priceCents: 500, barcode: null };
  await owner.post('/products/' + productId + '/variants', variant, 409);
  const details = { ...variant, name: 'Sunrise', collection: 'OP04' };
  await owner.patch('/skus/' + id, details, 409);
  await owner.post('/products', { ...details, kind: 'single' }, 400);
  for (const [index, copy] of [
    { p: 32 },
    { finish: 'Foil' },
    { language: 'JA' },
    { condition: 'LP' },
    { p: 33 },
  ].entries())
    await owner.post(route, { ...input, code: 'CARD-' + index, reference: { ...reference, ...copy } });
  const stock = { locationId, skuId: id };
  await owner.post('/stock', { ...stock, action: 'receive', quantity: 4 });
  await owner.post('/stock', { ...stock, action: 'count', quantity: 3, reason: 'Count' });
  const destinationId = (await owner.post('/locations', { name: 'West' })).id;
  await owner.post('/stock', { ...stock, action: 'transfer', quantity: 1, destinationId });
  assert.equal((await owner.workspace(destinationId)).items.find((i) => i.id === id)?.onHand, 1);
  const invited = api.client();
  const { code } = await owner.post('/invitations', {
    name: 'Counter Staff',
    email: 'single-counter@example.test',
    role: 'cashier',
  });
  await invited.post('/invitations/accept', { code });
  const restricted = await invited.workspace(locationId);
  assert.deepEqual(restricted.items, []);
  assert.deepEqual(restricted.history, []);
  assert.deepEqual(restricted.counterCents, {});
  await invited.get(path, 403);
  const basket = { locationId, items: [{ skuId: id, quantity: 1 }] };
  for (const endpoint of ['/holds', '/sales']) await owner.post(endpoint, basket, 404);
  await owner.post('/bundles', { ...details, components: basket.items }, 400);
  await owner.post('/channels/preview', draft(locationId, id), 404);
  await devicePost(
    owner,
    'open',
    { locationId, name: 'Front', openingCents: 500, units: basket.items, reader: null },
    proof(),
    404,
  );
  const box = await stockItem(other.owner, other.locationId, 'BOX', 1, 799, 'box');
  const otherSingle = (await other.owner.workspace()).items.find((i) => i.kind === 'single')!;
  await other.owner.post('/packaging', { parentId: box, childId: otherSingle.id, units: 2 }, 400);
  await owner.post(
    '/storefront',
    {
      locationId,
      slug: 'private-test',
      name: 'Test cards',
      theme: 'forest',
      headline: 'New cards',
      shippingCents: 0,
      skuIds: [id],
      enabled: true,
      version: 0,
    },
    400,
  );
  assert.equal(
    (
      await publish(
        now + 1000,
        items.map((row) => ({ ...row, p: row.p + 100 })),
      )
    ).status,
    200,
  );
  assert.deepEqual((await owner.get(path)).items, []);
  const final = (await owner.workspace(locationId)).items;
  assert.equal(final.length, 6);
  const saved = final.find((i) => i.id === id)!;
  assert.deepEqual(saved.single, sku!.single);
  assert.equal(saved.onHand, 2);
  assert.equal(saved.priceCents, 750);
  const exported = (await owner.post('/reports/export', {})).datasets.card_references;
  assert.equal(exported.length, 6);
  assert.equal(exported.find((x: { sku_id: string }) => x.sku_id === id).condition, 'NM');
  const sealed = await stockItem(owner, locationId, 'SEALED', 1);
  await fixtureEdit('UPDATE balances SET on_hand=11 WHERE location_id=$1 AND sku_id IN ($2,$3)', [
    locationId,
    id,
    sealed,
  ]);
  assert.equal((await owner.get('/reconciliation')).differences.length, 2);
  assert.deepEqual((await invited.get('/reconciliation')).differences, [
    { locationId, skuId: sealed, balance: 11, ledger: 1 },
  ]);
});

test('daily prices roll by UTC publication day, ignore sealed and replace same-day corrections', async () => {
  const time = Date.now() + 10000;
  const day = new Date(time).toISOString().slice(0, 10);
  await fixtureEdit(
    `INSERT INTO card_reference.daily_prices VALUES ($1::date-90,777,701,'Normal',1),($1::date-89,777,701,'Normal',2)`,
    [day],
  );
  const publish = (delta: number, cents: number) =>
    post({
      ...initial,
      version: 2,
      stamp: new Date(time + delta).toISOString(),
      items: [
        { ...pack, imageUrl: null },
        { ...pack, p: 702, imageUrl: null, kind: 'printing', cents },
        { ...pack, p: 703, imageUrl: null, kind: 'printing', cents: null },
        { ...pack, p: 704, imageUrl: null },
        { ...pack, p: 705, imageUrl: null },
      ],
    });
  const delta = new Date(time + 1).toISOString().startsWith(day) ? 1 : -1;
  for (const [d, c] of [
    [Math.min(0, delta), 110],
    [Math.max(0, delta), 120],
    [Math.max(0, delta), 120],
  ] as const)
    assert.equal((await publish(d, c)).status, 200);
  assert.equal((await publish(Math.min(0, delta), 500)).status, 409);
  await fixtureEdit(
    `DO $$ BEGIN
 IF (SELECT count(*) FROM card_reference.daily_prices WHERE g=777)<>1 OR
 NOT EXISTS(SELECT FROM card_reference.daily_prices WHERE g=777 AND cents=2) OR
 (SELECT count(*) FROM card_reference.daily_prices WHERE day='${day}'::date)<>1 OR
 NOT EXISTS(SELECT FROM card_reference.daily_prices WHERE day='${day}'::date AND p=702 AND cents=120)
 THEN RAISE EXCEPTION 'daily snapshot mismatch'; END IF; END $$`,
    [],
  );
});
