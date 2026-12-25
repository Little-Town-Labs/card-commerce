import { execFileSync } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import {
  chmodSync,
  mkdtempSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmdirSync,
  lstatSync,
} from 'node:fs';
import { join, resolve } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import pg from 'pg';

const docker = (...args) => execFileSync('docker', args, { encoding: 'utf8', timeout: 60000 }).trim();
const image = 'postgres:17.7-alpine';
const label = 'io.card-commerce.task=card-commerce-pilot-01';
const project = 'card-commerce-pilot-01';
const config = (socket) => ({
  host: socket,
  port: 5432,
  user: 'postgres',
  database: 'postgres',
  ssl: false,
  connectionTimeoutMillis: 2000,
});

async function migrate(client) {
  await client.query('BEGIN');
  try {
    await client.query(
      'CREATE TABLE IF NOT EXISTS schema_migrations (file text PRIMARY KEY, checksum text NOT NULL)',
    );
    for (const file of readdirSync('db')
      .filter((name) => /^\d{3}-[\w-]+\.sql$/.test(name))
      .sort()) {
      const body = readFileSync(join('db', file), 'utf8');
      const checksum = createHash('sha256').update(body).digest('hex');
      const prev = (await client.query('SELECT checksum FROM schema_migrations WHERE file=$1', [file]))
        .rows[0];
      if (prev) {
        if (prev.checksum !== checksum)
          throw new Error('Applied migration changed: ' + file + '. Add a new migration.');
        continue;
      }
      await client.query(body);
      await client.query('INSERT INTO schema_migrations VALUES ($1,$2)', [file, checksum]);
    }
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  }
}

// No TCP listener, published port, shared database, .env or provider access.
// The owner-only directory around the Unix socket is the trust boundary.
export async function startDatabase({ ephemeral = true } = {}) {
  const context = docker('context', 'inspect', '--format', '{{.Endpoints.docker.Host}}');
  if (!context.startsWith('unix://') || process.env.DOCKER_HOST)
    throw Error('Use a local Docker context without DOCKER_HOST.');
  const name = ephemeral ? project + '-' + randomUUID() : project + '-demo';
  const uid = process.getuid(),
    gid = process.getgid();
  const privateDir = mkdtempSync('/tmp/card-pg-');
  chmodSync(privateDir, 0o700);
  const socket = join(privateDir, 'socket');
  mkdirSync(socket, { mode: 0o700 });
  const mounts = ['--mount', `type=bind,src=${socket},dst=/var/run/postgresql`];
  if (!ephemeral) {
    const root = resolve('.local');
    mkdirSync(root, { recursive: true, mode: 0o700 });
    if (!lstatSync(root).isDirectory() || lstatSync(root).uid !== uid)
      throw Error('Expected a private local data directory.');
    chmodSync(root, 0o700);
    mounts.push('--mount', `type=bind,src=${root},dst=/var/lib/postgresql/data`);
  }
  let container;
  function stop() {
    if (container) {
      const running = docker(
        'ps',
        '-aq',
        '--no-trunc',
        '--filter',
        'id=' + container,
        '--filter',
        'label=' + label,
      );
      if (running === container) {
        try {
          docker('stop', '-t', '8', container);
        } catch (error) {
          if (!String(error.stderr).includes('No such container')) throw error;
        }
      }
      container = undefined;
    }
    try {
      rmdirSync(socket);
      rmdirSync(privateDir);
    } catch {
      /* Leave any unexpected contents intact. */
    }
  }
  try {
    container = docker(
      'run',
      '-d',
      '--rm',
      '--network',
      'none',
      '--name',
      name,
      '--label',
      label,
      '--user',
      uid + ':' + gid,
      ...mounts,
      '-e',
      'PGDATA=' + (ephemeral ? '/tmp/card-data' : '/var/lib/postgresql/data/db'),
      '-e',
      'POSTGRES_HOST_AUTH_METHOD=trust',
      '-e',
      'POSTGRES_INITDB_ARGS=--encoding=UTF8 --locale=C',
      image,
      'postgres',
      '-c',
      'listen_addresses=',
      '-c',
      'unix_socket_directories=/var/run/postgresql',
      '-c',
      'unix_socket_permissions=0700',
      '-c',
      'log_min_error_statement=panic',
      '-c',
      'log_statement=none',
    );
    // The temporary initialization server and the final server can briefly
    // share a socket path. A successful connection is the readiness signal.
    let client;
    for (let i = 0; i < 150; i++) {
      if (i % 10 === 0 && !docker('ps', '-q', '--filter', 'id=' + container))
        throw Error('Isolated PostgreSQL container exited at startup.');
      let ready = false;
      try {
        ready =
          lstatSync(socket + '/.s.PGSQL.5432').isSocket() &&
          docker('exec', container, 'cat', '/proc/1/comm') === 'postgres';
      } catch (e) {
        if (e.code !== 'ENOENT') throw e;
      }
      if (ready) {
        chmodSync(socket, 0o700);
        const attempt = new pg.Client(config(socket));
        try {
          await attempt.connect();
          client = attempt;
          break;
        } catch (error) {
          await attempt.end();
          if (!['ENOENT', 'ECONNREFUSED', '57P03'].includes(error.code)) throw error;
        }
      }
      await wait(100);
    }
    if (!client) throw Error('Local database did not start.');
    try {
      await migrate(client);
    } finally {
      await client.end();
    }
    return { socket, stop };
  } catch (error) {
    stop();
    throw error;
  }
}
