import { fileURLToPath } from 'node:url';

const hosted = process.env.VERCEL === '1';
if (hosted && (process.env.VERCEL_ENV !== 'preview' || process.env.VERCEL_TARGET_ENV !== 'preview'))
  throw Error('Only a protected Preview build is supported.');

export default {
  poweredByHeader: false,
  devIndicators: false,
  experimental: { cpus: 2 },
  env: { NEXT_PUBLIC_CARD_MODE: hosted ? 'preview' : 'local' },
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
