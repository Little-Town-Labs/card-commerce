// Optional deeper rehearsal with the upstream Vercel Next.js builder installed
// in a disposable tools directory. Never import its dependencies at runtime.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdtempSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { homedir } from 'node:os';
import { resolve, join } from 'node:path';
import { stage } from '../../scripts/preview/stage.mjs';
import { install } from '../../scripts/preview/operator.mjs';
import { fixture } from './env.mjs';
import { database } from './database.mjs';
import { harness, baseEnv } from './server.mjs';
import { accessChecks, commerce, oversized } from './scenarios.mjs';

if (process.argv.length !== 3) throw Error('Specify the isolated builder tool directory.');
if (process.env.DOCKER_HOST) throw Error('Use a local Docker context without DOCKER_HOST.');
const toolRoot = resolve(process.argv[2]);
const tools = createRequire(join(toolRoot, 'package.json'));
for (const [name, version] of [
  ['@vercel/next', '43.0.1'],
  ['@vercel/build-utils', '15.17.0'],
]) {
  const pkg = JSON.parse(readFileSync(join(toolRoot, 'node_modules', name, 'package.json'), 'utf8'));
  assert.equal(pkg.version, version);
}

const cache = join(homedir(), '.cache');
mkdirSync(cache, { recursive: true });
const scratch = mkdtempSync(join(cache, 'cc-preview-functions-'));
const env = fixture();
const context = process.env.DOCKER_CONTEXT;
const source = join(scratch, 'source');
const workPath = join(scratch, 'build');
const routes = ['/api/[...path]', '/api/reports/export', '/shop/[slug]'];
async function buildPackages() {
  // The isolated builder does not inherit user or project credentials.
  for (const name of Object.keys(process.env)) delete process.env[name];
  Object.assign(process.env, baseEnv, env, { HOME: scratch });
  const { build } = tools('@vercel/next');
  const { glob, download } = tools('@vercel/build-utils');
  const contents = stage(source);
  mkdirSync(workPath);
  const files = await glob('**', source);
  assert.deepEqual(Object.keys(files).sort(), contents);
  const settings = JSON.parse(readFileSync(new URL('./standalone.json', import.meta.url), 'utf8'));
  const result = await build({
    workPath,
    files,
    entrypoint: 'package.json',
    config: { ...settings, rootDirectory: 'apps/web', nodeVersion: '24.x' },
    meta: { isDev: false },
  });
  for (const [index, route] of routes.entries()) {
    const fn = result.output[route.slice(1)];
    assert.equal(fn.type, 'Lambda');
    assert.equal(fn.runtime, 'nodejs24.x');
    if (route === '/api/reports/export') assert.equal(fn.supportsResponseStreaming, true);
    assert.ok(Object.values(fn.files).every((f) => ['FileBlob', 'FileFsRef'].includes(f.type)));
    const folder = join(scratch, 'function-' + index);
    mkdirSync(folder);
    await download(fn.files, folder);
    console.log('Packaged', route, fn.runtime, Object.keys(fn.files).length, 'files');
  }
}

async function withFunction(index, db, check) {
  const dir = mkdtempSync('/tmp/cc-preview-');
  let h;
  try {
    h = await harness(dir, db.socket, env, join(scratch, 'function-' + index), routes[index]);
    await h.start();
    await check(h);
  } finally {
    await h?.close();
    rmSync(dir, { recursive: true, force: true });
  }
}

try {
  await buildPackages();
  // Docker needs the user's local Unix context, never any remote connection.
  process.env.HOME = baseEnv.HOME;
  if (context) process.env.DOCKER_CONTEXT = context;
  const db = await database();
  try {
    await db.installer.query(install(env.CARD_PREVIEW_ID, env.VERCEL_PROJECT_ID));
    await withFunction(0, db, async (api) => {
      await withFunction(1, db, async (download) => {
        const routed = {
          ...api,
          call: (path, opts) =>
            path === 'reports/export' ? download.call(path, opts) : api.call(path, opts),
        };
        assert.equal((await api.call('health')).data.mode, 'preview');
        const cookie = await accessChecks(routed, db, env);
        await commerce(api, cookie);
        const bytes = await oversized(download, db, env, cookie);
        console.log(
          'Packaged access controls, checkout retry, restart and export passed.',
          bytes,
          'bytes',
        );
      });
    });
    await withFunction(2, db, async (shop) => {
      const result = await shop.call('/shop/preview-cards');
      assert.equal(result.status, 200);
      assert.match(result.headers['content-type'], /^text\/html/);
      console.log('Packaged storefront rendered.');
    });
  } finally {
    await db.stop();
  }
} finally {
  rmSync(scratch, { recursive: true, force: true });
}
