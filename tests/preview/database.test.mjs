import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { cpSync, mkdtempSync, appendFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { install, issueOwner } from '../../scripts/preview/operator.mjs';
import { fixture } from './env.mjs';
import { database } from './database.mjs';

test('installer verifies the full migration inventory and omits all samples', (t) => {
  const env = fixture();
  const sql = install(env.CARD_PREVIEW_ID, env.VERCEL_PROJECT_ID);
  assert.doesNotMatch(sql, /CREATE ROLE|10000000-0000-4000-8000-000000000001|Northstar Cards/);
  assert.throws(() => install('x', env.VERCEL_PROJECT_ID));
  assert.throws(() => install(env.CARD_PREVIEW_ID, "a'; DELETE"));
  const dir = mkdtempSync(join(tmpdir(), 'cc-migrations-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  cpSync('db', dir, { recursive: true });
  appendFileSync(join(dir, '001-foundation.sql'), '--changed');
  assert.throws(() => install(env.CARD_PREVIEW_ID, env.VERCEL_PROJECT_ID, dir), /checksum/);
  appendFileSync(join(dir, '025-next.sql'), '--new');
  assert.throws(() => install(env.CARD_PREVIEW_ID, env.VERCEL_PROJECT_ID, dir), /inventory/);
});

test('preview installation refuses unrelated namespaces and public objects without changing access or data', async (t) => {
  const db = await database();
  t.after(db.stop);
  const { installer } = db;
  const env = fixture();
  const sql = install(env.CARD_PREVIEW_ID, env.VERCEL_PROJECT_ID);
  const permissions = async () =>
    (
      await installer.query(`SELECT datacl, nspacl, to_regnamespace('preview') AS installed
        FROM pg_database, pg_namespace WHERE datname=current_database() AND nspname='public'`)
    ).rows[0];
  const untouched = await permissions();
  const refuse = async () => {
    await assert.rejects(installer.query(sql), /fresh dedicated preview database/);
    await installer.query('ROLLBACK');
    assert.deepEqual(await permissions(), untouched);
  };
  await installer.query(`CREATE SCHEMA unrelated;
    CREATE TABLE unrelated.existing (id int);
    INSERT INTO unrelated.existing VALUES (42)`);
  await refuse();
  assert.deepEqual((await installer.query('SELECT * FROM unrelated.existing')).rows, [{ id: 42 }]);
  await installer.query('DROP TABLE unrelated.existing');
  await refuse();
  await installer.query('DROP SCHEMA unrelated; CREATE DOMAIN public.prior_value AS integer');
  await refuse();
  assert.equal((await installer.query('SELECT 42::public.prior_value AS id')).rows[0].id, 42);
  await installer.query('DROP DOMAIN public.prior_value; CREATE TABLE public.prior_table(id int)');
  await refuse();
  await installer.query('DROP TABLE public.prior_table; SELECT lo_create(0)');
  await refuse();
});

test('ordinary installer and restricted runtime enforce empty install, policy separation, rotation and rollback', async (t) => {
  const db = await database();
  t.after(db.stop);
  const { installer, admin } = db;
  const { CARD_PREVIEW_ID: id, VERCEL_PROJECT_ID: project, VERCEL_URL: host } = fixture();
  const sql = install(id, project);
  const refuse = async (c, query) => {
    await assert.rejects(c.query(query));
    await c.query('ROLLBACK');
  };
  const select = async (c, q, args = []) => (await c.query(q, args)).rows[0];
  await refuse(admin, sql);
  await admin.query('GRANT card_identity TO card_app');
  await refuse(installer, sql);
  await admin.query('REVOKE card_identity FROM card_app');
  await refuse(installer, sql.replace(/COMMIT;\s*$/, 'SELECT 1/0; COMMIT;'));
  assert.equal((await select(installer, "select to_regclass('public.retailers') r")).r, null);
  await installer.query(sql);
  await refuse(installer, sql);
  const app = await db.connect('card_app');
  assert.equal((await select(app, 'SELECT count(*)::int n FROM retailers')).n, 0);
  assert.equal(
    (
      await select(
        app,
        "SELECT count(*)::int n FROM pg_class WHERE relnamespace='public'::regnamespace AND relkind='r' AND NOT (relrowsecurity AND relforcerowsecurity)",
      )
    ).n,
    0,
  );
  assert.equal(
    (
      await select(
        app,
        "SELECT has_column_privilege('card_identity','members','email','SELECT') OR has_table_privilege('card_routing','sales','SELECT') AS leak",
      )
    ).leak,
    false,
  );
  assert.equal((await select(app, 'SELECT project FROM preview.installation')).project, project);
  await assert.rejects(app.query('DELETE FROM preview.installation'));
  await assert.rejects(app.query('INSERT INTO preview.owner_entry DEFAULT VALUES'));
  await assert.rejects(app.query('SET ROLE card_identity'));
  await assert.rejects(app.query('CREATE TABLE public.leak(a int)'));
  await app.query('BEGIN');
  await app.query("SELECT set_config('card.retailer',$1,true)", [id]);
  const state = await select(
    app,
    "SELECT (SELECT count(*)::int FROM members WHERE role='owner' AND status='active') AS owners, (SELECT count(*)::int FROM locations) AS sites, (SELECT count(*)::int FROM skus) AS stock",
  );
  assert.deepEqual(state, { owners: 1, sites: 1, stock: 0 });
  await app.query('ROLLBACK');
  const old = issueOwner(id, project, host);
  assert.ok(!old.sql.includes(old.code.split('.').at(-1)));
  await refuse(installer, issueOwner(randomUUID(), project, host).sql);
  await refuse(installer, issueOwner(id, project + 'other', host).sql);
  await installer.query(old.sql);
  const next = issueOwner(id, project, host);
  await installer.query(next.sql);
  await app.query('BEGIN');
  await app.query("SELECT set_config('card.retailer',$1,true)", [id]);
  const current = await select(
    app,
    "SELECT count(*)::int n, bool_and(valid_until > now() AND valid_until <= now()+interval '15 minutes') valid FROM preview.owner_entry",
  );
  assert.deepEqual(current, { n: 1, valid: true });
  await app.query('ROLLBACK');
  assert.equal((await select(app, 'SELECT count(*)::int n FROM preview.owner_entry')).n, 0);
});
