import { test } from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import { fixture } from './support.ts';
const api = await fixture();

test('a new retailer has its own owner, location and settings', async () => {
  const { owner, locationId } = await api.store();
  const before = await owner.workspace();
  assert.equal(before.retailer.currency, 'USD');
  assert.equal(before.members.length, 1);
  assert.equal(before.locations[0]!.id, locationId);
  await owner.patch('/retailer', { name: 'Sunrise Cards', timezone: 'America/New_York' });
  await owner.patch('/locations/' + locationId, { name: 'Downtown' });
  await owner.post('/locations', { name: 'West' });
  await owner.post('/locations', { name: 'west' }, 409);
  await owner.post('/locations', { name: '   ' }, 400);
  await owner.patch('/retailer', { name: 'Sunrise Cards', timezone: 'Mars/Local' }, 400);
  const now = await owner.workspace();
  assert.equal(now.retailer.name, 'Sunrise Cards');
  assert.deepEqual(
    now.locations.map((x) => x.name),
    ['Downtown', 'West'],
  );
  assert.ok(now.activity.some((x) => x.actor === now.member.name && x.subject === 'West'));
  const other = now.retailers.find((x) => x.id !== now.retailer.id)!;
  await owner.post('/session/switch', { retailerId: other.id });
  assert.equal((await owner.workspace()).retailer.id, other.id);
  await owner.post('/session/switch', { retailerId: now.retailer.id });
  assert.equal((await owner.workspace()).locations.length, 2);
});
test('one-use invitation, permissions, role change and revocation', async () => {
  const { owner } = await api.store();
  const invitation = { name: 'Jo Doe', email: 'jo@example.test', role: 'cashier' };
  const { code } = await owner.post('/invitations', invitation);
  await owner.post('/invitations', { ...invitation, email: 'Jo@EXAMPLE.TEST' }, 409);
  assert.equal(JSON.stringify(await owner.workspace()).includes(code.split('.')[1]), false);
  const candidates = [api.client(), api.client()];
  const results = await Promise.all(
    candidates.map(async (c) => {
      const r = await fetch(api.url + '/invitations/accept', {
        method: 'POST',
        headers: { 'x-card-action': '1', 'content-type': 'application/json' },
        body: JSON.stringify({ code }),
      });
      if (r.ok) c.cookie = r.headers.get('set-cookie')!.split(';')[0]!;
      return r.status;
    }),
  );
  assert.deepEqual(results.sort(), [201, 404]);
  const employee = candidates.find((c) => c.cookie)!;
  const data = await employee.workspace();
  assert.equal(data.member.role, 'cashier');
  assert.equal(data.members.length, 0);
  await employee.post('/locations', { name: 'Forbidden' }, 403);
  await owner.patch('/members/' + data.member.id, { role: 'manager' });
  await employee.post('/locations', { name: 'Back room' });
  await owner.patch('/members/' + data.member.id, { disable: true });
  await employee.get('/workspace', 401);
  await owner.patch('/members/' + (await owner.workspace()).member.id, { disable: true }, 409);
});
test('synthetic identities stay scoped, even on guessed identifiers', async () => {
  const second = api.client();
  await second.login('second');
  const primary = api.client();
  await primary.login();
  const a = await primary.workspace(),
    b = await second.workspace();
  assert.notEqual(a.retailer.id, b.retailer.id);
  assert.ok(!a.retailers.some((x) => x.id === b.retailer.id));
  await primary.get('/workspace?locationId=' + b.locationId, 404);
  await primary.patch('/locations/' + b.locationId, { name: 'Hidden' }, 404);
  await primary.post('/session/switch', { retailerId: b.retailer.id }, 403);
  assert.equal((await primary.workspace()).retailer.id, a.retailer.id);
  for (const profile of ['cashier', 'inventory', 'manager', 'fulfillment'] as const) {
    const c = api.client();
    await c.login(profile);
    assert.equal((await c.workspace()).member.role, profile);
    await c.post('/invitations', { name: 'Test', email: 'x@example.test', role: 'owner' }, 403);
    await c.patch('/retailer', { name: 'No', timezone: 'UTC' }, 403);
  }
  await primary.post('/session/end', {});
  await primary.get('/workspace', 401);
});
test('local-only session boundary rejects cross-site writes and unauthenticated reads', async () => {
  await api.client().get('/workspace', 401);
  for (const origin of ['https://example.test', 'null']) {
    const res = await fetch(api.url + '/demo/session', {
      method: 'POST',
      headers: { origin, 'content-type': 'application/json', 'x-card-action': '1' },
      body: '{"profile":"owner"}',
    });
    assert.equal(res.status, 403);
  }
});
test('runtime cannot see unscoped tenant tables, including after abort', async () => {
  const client = new pg.Client({
    host: process.env.CARD_SOCKET!,
    port: 5432,
    user: 'card_app',
    database: 'postgres',
    ssl: false,
  });
  await client.connect();
  try {
    const q = (text: string) => client.query(text);
    assert.equal((await q('SELECT * FROM members')).rowCount, 0);
    await q('BEGIN');
    await q("SELECT set_config('card.retailer','10000000-0000-4000-8000-000000000001',true)");
    assert.equal((await q('SELECT * FROM members WHERE NOT service_actor')).rowCount, 5);
    assert.equal(
      (await q("SELECT * FROM members WHERE service_actor AND status='disabled'")).rowCount,
      1,
    );
    await assert.rejects(
      q(
        "INSERT INTO locations(retailer_id,name) VALUES('10000000-0000-4000-8000-000000000002','Other')",
      ),
      { code: '42501' },
    );
    await q('ROLLBACK');
    assert.equal((await q('SELECT * FROM locations')).rowCount, 0);
    await q('BEGIN');
    await q("SELECT set_config('card.retailer','10000000-0000-4000-8000-000000000002',true)");
    assert.equal((await q('SELECT * FROM members')).rowCount, 1);
    await q('COMMIT');
    assert.equal((await q('SELECT * FROM members')).rowCount, 0);
  } finally {
    await client.end();
  }
});

