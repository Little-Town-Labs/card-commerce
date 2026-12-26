import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fixture, fixtureEdit } from './support.ts';
import { seedValues } from './valuation-fixture.ts';
const api = await fixture();
test('valuation isolates stores, prices exact holdings and preserves unknowns', async () => {
  const { owner, locationId } = await api.store();
  const path = '/reports/valuation?locationId=' + locationId;
  await api.client().get(path, 401);
  const cashier = api.client();
  await cashier.login('cashier');
  await cashier.get(path, 403);
  await (await api.store()).owner.get(path, 404);
  await owner.get(path + '&condition=abc', 400);
  assert.equal((await owner.get(path)).units, 0);
  const ids = await seedValues(owner, locationId);
  const report = await owner.get(path);
  assert.deepEqual(report.totals, {
    market: { units: 7, cents: '13850' },
    cost: { units: 5, cents: '6000' },
    gain: { units: 4, cents: '5000' },
    retail: { units: 8, cents: '15800' },
  });
  assert.equal(report.history.length, 90);
  assert.equal(report.history.at(-5).cents, null);
  assert.equal(report.history.at(-1).cents, '13850');
  assert.equal((await owner.get(path + '&metric=uncosted')).matches, 1);
  assert.equal((await owner.get(path + '&set=OP13&condition=LP')).units, 3);
  const detail = await owner.get(path + '&sku=' + ids[0]);
  assert.equal(detail.history.at(-1).cents, '2750');
  assert.equal(detail.history.at(-5).cents, '2792');
  assert.equal(detail.alternatives[0].cents, 400);
  assert.equal((await owner.get(path + '&sku=' + ids[2])).alternatives.length, 0);
  await fixtureEdit("UPDATE card_reference.publication SET stamp=now()-interval '49 hours'", []);
  assert.equal((await owner.get(path)).totals.market.cents, null);
  await fixtureEdit('UPDATE card_reference.publication SET stamp=now()', []);
});

test('market values keep cents beyond the safe integer range and show negative gains', async () => {
  const { summarizeHoldings } = await import('@card/contracts');
  const result = summarizeHoldings([
    {
      id: 'a',
      code: 'S',
      name: 'Single',
      set: 'OP12',
      number: null,
      g: 1,
      p: 1,
      finish: 'Normal',
      language: 'EN',
      condition: 'NM',
      units: 100000001,
      retail: 1,
      cost: 100000002,
      cents: 100000001,
      bps: null,
      imageUrl: null,
    },
  ]);
  assert.equal(result.totals.market.cents, '10000000200000001');
  assert.equal(result.totals.gain.cents, '-100000001');
});
