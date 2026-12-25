// Run against the disposable database from pnpm services:dev only.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
const origin = 'http://127.0.0.1:34891';
const get = (path) => fetch(origin + path, { redirect: 'manual' });
const post = (path, body, cookie = '', source = origin) =>
  fetch(origin + path, {
    method: 'POST',
    redirect: 'manual',
    body: JSON.stringify(body),
    headers: {
      origin: source,
      'x-card-action': '1',
      'content-type': 'application/json',
      cookie,
      'idempotency-key': randomUUID(),
    },
  });
assert.deepEqual(await (await get('/api/health')).json(), { status: 'ready', mode: 'synthetic' });
for (const path of ['/', '/till', '/shop/northstar', '/till-worker.js']) {
  const result = await get(path);
  assert.equal(result.status, 200, path);
  await result.body.cancel();
}
const route = '/api/reports/export';
assert.equal((await post('/internal/reports/export', {})).status, 404);
assert.equal((await post(route, {})).status, 401);
const login = await post('/api/demo/session', { profile: 'owner' });
assert.equal(login.status, 201);
const cookie = login.headers.get('set-cookie').split(';')[0];
try {
  assert.equal((await post(route, {}, cookie, 'https://wrong.invalid')).status, 403);
  assert.equal((await post(route, { extra: 'x'.repeat(65536) }, cookie)).status, 413);
  const result = await post(route, {}, cookie);
  assert.equal(result.status, 201);
  const { counts, datasets } = await result.json();
  assert.ok(Object.keys(datasets).length > 0);
  for (const [name, rows] of Object.entries(datasets)) assert.equal(rows.length, counts[name]);
  console.log('Both services passed. Export dataset counts matched:', Object.keys(datasets).length);
} finally {
  assert.equal((await post('/api/session/end', {}, cookie)).status, 201);
}
assert.equal((await post(route, {}, cookie)).status, 401);
