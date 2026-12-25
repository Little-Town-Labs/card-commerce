import test from 'node:test';
import assert from 'node:assert/strict';
import { sendLink, verifyLink } from '../../apps/api/dist/neon-login.js';

const login = {
  base: 'https://example.test/auth',
  owner: 'owner-id',
  address: 'owner@example.test',
  host: 'test.vercel.app',
};
test('only a fresh, verified Neon session can enter, bound to owner ID and email', async (t) => {
  const user = { id: login.owner, email: login.address, emailVerified: true };
  const session = { userId: user.id, expiresAt: new Date(Date.now() + 60000) };
  let payload = { user, session };
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    const h = new Headers(init.headers);
    assert.equal(h.get('origin'), 'https://test.vercel.app');
    assert.equal(h.get('authorization'), null);
    if (init.method === 'POST') {
      assert.equal(url, login.base + '/sign-in/magic-link');
      assert.deepEqual(JSON.parse(init.body), {
        email: login.address,
        callbackURL: 'https://test.vercel.app/',
      });
      return Response.json(
        { status: true },
        {
          headers: { 'set-cookie': '__Secure-neon-auth.session_challenge=challenge; Secure; HttpOnly' },
        },
      );
    }
    assert.equal(url, login.base + '/get-session?neon_auth_session_verifier=abc');
    assert.equal(h.get('cookie'), '__Secure-neon-auth.session_challenge=challenge');
    return Response.json(payload);
  });
  assert.equal(await sendLink(login, login.address), 'challenge');
  const run = () =>
    verifyLink(
      login,
      'abc',
      '__Host-card_challenge=challenge; __Secure-neon-auth.session_token=ignored',
    );
  assert.deepEqual(await run(), { owner: true, address: login.address });
  for (const bad of [
    null,
    { user: { ...user, emailVerified: false }, session },
    { user, session: { ...session, expiresAt: 0 } },
    { user, session: { ...session, userId: 'other' } },
    { user: { ...user, email: 'other@example.test' }, session },
    { user: { ...user, id: 'other' }, session: { ...session, userId: 'other' } },
  ]) {
    payload = bad;
    await assert.rejects(run);
  }
});

import { database } from './database.mjs';
import { fixture } from './env.mjs';
import { install } from '../../scripts/preview/operator.mjs';
import { createApi } from '../../apps/api/dist/application.js';
import { request } from 'node:http';

test('the production API protects the whole store and issues revocable tenant sessions', async (t) => {
  const db = await database();
  t.after(db.stop);
  const env = fixture();
  const installation = env.CARD_PREVIEW_ID,
    project = env.VERCEL_PROJECT_ID;
  await db.installer.query(install(installation, project));
  const app = await createApi({
    installation,
    project,
    login,
    host: login.host,
    pool: { host: db.socket, database: 'card_preview', user: 'card_app', ssl: false },
  });
  await app.listen(0, '127.0.0.1');
  t.after(() => app.close());
  const port = app.getHttpServer().address().port;
  let sends = 0;
  let user = { id: login.owner, email: login.address, emailVerified: true };
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    if (init.method === 'POST') {
      sends++;
      return Response.json({ status: true });
    }
    return Response.json({
      user,
      session: { userId: user.id, expiresAt: new Date(Date.now() + 60000) },
    });
  });
  function call(path, body, cookie = '', origin = 'https://' + login.host) {
    return new Promise((resolve, reject) => {
      const req = request(
        {
          host: '127.0.0.1',
          port,
          path: '/api/' + path,
          method: body ? 'POST' : 'GET',
          headers: {
            host: login.host,
            origin,
            cookie,
            'content-type': 'application/json',
            'x-card-action': '1',
          },
        },
        (res) => {
          let s = '';
          res.on('data', (x) => (s += x));
          res.on('end', () =>
            resolve({
              status: res.statusCode,
              cookie: res.headers['set-cookie']
                ?.find((line) => line.startsWith('__Host-card_preview='))
                ?.split(';')[0],
              data: JSON.parse(s),
            }),
          );
        },
      );
      req.on('error', reject);
      req.end(JSON.stringify(body));
    });
  }
  for (const path of [
    'workspace',
    'shops/preview-cards',
    'health',
    'reports/export',
    'invitations/accept',
    'demo/session',
  ])
    assert.equal((await call(path)).status, 401);
  assert.equal(
    (await call('login/link', { email: login.address }, '', 'https://elsewhere.test')).status,
    403,
  );
  assert.equal((await call('login/link', { email: 'other@example.test' })).status, 201);
  assert.equal(sends, 0);
  assert.equal((await call('login/link', { email: login.address })).status, 201);
  assert.equal(sends, 1);
  const open = () => call('login/complete', { verifier: 'abc' });
  const { cookie, status } = await open();
  assert.equal(status, 201);
  assert.match(cookie, /^__Host-card_preview=/);
  const workspace = await call('workspace', undefined, cookie);
  assert.equal(workspace.data.member.role, 'owner');
  assert.equal((await call('invitations/accept', { code: 'legacy' }, cookie)).status, 404);
  user = { id: 'another', email: 'staff@example.test', emailVerified: true };
  assert.equal((await open()).status, 404);
  const invited = await call(
    'invitations',
    { name: 'Test User', email: user.email, role: 'cashier' },
    cookie,
  );
  assert.deepEqual(invited.data, { ok: true });
  const staff = await open();
  assert.equal(staff.status, 201);
  assert.equal((await call('workspace', undefined, staff.cookie)).data.member.role, 'cashier');
  assert.equal((await call('session/end', {}, cookie)).status, 201);
  assert.equal((await call('workspace', undefined, cookie)).status, 401);
});
