import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { setTimeout as wait } from 'node:timers/promises';
import { install, issueOwner } from '../../scripts/preview/operator.mjs';
import { guestOrder, guestCode } from '../shop-fixture.ts';

export async function ownerCode(installer, env, host = env.VERCEL_URL) {
  const entry = issueOwner(env.CARD_PREVIEW_ID, env.VERCEL_PROJECT_ID, host);
  await installer.query(entry.sql);
  return entry.code;
}

export async function boundaries(h, db, env) {
  const { call } = h;
  await h.start({ CARD_PREVIEW_DATABASE_URL: undefined });
  for (const path of ['health', 'workspace', 'reports/export']) {
    const response = await call(path, path === 'reports/export' ? { body: {} } : {});
    assert.equal(response.status, 503);
    assert.equal(response.data.message, 'Private preview unavailable.');
  }
  assert.equal(h.connections.active, 0);
  await h.start();
  assert.equal((await call('health')).status, 503, 'empty database');
  await db.installer.query(install(env.CARD_PREVIEW_ID, env.VERCEL_PROJECT_ID));
  const cold = await Promise.all(Array.from({ length: 8 }, () => call('health')));
  for (const { status, data, headers } of cold) {
    assert.equal(status, 200);
    assert.deepEqual(data, { status: 'ready', mode: 'preview' });
    assert.match(headers['cache-control'], /no-store/);
    assert.equal(headers['x-content-type-options'], 'nosniff');
    assert.equal(headers['x-frame-options'], 'DENY');
    assert.equal(headers['referrer-policy'], 'no-referrer');
    assert.equal(headers['x-powered-by'], undefined);
  }
  assert.ok(h.connections.high <= 3);
  await h.start({}, false);
  assert.equal((await call('health')).status, 503, 'untrusted certificate');
  await h.start({ VERCEL_PROJECT_ID: env.VERCEL_PROJECT_ID + 'different' });
  assert.equal((await call('health')).status, 503, 'foreign project');
  await h.start({ CARD_PREVIEW_ID: randomUUID() });
  assert.equal((await call('health')).status, 503, 'foreign installation');
  await h.start();
  assert.equal((await call('health')).status, 200);
  // A warm instance must reject the prior inventory boundary.
  await db.installer.query("UPDATE preview.installation SET revision='026.1'");
  assert.equal((await call('health')).status, 503, 'pre-history revision');
  await db.installer.query("UPDATE preview.installation SET revision='020.1'");
  assert.equal((await call('health')).status, 503, 'pre-singles revision');
  await db.installer.query("UPDATE preview.installation SET revision='027.1'");
  assert.equal((await call('health')).status, 200);
  // A warm instance must notice permission drift.
  await db.admin.query('GRANT card_routing TO card_app');
  assert.equal((await call('health')).status, 503);
  await db.admin.query('REVOKE card_routing FROM card_app');
  await db.installer.query('GRANT INSERT ON preview.owner_entry TO card_app');
  assert.equal((await call('health')).status, 503);
  await db.installer.query('REVOKE INSERT ON preview.owner_entry FROM card_app');
  await db.installer.query('ALTER TABLE skus NO FORCE ROW LEVEL SECURITY');
  assert.equal((await call('health')).status, 503);
  await db.installer.query('ALTER TABLE skus FORCE ROW LEVEL SECURITY');
  assert.equal((await call('health')).status, 200);
  assert.equal((await call('workspace')).status, 401);
  for (const path of ['demo/session', 'DeMo/SESSION']) {
    const demo = await call(path, { body: { profile: 'owner' } });
    assert.equal(demo.status, 404);
    assert.equal(demo.cookie, undefined);
  }
  for (const path of ['invitations/accept', 'reports/export']) {
    for (const opt of [
      { host: 'alien.vercel.app', headers: { 'x-forwarded-host': env.VERCEL_URL } },
      { origin: null },
      { origin: 'https://alien.vercel.app' },
      { headers: { 'x-card-action': '0' } },
      { headers: { 'content-type': 'text/plain' } },
    ])
      assert.equal((await call(path, { body: {}, ...opt })).status, 403, path);
    assert.equal((await call(path, { body: '{' })).status, 400);
    assert.equal((await call(path, { body: { extra: 'x'.repeat(65536) } })).status, 413);
  }
  assert.equal((await call('pilot/comparisons', { body: { extra: 'x'.repeat(65536) } })).status, 401);
  assert.equal((await call('pilot/comparisons', { body: { extra: 'x'.repeat(1048576) } })).status, 413);
}

