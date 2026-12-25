import { fileURLToPath } from 'node:url';

const hosted = process.env.VERCEL === '1' && process.env.VERCEL_ENV !== 'development';
if (
  hosted &&
  (process.env.VERCEL_ENV !== process.env.VERCEL_TARGET_ENV ||
    !['preview', 'production'].includes(process.env.VERCEL_ENV) ||
    process.env.CARD_PREVIEW_PROTECTION !== 'vercel-authentication')
)
  throw Error('Only a protected test deployment is supported.');

export default {
  agentRules: false,
  poweredByHeader: false,
  devIndicators: false,
  experimental: { cpus: 2, agentUpgrade: false },
  env: {
    NEXT_PUBLIC_CARD_LOGIN: hosted && process.env.VERCEL_ENV === 'production' ? 'email' : 'demo',
    NEXT_PUBLIC_CARD_MODE: hosted ? 'preview' : 'local',
  },
  // Workspace symlinks resolve outside node_modules. Externalize this Node
  // entry explicitly so webpack never rewrites Nest's optional transports.
  webpack(config, { isServer }) {
    if (isServer) config.externals.unshift({ '@card/api': 'commonjs @card/api' });
    return config;
  },
  outputFileTracingRoot: fileURLToPath(new URL('../../', import.meta.url)),
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Referrer-Policy', value: 'no-referrer' },
          { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
        ],
      },
    ];
  },
};
