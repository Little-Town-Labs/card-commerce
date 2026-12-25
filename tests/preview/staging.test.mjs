import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import {
  mkdtempSync,
  mkdirSync,
  rmSync,
  readFileSync,
  symlinkSync,
  writeFileSync,
  statSync,
} from 'node:fs';
import { join } from 'node:path';
import { stage } from '../../scripts/preview/stage.mjs';
import { fixture } from './env.mjs';
import { baseEnv } from './server.mjs';

function temporary(t) {
  const dir = mkdtempSync('/tmp/cc-preview-');
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}

test('fresh source copy excludes state, credentials, operator scripts, fixtures and build output', (t) => {
  const dir = temporary(t);
  const root = join(dir, 'source');
  const files = stage(root);
  assert.ok(files.includes('apps/web/pages/api/[...path].ts'));
  assert.ok(files.includes('apps/web/app/api/reports/export/route.ts'));
  assert.ok(files.includes('scripts/preview/build.mjs'));
  assert.equal(files.filter((name) => name.startsWith('scripts/')).length, 1);
  assert.ok(
    files.every(
      (name) =>
        !/(^|\/)(?:\.env|\.git|\.vercel\/|\.local|\.next|node_modules|dist\/|tests\/|db\/)/.test(name),
    ),
  );
  assert.throws(() => stage(root));
  assert.throws(() => stage(join(root, 'inside'), root));
  for (const file of [
    '.npmrc',
    '.env.local',
    'apps/web/.env.production',
    '.local/db/secret',
    '.vercel/project.json',
  ]) {
    const path = join(root, file);
    mkdirSync(join(path, '..'), { recursive: true });
    writeFileSync(path, 'excluded');
  }
  assert.deepEqual(stage(join(dir, 'checked'), root), files);
  symlinkSync(join(root, '.env.local'), join(root, 'apps/web/app/unexpected.ts'));
  assert.throws(() => stage(join(dir, 'denied'), root), /link/);
});

test('Git builds main only and routes the export through the web service binding', () => {
  const config = new URL('../../vercel.json', import.meta.url);
  const settings = JSON.parse(readFileSync(config, 'utf8'));
  assert.deepEqual(settings.git.deploymentEnabled, { '**': false, main: true });
  assert.deepEqual(
    settings.rewrites.map((r) => [r.source, r.destination.service]),
    [
      ['/api/reports/export', 'web'],
      ['/api/(.*)', 'api'],
      ['/(.*)', 'web'],
    ],
  );
  assert.deepEqual(settings.services.web.bindings, [
    { type: 'service', service: 'api', format: 'url', env: 'CARD_API_URL' },
  ]);
  assert.match(settings.services.web.buildCommand, /\brun preview:build$/);
});

test('preflight rejects production, unconfigured and mixed environments before compilation', () => {
  const env = fixture();
  const check = (changes) =>
    spawnSync(process.execPath, ['scripts/preview/build.mjs'], {
      env: { ...baseEnv, ...env, ...changes },
      encoding: 'utf8',
    });
  assert.equal(check({}).status, 0);
  for (const change of [
    { VERCEL_ENV: 'production' },
    { VERCEL_TARGET_ENV: 'production' },
    { CARD_PREVIEW_PROTECTION: undefined },
    { CARD_LOCAL: 'synthetic' },
    { CARD_PREVIEW_DATABASE_URL: '' },
  ]) {
    const result = check(change);
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /Invalid private preview configuration/);
    assert.ok(!result.stderr.includes(env.CARD_PREVIEW_DATABASE_URL));
  }
});

test('operator command issues private files without exposing or overwriting a code', (t) => {
  const dir = temporary(t);
  const env = fixture();
  const output = join(dir, 'new-code');
  const args = [
    'scripts/preview/operator.mjs',
    'owner',
    env.CARD_PREVIEW_ID,
    env.VERCEL_PROJECT_ID,
    env.VERCEL_URL,
    output,
  ];
  const sql = execFileSync(process.execPath, args, { encoding: 'utf8', env: baseEnv });
  const code = readFileSync(output, 'utf8').trim();
  assert.ok(code.startsWith('owner.' + env.CARD_PREVIEW_ID + '.'));
  assert.ok(!sql.includes(code.split('.').at(-1)));
  assert.equal(statSync(output).mode & 0o777, 0o600);
  assert.notEqual(spawnSync(process.execPath, args, { env: baseEnv }).status, 0);
  assert.ok(code === readFileSync(output, 'utf8').trim());
});
