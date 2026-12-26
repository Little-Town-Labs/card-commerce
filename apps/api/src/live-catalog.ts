import { createHash, timingSafeEqual } from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import express from 'express';
import { sql } from 'drizzle-orm';
import { z } from 'zod';
import {
  liveItem,
  legacyItem,
  id,
  liveKey,
  retailKind,
  type LiveItem,
  type LiveKey,
  type MarketPage,
} from '@card/contracts';
import { audit, fail, one, rows, type Context, type Db } from './db.js';
import type { PreviewConfig } from './preview-config.js';

const legacy = z.strictObject({
  version: z.literal(1),
  category: z.literal(68),
  stamp: z.iso.datetime({ offset: true }),
  items: z.array(legacyItem).min(1).max(20000),
});
const batch = z.discriminatedUnion('version', [
  legacy,
  legacy.extend({
    version: z.literal(2),
    items: z.array(liveItem).min(1).max(20000),
  }),
]);
export const artworkQuery = z.strictObject({
  ids: z
    .string()
    .transform((s) => s.split(','))
    .pipe(z.array(id).min(1).max(12)),
});
export async function artwork({ tx }: Context, ids: string[]) {
  return rows<{ sku: string; p: number; imageUrl: string }>(
    tx,
    sql`
   SELECT l.sku_id AS sku,i.p,i."imageUrl" FROM card_links l
   JOIN card_reference.items i USING(g,p,finish)
   WHERE (l.language IS NULL OR i.kind='printing') AND l.sku_id IN (${sql.join(
     ids.map((v) => sql`${v}::uuid`),
     sql`,`,
   )}) AND i."imageUrl" IS NOT NULL`,
  );
}
const hash = (s: string) => createHash('sha256').update(s).digest();

