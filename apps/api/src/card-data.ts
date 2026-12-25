import { cardPage, type CardPage } from '@card/contracts';
import { sample } from './card-sample.js';

async function readFixture(origin: string, token: string) {
  const base = new URL(origin);
  const local =
    process.env.CARD_LOCAL === 'synthetic' &&
    !process.env.VERCEL &&
    /^http:\/\/127\.0\.0\.1:\d+$/.test(origin);
  if (
    base.origin !== origin ||
    (!local && base.protocol !== 'https:') ||
    !/^[\x21-\x7e]{24,256}$/.test(token)
  )
    throw Error('Configuration unavailable');
  const response = await fetch(origin + '/v1/products?game=one-piece&set=OP18&limit=100', {
    headers: { authorization: 'Bearer ' + token, accept: 'application/json' },
    signal: AbortSignal.timeout(3000),
    redirect: 'error',
    cache: 'no-store',
  });
  if (
    !response.ok ||
    response.headers.get('content-type')?.split(';')[0] !== 'application/json' ||
    !response.body
  )
    throw Error('Reference unavailable');
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let bytes = 0;
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    bytes += value.byteLength;
    if (bytes > 256 * 1024) {
      await reader.cancel();
      throw Error('Oversized catalog');
    }
    chunks.push(value);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

export async function references(): Promise<CardPage> {
  const { CARD_DATA_ORIGIN: origin, CARD_DATA_TOKEN: token } = process.env;
  const embedded = origin === undefined && token === undefined;
  const page = cardPage.parse(embedded ? sample : await readFixture(origin ?? '', token ?? ''));
  // Sample values are explicitly dated training observations, never current quotes.
  const age = Date.now() - Date.parse(page.asOf);
  for (const row of page.products) {
    if (age >= 48 * 3600_000 || age < 0) row.stale = true;
    if (row.stale || row.marketCents === null) row.marketCents = row.change7dBps = null;
  }
  return page;
}
