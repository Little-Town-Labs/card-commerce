import type { IncomingMessage, ServerResponse } from 'node:http';
import { finished } from 'node:stream/promises';
import { createApi } from './application.js';
import { previewConfig, type PreviewConfig } from './preview-config.js';

type Handler = (req: IncomingMessage, res: ServerResponse) => void;
let warm: Promise<Handler> | undefined;
async function initialize(config: PreviewConfig) {
  const app = await createApi(config);
  return app.getHttpAdapter().getInstance() as Handler;
}

function refuse(res: ServerResponse, status: number) {
  if (res.destroyed || res.writableEnded) return;
  if (res.headersSent) return res.destroy();
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(
    JSON.stringify({
      message: status === 403 ? 'Use the private preview address.' : 'Private preview unavailable.',
    }),
  );
}

// Vercel assigns a single deployment, URL and environment to an instance.
// Share initialization across concurrent requests. Failed starts are retryable.
export async function serve(req: IncomingMessage, res: ServerResponse) {
  res.setHeader('Cache-Control', 'private, no-store');
  try {
    const config = previewConfig(process.env);
    if (req.headers.host !== config.host) return refuse(res, 403);
    const handler = await (warm ??= initialize(config).catch((error) => {
      warm = undefined;
      throw error;
    }));
    if (res.destroyed) return;
    // Next adds a path key to its query object and overrides Express helpers.
    // Express 5 must parse the original request URL and handle its own JSON.
    Reflect.deleteProperty(req, 'query');
    for (const name of ['status', 'send', 'json', 'redirect']) Reflect.deleteProperty(res, name);
    const complete = finished(res, { cleanup: true });
    handler(req, res);
    await complete;
  } catch {
    refuse(res, 503);
  }
}
