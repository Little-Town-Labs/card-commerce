import { test } from 'node:test';
import assert from 'node:assert/strict';
import pg from 'pg';
import { startDatabase } from '../scripts/db.mjs';

test('fresh PostgreSQL startup waits for a successful connection and runs migrations once', async (t) => {
  const unavailable = ['ENOENT', 'ECONNREFUSED', '57P03'];
  const connections = new Set<pg.Client>();
  const ended = new Set<pg.Client>();
  const original = pg.Client.prototype;
  const { connect, end, query } = original;
  let transactions = 0;
  t.mock.method(original, 'connect', async function (this: pg.Client) {
    assert.ok(!connections.has(this), 'do not reuse an interrupted client');
    connections.add(this);
    const code = unavailable.shift();
    if (code) throw Object.assign(Error('test startup'), { code });
    return Reflect.apply(connect, this, []);
  });
  t.mock.method(original, 'end', function (this: pg.Client, ...args: unknown[]) {
    ended.add(this);
    return Reflect.apply(end, this, args);
  });
  t.mock.method(original, 'query', function (this: pg.Client, ...args: unknown[]) {
    if (args[0] === 'BEGIN') transactions++;
    return Reflect.apply(query, this, args);
  });
  const db = await startDatabase({ ephemeral: true });
  try {
    assert.ok(connections.size >= 4);
    assert.equal(transactions, 1);
    assert.deepEqual(ended, connections);
  } finally {
    db.stop();
  }
});

test('a terminal startup refusal is surfaced once and never attempts a migration', async (t) => {
  const problem = Object.assign(Error('Terminal fixture'), { code: 'EACCES' });
  const connect = t.mock.method(pg.Client.prototype, 'connect', async () => {
    throw problem;
  });
  const end = t.mock.method(pg.Client.prototype, 'end');
  const query = t.mock.method(pg.Client.prototype, 'query');
  await assert.rejects(startDatabase({ ephemeral: true }), (e) => e === problem);
  assert.equal(connect.mock.callCount(), 1);
  assert.equal(end.mock.callCount(), 1);
  assert.equal(query.mock.callCount(), 0);
});

test('migration errors roll back and are never treated as a connection retry', async (t) => {
  const query = pg.Client.prototype.query;
  const failure = Object.assign(Error('Fail after database is connected'), { code: 'ECONNREFUSED' });
  let attempts = 0;
  let rollbacks = 0;
  t.mock.method(pg.Client.prototype, 'query', function (this: pg.Client, ...args: unknown[]) {
    if (args[0] === 'BEGIN') attempts++;
    if (args[0] === 'ROLLBACK') rollbacks++;
    if (String(args[0]).startsWith('CREATE TABLE IF NOT EXISTS schema_migrations')) throw failure;
    return Reflect.apply(query, this, args);
  });
  await assert.rejects(startDatabase({ ephemeral: true }), (e) => e === failure);
  assert.equal(attempts, 1);
  assert.equal(rollbacks, 1);
});
