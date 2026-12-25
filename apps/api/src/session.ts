import type { Request } from 'express';
import { sql } from 'drizzle-orm';
import type { Named } from '@card/contracts';
import { one, type Context } from './db.js';
export function cookie(req: Request) {
  return access(req.app.locals.preview, req.headers.cookie, req.header('x-card-context'));
}
export function access(preview: boolean, header?: string, expected?: string) {
  const pattern = preview
    ? /(?:^|;\s*)__Host-card_preview=([a-f0-9]{64})(?=;|$)/
    : /(?:^|;\s*)card_demo=([a-f0-9]{64})(?=;|$)/;
  const raw = header?.match(pattern)?.[1] ?? '';
  return { raw, expected };
}
export async function location(ctx: Context, locationId: string) {
  return one<Named>(
    ctx.tx,
    sql`SELECT id,name FROM locations WHERE id=${locationId}`,
    'Location not found.',
  );
}
