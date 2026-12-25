import { test } from 'node:test';
import { randomUUID } from 'node:crypto';
import assert from 'node:assert/strict';
import { standardRule, unitPrice, type Channel, type PriceBook } from '@card/contracts';
import { fixture, race, stockItem, type Client } from './support.ts';
const api = await fixture();
const change = (
  skuId: string,
  version: number,
  channel: Channel,
  overrideCents: number | null,
  discountBps = 0,
) => ({ skuId, version, channel, rule: { ...standardRule, overrideCents, discountBps } });
const prices = (owner: Client): Promise<PriceBook> => owner.get('/pricing');
test('channel rules fall back to the live catalog, replay safely, protect costly edits and isolate sellers', async () => {
  const { owner, locationId } = await api.store();
  const sku = await stockItem(owner, locationId, 'PHOENIX', 2, 500);
  const key = randomUUID();
  const adjustment = change(sku, 0, 'web', 475);
  const version = await owner.post('/pricing', adjustment, 201, key);
  assert.deepEqual(await owner.post('/pricing', adjustment, 201, key), version);
  await owner.post('/pricing', change(sku, 0, 'web', 474), 409, key);
  const collision = await race(owner, [
    ['/pricing', change(sku, 1, 'ebay', 550)],
    ['/pricing', change(sku, 1, 'ebay', 550)],
  ]);
  assert.deepEqual(collision.map((r) => r.status).sort(), [201, 409]);
  const book = await prices(owner);
  assert.deepEqual(book[sku]!.selling, { web: 475, ebay: 550, counter: 500, amazon: 500, walmart: 500 });
  await owner.post('/pricing', change(sku, 2, 'web', null));
  assert.equal((await prices(owner))[sku]!.selling.web, 500);
  const b = await api.store();
  const other = await stockItem(b.owner, b.locationId, 'PHOENIX', 2, 400);
  assert.equal((await prices(b.owner))[sku], undefined);
  assert.equal((await prices(b.owner))[other]!.selling.ebay, 400);
  await b.owner.post('/pricing', adjustment, 404);
  assert.ok(
    (await owner.workspace()).activity.some(
      (x) => x.subject.includes('PHOENIX') && x.action.includes('pricing'),
    ),
  );
});

test('channel promotions use inclusive start, exclusive end, deterministic halves and immutable confirmed amounts', async () => {
  const rule = {
    ...standardRule,
    startsAt: '2026-01-01T00:00:00Z',
    endsAt: '2026-01-02T00:00:00Z',
    discountBps: 1000,
  };
  assert.equal(unitPrice(499, rule, Date.parse(rule.startsAt) - 1), 499);
  assert.equal(unitPrice(499, rule, Date.parse(rule.startsAt)), 449);
  assert.equal(unitPrice(499, rule, Date.parse(rule.endsAt)), 499);
  assert.equal(unitPrice(499, { ...standardRule, discountBps: 5000 }, 0), 250);
  const { owner, locationId } = await api.store();
  const skuId = await stockItem(owner, locationId, 'WEST', 3, 499);
  const sale = {
    locationId,
    items: [{ skuId, quantity: 1 }],
    confirmed: [{ skuId, quantity: 1, priceCents: 499 }],
  };
  const update = change(skuId, 0, 'counter', null, 1000);
  await owner.post('/pricing', { ...update, rule: { ...rule, endsAt: rule.startsAt } }, 400);
  await owner.post('/pricing', change(skuId, 0, 'counter', null, 10001), 400);
  await owner.post('/pricing', update);
  assert.equal((await owner.workspace()).counterCents[skuId], 449);
  await owner.post('/sales', sale, 409);
  assert.equal((await owner.workspace()).items[0]!.available, 3);
  sale.confirmed[0]!.priceCents = 449;
  const key = randomUUID();
  const receipt = await owner.post('/sales', sale, 201, key);
  assert.equal(receipt.totalCents, 449);
  await owner.post('/pricing', change(skuId, 1, 'counter', null, 2000));
  assert.equal((await owner.post('/sales', sale, 201, key)).totalCents, 449);
  assert.equal((await owner.workspace()).items[0]!.available, 2);
});

test('bundle cost distinguishes free and unknown, cost data never reaches cashiers', async () => {
  const { owner, locationId } = await api.store();
  const a = await stockItem(owner, locationId, 'A', 2),
    b = await stockItem(owner, locationId, 'B', 1);
  const { id } = await owner.post('/bundles', {
    name: 'Kit',
    variant: 'Standard',
    collection: 'Arc',
    art: 'Violet',
    code: 'KIT',
    barcode: null,
    priceCents: 650,
    components: [
      { skuId: a, quantity: 2 },
      { skuId: b, quantity: 1 },
    ],
  });
  const cost = (sku: string, version: number, costCents: number | null) => ({
    ...change(sku, version, 'counter', null),
    costCents,
  });
  await owner.post('/pricing', cost(a, 0, 200));
  assert.equal((await prices(owner))[id]!.costCents, null);
  await owner.post('/pricing', cost(b, 0, 125));
  assert.equal((await prices(owner))[id]!.costCents, 525);
  await owner.post('/pricing', cost(b, 1, 0));
  assert.equal((await prices(owner))[id]!.costCents, 400);
  await owner.post('/pricing', cost(b, 2, null));
  assert.equal((await prices(owner))[id]!.costCents, null);
  await owner.post('/pricing', cost(id, 0, 99), 400);
  const cashier = api.client();
  await cashier.login('cashier');
  await cashier.get('/pricing', 403);
  await cashier.post('/pricing', cost(id, 0, 50), 403);
  assert.equal(JSON.stringify(await cashier.workspace()).includes('costCents'), false);
});
