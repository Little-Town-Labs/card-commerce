export const runtime = 'nodejs';

export async function POST(request: Request) {
  // Preserve the original packaged single-function regression harness.
  if (process.env.CARD_REHEARSAL === 'standalone' && process.env.VERCEL_ENV === 'preview') {
    const { handleExport } = require('@card/api') as { handleExport(r: Request): Promise<Response> };
    return handleExport(request);
  }
  const unavailable = () =>
    Response.json(
      { message: 'Export unavailable.' },
      {
        status: 503,
        headers: { 'Cache-Control': 'private, no-store' },
      },
    );
  const base = process.env.CARD_API_URL;
  if (!base) return unavailable();
  const headers = new Headers();
  for (const name of ['origin', 'content-type', 'x-card-action', 'x-card-context']) {
    const value = request.headers.get(name);
    if (value !== null) headers.set(name, value);
  }
  const cookies = request.headers
    .get('cookie')
    ?.split(';')
    .map((c) => c.trim())
    .filter((c) => c.startsWith('__Host-card_preview=') || c.startsWith('card_demo='));
  if (cookies?.length) headers.set('cookie', cookies.join('; '));
  headers.set('x-card-export-host', request.headers.get('host') ?? '');
  try {
    const reader = request.body?.getReader();
    const chunks: Uint8Array[] = [];
    let size = 0;
    while (reader) {
      const part = await reader.read();
      if (part.done) break;
      size += part.value.byteLength;
      if (size > 65536) {
        await reader.cancel();
        return Response.json({ message: 'Request too large.' }, { status: 413 });
      }
      chunks.push(part.value);
    }
    const options: RequestInit = {
      method: 'POST',
      headers,
      body: Buffer.concat(chunks),
      redirect: 'error',
      cache: 'no-store',
      signal: request.signal,
    };
    const result = await fetch(new URL('internal/reports/export', base), options);
    return new Response(result.body, {
      status: result.status,
      headers: {
        'Cache-Control': 'private, no-store',
        'Content-Type': 'application/json; charset=utf-8',
      },
    });
  } catch {
    return unavailable();
  }
}
