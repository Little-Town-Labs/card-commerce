import { test } from 'node:test';
import assert from 'node:assert/strict';
import { references } from '../../apps/api/dist/card-data.js';
import { sample } from '../../apps/api/dist/card-sample.js';

test('only the fixed OP18 request goes upstream, with stale and invalid responses handled safely', async (t) => {
  const token = 'synthetic-reference-token-only';
  const origin = 'https://example.test';
  const env = process.env;
  t.mock.property(process, 'env', { ...env, CARD_DATA_ORIGIN: origin, CARD_DATA_TOKEN: token });
  const page = structuredClone(sample);
  page.asOf = new Date().toISOString().slice(0, 10);
  page.products[1].stale = true;
  let payload = page;
  const calls = t.mock.method(globalThis, 'fetch', async (url, init) => {
    assert.equal(url, origin + '/v1/products?game=one-piece&set=OP18&limit=100');
    assert.equal(init.redirect, 'error');
    assert.deepEqual(init.headers, { authorization: 'Bearer ' + token, accept: 'application/json' });
    assert.equal(init.body, undefined);
    return Response.json(payload);
  });
  const result = await references();
  assert.equal(result.products[0].marketCents, 171);
  assert.equal(result.products[1].marketCents, null);
  assert.equal(result.products[1].change7dBps, null);
  for (const invalid of [
    { source: 'live' },
    { nextCursor: 'p01' },
    { products: [page.products[0], page.products[0]] },
    { products: [{ ...page.products[0], imageUrl: 'https://example.test' }] },
  ]) {
    payload = { ...page, ...invalid };
    await assert.rejects(references);
  }
  payload = { ...page, asOf: '2000-01-01' };
  assert.ok((await references()).products.every((p) => p.stale && p.marketCents === null));
  const before = calls.mock.callCount();
  process.env.CARD_DATA_ORIGIN = 'http://example.test';
  await assert.rejects(references);
  process.env.CARD_DATA_ORIGIN = origin;
  delete process.env.CARD_DATA_TOKEN;
  await assert.rejects(references);
  assert.equal(calls.mock.callCount(), before);
});

test('the embedded sample suppresses prices at exactly 48 hours', async (t) => {
  const env = { ...process.env };
  delete env.CARD_DATA_ORIGIN;
  delete env.CARD_DATA_TOKEN;
  t.mock.property(process, 'env', env);
  let now = Date.parse(sample.asOf) + 48 * 3600_000 - 1;
  t.mock.method(Date, 'now', () => now);
  assert.equal((await references()).products[3].change7dBps, -200);
  now++;
  assert.ok(
    (await references()).products.every(
      (p) => p.stale && p.marketCents === null && p.change7dBps === null,
    ),
  );
});
