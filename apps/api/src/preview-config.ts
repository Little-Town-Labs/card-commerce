import type { PoolConfig } from 'pg';

export const previewRevision = '026.1';
export const installationId = /^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/;
export const projectId = /^prj_[A-Za-z0-9]{12,64}$/;
export const deploymentHost = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.vercel\.app$/;

function invalid(): never {
  // Never propagate a parser error containing the connection string.
  throw Error('Invalid private preview configuration.');
}

export function previewConfig(env: NodeJS.ProcessEnv) {
  const production = env.VERCEL_ENV === 'production';
  const host = production ? env.VERCEL_PROJECT_PRODUCTION_URL : env.VERCEL_URL;
  const login = production
    ? {
        base: env.NEON_AUTH_BASE_URL ?? '',
        owner: env.CARD_OWNER_ID ?? '',
        address: env.CARD_OWNER_EMAIL ?? '',
        host: host ?? '',
      }
    : undefined;
  if (
    login &&
    (host !== 'card-commerce-preview.vercel.app' ||
      !/^https:\/\/[a-z0-9-]+\.neonauth\.(?:c-\d+\.)?[a-z0-9-]+\.aws\.neon\.tech\/neondb\/auth$/.test(
        login.base,
      ) ||
      !/^[a-f0-9-]{36}$/.test(login.owner) ||
      !/^[^@\s]+@[^@\s]+$/.test(login.address))
  )
    invalid();
  const project = env.VERCEL_PROJECT_ID;
  const installation = env.CARD_PREVIEW_ID;
  if (
    env.VERCEL !== '1' ||
    (env.VERCEL_ENV !== 'preview' && env.VERCEL_ENV !== 'production') ||
    env.VERCEL_TARGET_ENV !== env.VERCEL_ENV ||
    (env.VERCEL_ENV === 'production' &&
      (env.VERCEL_GIT_COMMIT_REF !== 'main' ||
        !env.VERCEL_PROJECT_PRODUCTION_URL ||
        env.CARD_REHEARSAL !== undefined)) ||
    env.CARD_PREVIEW_PROTECTION !== 'vercel-authentication' ||
    !host ||
    !deploymentHost.test(host) ||
    !env.VERCEL_URL ||
    !deploymentHost.test(env.VERCEL_URL) ||
    env.VERCEL_URL === env.VERCEL_PROJECT_PRODUCTION_URL ||
    !project ||
    !projectId.test(project) ||
    !installation ||
    !installationId.test(installation) ||
    env.CARD_LOCAL !== undefined ||
    env.CARD_SOCKET !== undefined ||
    env.NODE_TLS_REJECT_UNAUTHORIZED === '0'
  )
    invalid();

  // Accept one canonical pg URL. Do not pass a connectionString to pg since
  // URL options can override the server's explicit TLS configuration.
  const url = env.CARD_PREVIEW_DATABASE_URL;
  const parts = url?.match(
    /^postgres(?:ql)?:\/\/card_app:([a-zA-Z0-9_.~%+-]+)@(ep-[a-z0-9-]+-pooler\.(?:c-\d+\.)?[a-z0-9-]+\.(?:aws|azure)\.neon\.tech)(?::5432)?\/card_preview\?sslmode=verify-full$/,
  );
  if (!parts?.[1] || !parts[2]) invalid();
  let password: string;
  try {
    password = decodeURIComponent(parts[1]);
  } catch {
    invalid();
  }
  if (!/^[!-~]+$/.test(password)) invalid();
  const pool = {
    host: parts[2],
    port: 5432,
    user: 'card_app',
    database: 'card_preview',
    password,
    ssl: { rejectUnauthorized: true },
    enableChannelBinding: true,
    max: 3,
    idleTimeoutMillis: 5000,
    connectionTimeoutMillis: 5000,
    allowExitOnIdle: true,
  } satisfies PoolConfig;
  return { host, project, installation, pool, login };
}

export type PreviewConfig = ReturnType<typeof previewConfig>;

export function permits(host: string, method: string, read: (name: string) => string | undefined) {
  if (read('host') !== host) return false;
  const origin = read('origin');
  if (method === 'GET') return origin === undefined || origin === 'https://' + host;
  return (
    origin === 'https://' + host &&
    read('x-card-action') === '1' &&
    read('content-type')?.split(';')[0]?.trim().toLowerCase() === 'application/json'
  );
}
