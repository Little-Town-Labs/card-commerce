import { test } from 'node:test';
import { join } from 'node:path';
import { mkdtempSync, rmSync, readFileSync, readdirSync, mkdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { stage } from '../../scripts/preview/stage.mjs';
import { database } from './database.mjs';
import { fixture } from './env.mjs';
import { harness, baseEnv } from './server.mjs';
import { boundaries, accessChecks, commerce, pressure, oversized } from './scenarios.mjs';
import { browserChecks } from './browsers.mjs';

function compile(source, env) {
  stage(source);
  const options = { cwd: source, env: { ...baseEnv, ...env }, stdio: 'inherit' };
  // Reuse the local store populated by the frozen checkout install.
  execFileSync('pnpm', ['install', '--offline', '--frozen-lockfile'], options);
  execFileSync('pnpm', ['run', 'preview:build'], options);
  const staticRoot = join(source, 'apps/web/.next/static');
  const password = new URL(env.CARD_PREVIEW_DATABASE_URL).password;
  for (const file of readdirSync(staticRoot, { recursive: true, withFileTypes: true })) {
    if (!file.isFile()) continue;
    const content = readFileSync(join(file.parentPath, file.name));
    assert.ok(
      !content.includes(password) && !content.includes(env.CARD_PREVIEW_ID),
      'private setting in client files',
    );
  }
}

test('production framework build in private Preview mode', { timeout: 240000 }, async (t) => {
  const cache = join(homedir(), '.cache');
  mkdirSync(cache, { recursive: true });
  const work = mkdtempSync(join(cache, 'cc-preview-build-'));
  const source = join(work, 'source');
  const privateDir = mkdtempSync('/tmp/cc-preview-');
  const env = fixture();
  let db, h;
  try {
    compile(source, env);
    db = await database();
    h = await harness(privateDir, db.socket, env, source);
    await boundaries(h, db, env);
    t.diagnostic(
      'Configuration, transport, cold starts, warm role checks, query limits and headers passed.',
    );
    const cookie = await accessChecks(h, db, env);
    await pressure(h, db, env, cookie);
    t.diagnostic('Entry, revocation, isolation and pool recovery passed.');
    await commerce(h, cookie);
    const bytes = await oversized(h, db, env, cookie);
    t.diagnostic(`One durable purchase and ${bytes} streamed export bytes verified.`);
    await browserChecks(h, db, env);
    const { data } = await h.call('workspace', { cookie });
    assert.equal(data.receipts.length, 5, 'shipping, two pickups and two offline tickets');
    assert.equal(data.items[0].available, 4, 'closed shifts release all unused stock');
  } finally {
    try {
      await h?.close();
    } finally {
      await db?.stop();
      rmSync(privateDir, { recursive: true, force: true });
      rmSync(work, { recursive: true, force: true });
    }
  }
});
