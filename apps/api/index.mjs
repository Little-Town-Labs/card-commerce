import '@nestjs/core';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { serve } from './dist/hosted.js';
import { streamExport } from './dist/preview-export.js';

// Only the web function can route to this path. The API still verifies
// the original host, origin, request type, owner session and retailer.
let local;
async function respond(req, res) {
  if (process.env.CARD_LOCAL === 'synthetic' && process.env.VERCEL_ENV === 'development') {
    if (req.url === '/internal/reports/export') {
      req.url = '/api/reports/export';
      req.headers.host = process.env.CARD_DEV_AUTHORITY;
    }
    if (!/^(127\.0\.0\.1|localhost):\d+$/.test(req.headers.host ?? '')) return res.writeHead(403).end();
    const { createApi } = await import('./dist/application.js');
    const app = await (local ??= createApi());
    return app.getHttpAdapter().getInstance()(req, res);
  }
  if (req.url !== '/internal/reports/export') return serve(req, res);
  if (req.method !== 'POST') return res.writeHead(405).end();
  const headers = new Headers();
  for (const name of ['origin', 'cookie', 'content-type', 'x-card-action', 'x-card-context']) {
    if (typeof req.headers[name] === 'string') headers.set(name, req.headers[name]);
  }
  headers.set('host', String(req.headers['x-card-export-host'] ?? ''));
  const result = await streamExport(
    new Request('https://internal/reports/export', {
      method: 'POST',
      headers,
      body: Readable.toWeb(req),
      duplex: 'half',
    }),
  );
  res.writeHead(result.status, Object.fromEntries(result.headers));
  await pipeline(Readable.fromWeb(result.body), res);
}

export default function handler(req, res) {
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  return respond(req, res).catch(() => {
    if (res.headersSent) res.destroy();
    else res.writeHead(503).end();
  });
}
