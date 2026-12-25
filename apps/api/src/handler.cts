import type { IncomingMessage, ServerResponse } from 'node:http';

// Keep the TypeScript-emitted Nest decorators in their native Node modules.
export async function handlePreview(req: IncomingMessage, res: ServerResponse) {
  const { serve } = await import('./hosted.js');
  return serve(req, res);
}

export async function handleExport(request: Request) {
  const { streamExport } = await import('./preview-export.js');
  return streamExport(request);
}
