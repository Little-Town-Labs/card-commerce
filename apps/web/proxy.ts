import { NextResponse, type NextRequest } from 'next/server';

// Standard Protection exempts production domains. Only the approved stable host
// may open the login shell. The API checks membership separately.
export function proxy(request: NextRequest) {
  if (
    process.env.VERCEL_ENV === 'production' &&
    (process.env.VERCEL_PROJECT_PRODUCTION_URL !== 'card-commerce-preview.vercel.app' ||
      request.headers.get('host') !== process.env.VERCEL_PROJECT_PRODUCTION_URL ||
      process.env.VERCEL_URL === process.env.VERCEL_PROJECT_PRODUCTION_URL)
  ) {
    return new NextResponse(null, { status: 404, headers: { 'Cache-Control': 'private, no-store' } });
  }
  // Route visitors to sign-in. Nest validates the actual session on every data request.
  if (
    process.env.VERCEL_ENV === 'production' &&
    /^\/(shop|till)(\/|$)/.test(request.nextUrl.pathname) &&
    !request.cookies.has('__Host-card_preview')
  ) {
    return NextResponse.redirect(new URL('https://card-commerce-preview.vercel.app/'));
  }
  return NextResponse.next();
}
