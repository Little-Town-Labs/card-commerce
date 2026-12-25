import { handleAuthRequest, NEON_AUTH_SESSION_CHALLENGE_COOKIE_NAME } from '@neon/auth/server';
import { z } from 'zod';
import { fail } from './db.js';

export const email = z.string().trim().max(254).email().toLowerCase();
export type Login = { base: string; owner: string; address: string; host: string };
const origin = (login: Login) => 'https://' + login.host;
const challenge = NEON_AUTH_SESSION_CHALLENGE_COOKIE_NAME;

// The browser receives only a temporary challenge. Never forward a client
// session, Authorization header, redirect target or arbitrary provider path.
export async function sendLink(login: Login, address: string) {
  const result = await handleAuthRequest(
    login.base,
    new Request(origin(login), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: address, callbackURL: origin(login) + '/' }),
    }),
    'sign-in/magic-link',
  );
  if (!result.ok) fail(result.status === 429 ? 429 : 503, 'Could not send the sign-in link.');
  const cookie = result.headers.getSetCookie().find((line) => line.startsWith(challenge + '='));
  return cookie?.split(';')[0]?.slice(challenge.length + 1);
}

export async function verifyLink(login: Login, verifier: string, cookies: string) {
  const value = cookies
    .split(';')
    .map((c) => c.trim())
    .find((c) => c.startsWith('__Host-card_challenge='));
  const url = new URL(origin(login));
  url.searchParams.set('neon_auth_session_verifier', verifier);
  const result = await handleAuthRequest(
    login.base,
    new Request(url, {
      headers: value ? { cookie: challenge + '=' + value.slice('__Host-card_challenge='.length) } : {},
    }),
    'get-session',
  );
  const denied = 'Request a new sign-in link.';
  if (!result.ok) fail(401, denied);
  const parsed = z
    .object({
      session: z.object({ userId: z.string().min(1), expiresAt: z.coerce.date() }),
      user: z.object({ id: z.string().min(1), email, emailVerified: z.literal(true) }),
    })
    .safeParse(await result.json());
  if (!parsed.success) fail(401, denied);
  const { session, user } = parsed.data;
  if (session.userId !== user.id || session.expiresAt.getTime() <= Date.now()) fail(401, denied);
  const owner = user.id === login.owner;
  if (owner !== (user.email === login.address)) fail(403, denied);
  return { owner, address: user.email };
}
