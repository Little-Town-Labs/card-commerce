import { NextResponse, type NextRequest } from 'next/server';

// Standard Protection exempts production domains. Serve this private test
// application only at the unique, authenticated deployment hostname.
export function proxy(request: NextRequest) {
  if (
    process.env.VERCEL_ENV === 'production' &&
    (!process.env.VERCEL_URL ||
      request.headers.get('host') !== process.env.VERCEL_URL ||
      process.env.VERCEL_URL === process.env.VERCEL_PROJECT_PRODUCTION_URL)
  ) {
    return new NextResponse(null, { status: 404, headers: { 'Cache-Control': 'private, no-store' } });
  }
  return NextResponse.next();
}