test('stale tab cannot post an edit to an active but different store', async () => {
  const primary = api.client();
  await primary.login();
  const a = await primary.workspace();
  const other = api.client();
  await other.login('second');
  const before = await other.workspace();
  const response = await fetch(api.url + '/locations', {
    method: 'POST',
    headers: {
      cookie: other.cookie,
      'content-type': 'application/json',
      'x-card-action': '1',
      'x-card-context': a.retailer.id + ':' + a.member.id,
    },
    body: JSON.stringify({ name: 'Wrong store' }),
  });
  assert.equal(response.status, 409);
  const check = await fetch(api.url + '/reconciliation', {
    headers: { cookie: other.cookie, 'x-card-context': a.retailer.id + ':' + a.member.id },
  });
  assert.equal(check.status, 409);
  assert.deepEqual((await other.workspace()).locations, before.locations);
});

test('the runtime role is not a table owner and every tenant table has forced RLS', async () => {
  const client = new pg.Client({
    host: process.env.CARD_SOCKET!,
    port: 5432,
    user: 'card_app',
    database: 'postgres',
    ssl: false,
  });
  await client.connect();
  try {
    const tables = await client.query(
      `SELECT c.relname FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relkind='r' AND c.relname<>'schema_migrations' AND (NOT c.relrowsecurity OR NOT c.relforcerowsecurity OR pg_get_userbyid(c.relowner)=current_user)`,
    );
    assert.deepEqual(tables.rows, []);
    assert.equal(
      (
        await client.query(
          'SELECT rolsuper OR rolbypassrls AS privileged FROM pg_roles WHERE rolname=current_user',
        )
      ).rows[0].privileged,
      false,
    );
    for (const query of [
      'DELETE FROM movements',
      'UPDATE balances SET on_hand=0',
      'DELETE FROM sales',
      'UPDATE operations SET result=NULL',
    ]) {
      await assert.rejects(client.query(query), { code: '42501' });
    }
  } finally {
    await client.end();
  }
});
