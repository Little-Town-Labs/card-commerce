import { test } from 'node:test';
import assert from 'node:assert/strict';
import { previewConfig } from '../../apps/api/src/preview-config.ts';
import { fixture } from './env.mjs';

test('strict preview target, operator assertion, installation and database are all mandatory', () => {
  const env = fixture();
  const config = previewConfig(env);
  assert.equal(config.host, env.VERCEL_URL);
  assert.equal(config.project, env.VERCEL_PROJECT_ID);
  assert.equal(config.installation, env.CARD_PREVIEW_ID);
  assert.equal(config.pool.ssl.rejectUnauthorized, true);
  assert.equal(config.pool.max, 3);
  const pooled = previewConfig({
    ...env,
    CARD_PREVIEW_DATABASE_URL: env.CARD_PREVIEW_DATABASE_URL.replace('pooler.us', 'pooler.c-2.us'),
  });
  assert.ok(pooled.pool.host.includes('.c-2.'));
  assert.equal(config.pool.connectionString, undefined);
  assert.equal(config.pool.database, 'card_preview');
  assert.equal(config.pool.user, 'card_app');
  assert.ok(!config.pool.host.includes(':'));
  for (const key of Object.keys(env)) {
    assert.throws(() => previewConfig({ ...env, [key]: undefined }), /configuration/);
  }
  for (const overrides of [
    { VERCEL: '0' },
    { VERCEL_ENV: 'production' },
    { VERCEL_TARGET_ENV: 'staging' },
    { VERCEL_URL: 'http://a.vercel.app' },
    { VERCEL_URL: 'a.vercel.app.other' },
    { VERCEL_URL: 'a.b.vercel.app' },
    { VERCEL_URL: 'a.vercel.app:9000' },
    { VERCEL_PROJECT_ID: 'other' },
    { VERCEL_PROJECT_PRODUCTION_URL: env.VERCEL_URL },
    { CARD_PREVIEW_ID: 'abc' },
    { CARD_PREVIEW_PROTECTION: 'false' },
    { CARD_LOCAL: 'synthetic' },
    { CARD_SOCKET: '/tmp/anything' },
    { NODE_TLS_REJECT_UNAUTHORIZED: '0' },
  ])
    assert.throws(() => previewConfig({ ...env, ...overrides }), /configuration/);
});

test('reject direct or elevated URLs, ambiguous overrides and weaker transport without logging input', () => {
  const env = fixture();
  const valid = env.CARD_PREVIEW_DATABASE_URL;
  const invalid = [
    'not a URL',
    valid.replace('card_app', 'admin'),
    valid.replace('card_preview', 'postgres'),
    valid.replace('-pooler', ''),
    valid.replace('neon.tech', 'neon.tech.invalid'),
    valid.replace('neon.tech', 'neon.tech:5401'),
    valid.replace('postgresql:', 'http:'),
    valid.replace('verify-full', 'no-verify'),
    valid.split('?')[0],
    valid + '#secret',
    valid + '&host=localhost',
    valid + '&sslmode=disable',
    valid + '&sslcert=/tmp/path',
    valid.replace(/:[^:]+@/, ':@'),
    valid.replace('card_preview', 'other/../card_preview'),
    valid + '\\n',
    valid.replace('ep-fictional', 'ep-ficti\\tonal'),
  ];
  for (const url of invalid)
    assert.throws(() => previewConfig({ ...env, CARD_PREVIEW_DATABASE_URL: url }), {
      message: 'Invalid private preview configuration.',
    });
});

test('the Production target requires main, the exact login domain and Neon identity', () => {
  const env = fixture();
  const production = {
    ...env,
    VERCEL_ENV: 'production',
    VERCEL_TARGET_ENV: 'production',
    VERCEL_PROJECT_PRODUCTION_URL: 'card-commerce-preview.vercel.app',
    NEON_AUTH_BASE_URL: 'https://ep-example.neonauth.c-17.us-east-1.aws.neon.tech/neondb/auth',
    CARD_OWNER_ID: env.CARD_PREVIEW_ID,
    CARD_OWNER_EMAIL: 'owner@example.test',
    VERCEL_GIT_COMMIT_REF: 'main',
  };
  assert.equal(previewConfig(production).host, production.VERCEL_PROJECT_PRODUCTION_URL);
  for (const changes of [
    { VERCEL_GIT_COMMIT_REF: 'other' },
    { CARD_OWNER_ID: undefined },
    { CARD_OWNER_EMAIL: undefined },
    { NEON_AUTH_BASE_URL: 'https://other.example/neondb/auth' },
    { VERCEL_PROJECT_PRODUCTION_URL: 'other.vercel.app' },
    { VERCEL_PROJECT_PRODUCTION_URL: undefined },
    { VERCEL_URL: production.VERCEL_PROJECT_PRODUCTION_URL },
    { CARD_REHEARSAL: 'standalone' },
    { CARD_PREVIEW_PROTECTION: undefined },
    { CARD_LOCAL: 'synthetic' },
  ]) {
    assert.throws(() => previewConfig({ ...production, ...changes }), /configuration/);
  }
});
