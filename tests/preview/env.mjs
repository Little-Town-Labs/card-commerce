// These deliberately fictional settings are used only in isolated local tests.
import { randomUUID } from 'node:crypto';

export function fixture() {
  const password = randomUUID();
  return {
    VERCEL: '1',
    VERCEL_ENV: 'preview',
    VERCEL_TARGET_ENV: 'preview',
    VERCEL_URL: 'card-qualification-fictional.vercel.app',
    VERCEL_PROJECT_ID: 'prj_localtest0000000000000000000000',
    CARD_PREVIEW_ID: randomUUID(),
    CARD_PREVIEW_PROTECTION: 'vercel-authentication',
    CARD_PREVIEW_DATABASE_URL: `postgresql://card_app:${password}@ep-fictional-000000-pooler.us-east-2.aws.neon.tech/card_preview?sslmode=verify-full`,
  };
}