async function publish(db: Db, body: unknown, hosted: boolean) {
  const parsed = batch.safeParse(body);
  if (!parsed.success) return null;
  const { stamp, items, version } = parsed.data;
  const age = Date.now() - Date.parse(stamp);
  if (age < -300000 || age >= 172800000 || (hosted && items.length < 7000)) return null;
  const keys = new Set(items.map((x) => JSON.stringify([x.g, x.p, x.finish])));
  if (keys.size !== items.length) return null;
  const json = JSON.stringify(items);
  const digest = hash(json).toString('hex');
  return db.transaction(async (tx) => {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(937331802)`);
    const [old] = await rows<{ stamp: string; digest: string; total: number; version: number }>(
      tx,
      sql`SELECT * FROM card_reference.publication`,
    );
    // Enrich the existing build once, without allowing an in-place price change.
    const upgrade =
      old?.version === 1 &&
      parsed.data.version === 2 &&
      Date.parse(stamp) === Date.parse(old.stamp) &&
      hash(JSON.stringify(parsed.data.items.map(({ imageUrl: _url, ...row }) => row))).toString(
        'hex',
      ) === old.digest;
    if (
      old &&
      (version < old.version ||
        Date.parse(stamp) < new Date(old.stamp).getTime() ||
        items.length < old.total * 0.9 ||
        (Date.parse(stamp) === new Date(old.stamp).getTime() && digest !== old.digest && !upgrade))
    )
      return null;
    if (!old || upgrade || Date.parse(stamp) > new Date(old.stamp).getTime()) {
      await tx.execute(sql`DELETE FROM card_reference.items`);
      await tx.execute(sql`INSERT INTO card_reference.items
       SELECT * FROM jsonb_to_recordset(${json}::jsonb) AS r(g int,p int,finish text,name text,code text,number text,kind text,cents int,bps int,"imageUrl" text)`);
      // Publish the last accepted observation of each UTC day atomically with the mirror.
      const day = new Date(stamp).toISOString().slice(0, 10);
      await tx.execute(sql`DELETE FROM card_reference.daily_prices
        WHERE day <= ${day}::date - 90 OR day = ${day}::date`);
      await tx.execute(sql`INSERT INTO card_reference.daily_prices
        SELECT ${day}::date,g,p,finish,cents FROM card_reference.items WHERE kind='printing' AND cents>0`);
      await tx.execute(sql`INSERT INTO card_reference.publication(stamp,digest,total,version)
       VALUES(${stamp},${digest},${items.length},${version}) ON CONFLICT(singleton) DO UPDATE SET stamp=excluded.stamp,digest=excluded.digest,total=excluded.total,version=excluded.version`);
    }
    return { stamp, total: items.length, digest };
  });
}

// Terminate this single machine request here. Never pass its authority to a controller.
export function syncRoute(db: Db, config?: PreviewConfig) {
  const parse = express.json({ limit: '3mb', inflate: false });
  return (req: Request, res: Response, next: NextFunction) => {
    if (req.path !== '/api/card-data/sync') return next();
    res.setHeader('Cache-Control', 'no-store');
    const secret = process.env.CARD_CATALOG_SYNC;
    const allowed = config
      ? config.login && req.headers.host === config.host
      : process.env.CARD_LOCAL === 'synthetic';
    if (
      !allowed ||
      req.method !== 'POST' ||
      req.headers.origin ||
      req.headers.cookie ||
      !req.is('application/json') ||
      !secret ||
      !/^[a-f0-9]{64}$/.test(secret) ||
      !timingSafeEqual(hash(req.headers.authorization ?? ''), hash('Bearer ' + secret))
    )
      return res.status(403).json({ message: 'Sync denied.' });
    parse(req, res, async (error) => {
      if (error) return res.status(400).json({ message: 'Invalid publication.' });
      try {
        const result = await publish(db, req.body, !!config);
        return result ? res.json(result) : res.status(409).json({ message: 'Publication rejected.' });
      } catch {
        return res.status(503).json({ message: 'Publication unavailable.' });
      }
    });
  };
}

export const searchInput = z.strictObject({
  q: z.string().trim().max(100).default(''),
  offset: z.coerce.number().int().nonnegative().max(20000).default(0),
});
export async function market(
  { tx }: Context,
  query: z.infer<typeof searchInput>,
  key?: LiveKey,
): Promise<MarketPage> {
  const [head] = await rows<{ stamp: string; total: number }>(
    tx,
    sql`SELECT stamp,total FROM card_reference.publication`,
  );
  if (!head) return { stamp: null, total: 0, items: [], more: false, stale: true };
  const stale =
    Date.now() - new Date(head.stamp).getTime() >= 172800000 ||
    new Date(head.stamp).getTime() > Date.now();
  const filter = key
    ? sql`g=${key.g} AND p=${key.p} AND finish=${key.finish}`
    : sql.join(
        query.q
          .toLowerCase()
          .split(/\s+/)
          .map((word) => sql`strpos(lower(concat_ws(' ',name,code,number,finish,p,kind)),${word})>0`),
        sql` AND `,
      );
  const results = await rows<LiveItem>(
    tx,
    sql`SELECT * FROM card_reference.items WHERE ${filter} ORDER BY name,g,p,finish LIMIT 26 OFFSET ${query.offset}`,
  );
  for (const item of results) if (stale || !item.cents) item.cents = item.bps = null;
  return {
    stamp: new Date(head.stamp).toISOString(),
    total: head.total,
    items: results.slice(0, 25),
    more: results.length > 25,
    stale,
  };
}

export async function linked(ctx: Context, sku: string) {
  const skuRow = await one<{ kind: string }>(ctx.tx, sql`SELECT kind FROM catalog WHERE id=${sku}`);
  const [key] = await rows<LiveKey>(ctx.tx, sql`SELECT g,p,finish FROM card_links WHERE sku_id=${sku}`);
  if (!key) return { key: null };
  const page = await market(ctx, { q: '', offset: 0 }, key);
  return {
    key,
    ...page,
    items: page.items.filter((i) => i.kind === (skuRow.kind === 'single' ? 'printing' : 'sealed')),
  };
}
export const linkChange = z.discriminatedUnion('action', [
  z.strictObject({ action: z.literal('attach'), key: liveKey }),
  z.strictObject({ action: z.literal('detach'), key: liveKey }),
]);
export async function changeLink(
  ctx: Context,
  sku: string,
  { action, key }: z.infer<typeof linkChange>,
) {
  const { g, p, finish } = key;
  const item = await one<{ kind: string }>(ctx.tx, sql`SELECT kind FROM catalog WHERE id=${sku}`);
  if (item.kind === 'single') fail(409, 'Single identity cannot be changed or removed.');
  if (action === 'attach') {
    await ctx.tx.execute(sql`SELECT pg_advisory_xact_lock_shared(937331802)`);
    const ref = await one<LiveItem>(
      ctx.tx,
      sql`SELECT * FROM card_reference.items WHERE g=${g} AND p=${p} AND finish=${finish}`,
    );
    if (retailKind(ref) !== item.kind) fail(409, 'Choose the matching sealed configuration.');
    const [existing] = await rows<LiveKey>(
      ctx.tx,
      sql`SELECT g,p,finish FROM card_links WHERE sku_id=${sku}`,
    );
    if (existing) {
      if (existing.g === g && existing.p === p && existing.finish === finish) return { id: sku };
      fail(409, 'Remove the existing reference first.');
    }
    await ctx.tx.execute(
      sql`INSERT INTO card_links(sku_id,g,p,finish) VALUES(${sku},${g},${p},${finish})`,
    );
  } else {
    await one(
      ctx.tx,
      sql`DELETE FROM card_links WHERE sku_id=${sku} AND g=${g} AND p=${p} AND finish=${finish} RETURNING sku_id`,
    );
  }
  await audit(
    ctx,
    action === 'attach' ? 'Linked Card Data' : 'Removed Card Data link',
    sku + ' ' + g + '/' + p + '/' + finish,
  );
  return { id: sku };
}