export async function accessChecks(h, db, env) {
  const { call } = h;
  const { installer } = db;
  const accept = (code) => call('invitations/accept', { body: { code } });
  const wrong = await ownerCode(installer, env, 'other.vercel.app');
  assert.equal((await accept(wrong)).status, 404);
  const expired = await ownerCode(installer, env);
  await installer.query('BEGIN');
  await installer.query("SELECT set_config('card.retailer',$1,true)", [env.CARD_PREVIEW_ID]);
  await installer.query("UPDATE preview.owner_entry SET valid_until=now()-interval '1 minute'");
  await installer.query('COMMIT');
  assert.equal((await accept(expired)).status, 404);
  const replaced = await ownerCode(installer, env);
  const entry = await ownerCode(installer, env);
  assert.equal((await accept(replaced)).status, 404);
  const attempts = await Promise.all([accept(entry), accept(entry)]);
  assert.deepEqual(attempts.map((r) => r.status).sort(), [201, 404]);
  const owner = attempts.find((r) => r.status === 201);
  const header = owner.headers['set-cookie'][0];
  assert.ok(header.startsWith('__Host-card_preview=') && !header.includes('Domain='));
  for (const attr of ['HttpOnly', 'SameSite=Strict', 'Secure', 'Path=/;'])
    assert.ok(header.includes(attr));
  const cookie = owner.cookie;
  const workspace = async (c) => call('workspace', { cookie: c });
  const first = await workspace(cookie);
  assert.equal(first.status, 200);
  assert.equal(first.data.retailer.id, env.CARD_PREVIEW_ID);
  assert.equal(first.data.member.role, 'owner');
  assert.equal(first.data.items.length, 0);
  assert.equal((await workspace(cookie.replace('__Host-card_preview', 'card_demo'))).status, 401);
  const code = (
    await call('invitations', {
      cookie,
      body: { name: 'Test worker', email: 'worker@example.test', role: 'cashier' },
    })
  ).data.code;
  const other = 'other.vercel.app';
  await h.start({ VERCEL_URL: other });
  assert.equal((await call('workspace', { cookie, host: other })).status, 401);
  assert.equal((await call('invitations/accept', { host: other, body: { code } })).status, 404);
  await h.start();
  const worker = await accept(code);
  assert.equal(worker.status, 201);
  assert.equal((await accept(code)).status, 404);
  const member = (await workspace(worker.cookie)).data.member;
  assert.equal(member.role, 'cashier');
  assert.equal((await call('reports/export', { cookie: worker.cookie, body: {} })).status, 403);
  assert.equal(
    (await call('members/' + member.id, { method: 'PATCH', body: { disable: true }, cookie })).status,
    200,
  );
  assert.equal((await workspace(worker.cookie)).status, 401);
  assert.equal(
    (await call('session/switch', { cookie, body: { retailerId: randomUUID() } })).status,
    403,
  );
  const second = await call('retailers', {
    cookie,
    body: { name: 'Other store', location: 'Main', timezone: 'America/New_York' },
  });
  assert.equal(second.status, 201);
  assert.equal((await workspace(cookie)).status, 401);
  const secondStore = await workspace(second.cookie);
  assert.equal(secondStore.data.retailers.length, 2);
  assert.equal(secondStore.data.members.length, 1);
  assert.equal(
    (await call('workspace?locationId=' + first.data.locationId, { cookie: second.cookie })).status,
    404,
  );
  const back = await call('session/switch', {
    cookie: second.cookie,
    body: { retailerId: env.CARD_PREVIEW_ID },
  });
  assert.equal(back.status, 201);
  assert.equal((await workspace(second.cookie)).status, 401);
  assert.equal((await workspace(back.cookie)).data.member.id, first.data.member.id);
  const logout = await call('session/end', { body: {}, cookie: back.cookie });
  assert.equal(logout.status, 201);
  assert.ok(logout.headers['set-cookie'][0].includes('Expires=Thu, 01 Jan 1970'));
  assert.equal((await workspace(back.cookie)).status, 401);
  return (await accept(await ownerCode(installer, env))).cookie;
}

