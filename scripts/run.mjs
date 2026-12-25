import { randomBytes } from 'node:crypto';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { setTimeout as delay } from 'node:timers/promises';
import { readdirSync } from 'node:fs';
import { createServer } from 'node:net';
import { startDatabase } from './db.mjs';

const mode = process.argv[2];
if (!['dev', 'start', 'preview', 'test', 'e2e'].includes(mode))
  throw new Error('Use dev, start, preview, test or e2e');
const ephemeral = ['preview', 'test', 'e2e'].includes(mode);
const children = new Set();
let interrupted = false;
const halt = () => {
  interrupted = true;
  for (const child of children) child.kill('SIGTERM');
};
process.on('SIGINT', halt);
process.on('SIGTERM', halt);

async function allocatePort() {
  const server = createServer();
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const port = server.address().port;
  server.close();
  await once(server, 'close');
  return port;
}
const port = ephemeral ? await allocatePort() : Number(process.env.CARD_PORT || 3410);
if (!Number.isInteger(port) || port < 1024 || port > 65535) throw Error('Invalid CARD_PORT');
const db = await startDatabase({ ephemeral });
const env = {
  ...process.env,
  CARD_LOCAL: 'synthetic',
  ...(mode === 'e2e' ? { CARD_CATALOG_SYNC: randomBytes(32).toString('hex') } : {}),
  CARD_SOCKET: db.socket,
  CARD_PORT: String(port),
  CARD_URL: 'http://127.0.0.1:' + port,
  NEXT_TELEMETRY_DISABLED: '1',
};
function start(args, cwd = '.') {
  if (interrupted) throw Error('Interrupted');
  const child = spawn(process.execPath, args, { cwd, env, stdio: 'inherit' });
  children.add(child);
  child.once('exit', () => children.delete(child));
  return child;
}
async function waitFor(child) {
  const [code] = await once(child, 'exit');
  if (code !== 0 && !interrupted) process.exitCode = code ?? 1;
}
try {
  if (mode === 'test') {
    const selected = new Set(process.argv.slice(3).map((name) => name + '.test.ts'));
    const files = readdirSync('tests')
      .filter((s) => s.endsWith('.test.ts') && (!selected.size || selected.has(s)))
      .map((s) => 'tests/' + s);
    if (!files.length || (selected.size && selected.size !== files.length))
      throw Error('Unknown API suite. Pass a name such as orders or stock.');
    await waitFor(start(['--test', '--test-concurrency=1', ...files]));
  } else {
    const web = start(['server.mjs', mode], 'apps/web');
    if (mode !== 'e2e') await waitFor(web);
    else {
      let ready = false;
      for (let i = 0; i < 150 && children.has(web); i++) {
        if (
          await fetch(env.CARD_URL + '/api/health').then(
            (r) => r.ok,
            () => false,
          )
        ) {
          ready = true;
          break;
        }
        await delay(200);
      }
      if (!ready) throw Error('Test application did not start');
      await waitFor(start(['node_modules/@playwright/test/cli.js', 'test', ...process.argv.slice(3)]));
    }
  }
} finally {
  const exits = Array.from(children, (child) => once(child, 'exit'));
  halt();
  await Promise.all(exits);
  db.stop();
}