export async function pressure(h, db, env, cookie) {
  const { installer } = db;
  await installer.query('BEGIN');
  const held = () => h.call('session/switch', { cookie, body: { retailerId: randomUUID() } });
  let pending;
  try {
    await installer.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))', [env.CARD_PREVIEW_ID]);
    pending = Promise.all([held(), held(), held()]);
    let waiting = 0;
    for (let n = 0; n < 40 && waiting < 3; n++) {
      waiting = (
        await db.admin.query(
          "SELECT count(*)::int n FROM pg_stat_activity WHERE datname='card_preview' AND usename='card_app' AND wait_event='advisory'",
        )
      ).rows[0].n;
      if (waiting < 3) await wait(30);
    }
    assert.equal(waiting, 3);
    assert.equal((await h.call('health')).status, 503);
  } finally {
    await installer.query('ROLLBACK');
    const complete = await pending;
    assert.ok(complete?.every((r) => r.status === 403));
  }
  assert.equal((await h.call('health')).status, 200);
}

export async function commerce(h, cookie) {
  const { call } = h;
  const workspace = async () => (await call('workspace', { cookie })).data;
  assert.equal((await call('card-data')).status, 401);
  const reference = await call('card-data', { cookie });
  assert.equal(reference.status, 200);
  assert.equal(reference.data.source, 'fixture');
  assert.match(reference.headers['cache-control'], /no-store/);
  const { locationId } = await workspace();
  const report = 'reports?locationId=' + locationId;
  assert.equal((await call(report, { cookie })).status, 200);
  assert.equal((await call(report + '&locationId=' + locationId, { cookie })).status, 400);
  const create = await call('products', {
    cookie,
    body: {
      name: 'Starlight',
      collection: 'Nova',
      variant: 'Standard',
      art: 'Violet',
      kind: 'pack',
      code: 'PLAY-1',
      priceCents: 499,
      barcode: null,
    },
  });
  assert.equal(create.status, 201);
  const skuId = create.data.id;
  assert.equal(
    (await call('stock', { cookie, body: { locationId, skuId, action: 'receive', quantity: 10 } }))
      .status,
    201,
  );
  const site = 'preview-cards';
  const page = 'shops/' + site;
  assert.equal(
    (
      await call('storefront', {
        cookie,
        body: {
          name: 'Preview Cards',
          slug: site,
          locationId,
          skuIds: [skuId],
          theme: 'forest',
          headline: 'Welcome to our test store',
          shippingCents: 550,
          enabled: true,
          version: 0,
        },
      })
    ).status,
    201,
  );
  const shop = await call(page);
  assert.equal(shop.status, 200);
  const input = guestOrder(shop.data, [{ skuId, quantity: 2 }], 'shipping');
  const purchase = () => call(page + '/checkout', { headers, body: input });
  const headers = { 'idempotency-key': randomUUID(), 'x-order-proof': guestCode() };
  const [a, b] = await Promise.all([purchase(), purchase()]);
  assert.equal(a.status, 201);
  assert.deepEqual(b.data, a.data);
  assert.equal(a.data.totalCents, 1548);
  await h.start();
  assert.deepEqual((await purchase()).data, a.data);
  const saved = await workspace();
  assert.equal(saved.items[0].available, 8);
  assert.equal(saved.receipts.length, 1);
  assert.equal((await call(page)).data.items[0].inStock, true);
}

export async function oversized(h, db, env, cookie) {
  const { installer } = db;
  await installer.query('BEGIN');
  await installer.query("SELECT set_config('card.retailer',$1,true)", [env.CARD_PREVIEW_ID]);
  const example = '🚀 Étoile 星'.repeat(45);
  await installer.query(
    "INSERT INTO activity(member_id,action,subject) SELECT id,'Sample export',$1 FROM members CROSS JOIN generate_series(1,7000) WHERE role='owner'",
    [example],
  );
  await installer.query('COMMIT');
  const fetchExport = (overrides = {}) => h.call('reports/export', { cookie, body: {}, ...overrides });
  assert.equal((await fetchExport({ body: { bad: true } })).status, 400);
  assert.equal((await fetchExport({ headers: { 'x-card-context': 'stale' } })).status, 409);
  assert.equal((await fetchExport({ cookie: '' })).status, 401);
  const response = await fetchExport();
  assert.equal(response.status, 201);
  assert.equal(response.headers['content-length'], undefined);
  assert.match(response.headers['cache-control'], /no-store/);
  assert.ok(response.bytes > 4.5 * 1024 * 1024 && response.chunks > 64);
  const { counts, datasets, retailerId } = response.data;
  assert.equal(retailerId, env.CARD_PREVIEW_ID);
  assert.equal(counts.sales, 1);
  assert.equal(datasets.activity.filter((row) => row.subject === example).length, 7000);
  for (const [name, rows] of Object.entries(datasets)) assert.equal(rows.length, counts[name]);
  return response.bytes;
}
