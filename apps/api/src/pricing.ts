import { Body, Controller, Get, Post, Req } from '@nestjs/common';
import type { Request } from 'express';
import { sql } from 'drizzle-orm';
import {
  channels,
  priceChange,
  unitPrice,
  type ConfirmedPrice,
  type PriceBook,
  type PriceEntry,
  type Sku,
} from '@card/contracts';
import { Db, audit, fail, one, rows, type Context } from './db.js';
import { cookie } from './session.js';
import { catalogData } from './catalog.js';
import { once } from './stock.js';

export async function decisionTime(ctx: Context) {
  const { now } = await one<{ now: string }>(
    ctx.tx,
    sql`SELECT floor(extract(epoch from current_setting('card.decision_time')::timestamptz)*1000)::bigint AS now`,
  );
  return Number(now);
}

export async function priceBook(ctx: Context, items: Sku[]): Promise<PriceBook> {
  const now = await decisionTime(ctx);
  const stored = await rows<Omit<PriceEntry, 'selling'>>(
    ctx.tx,
    sql`SELECT sku_id AS "skuId", version,cost_cents AS "costCents",rules FROM sku_pricing`,
  );
  const byId = new Map(stored.map((r) => [r.skuId, r]));
  const book: PriceBook = {};
  for (const item of items) {
    const entry = byId.get(item.id) ?? { skuId: item.id, version: 0, costCents: null, rules: {} };
    const selling = Object.fromEntries(
      channels.map((channel) => [channel, unitPrice(item.priceCents, entry.rules[channel], now)]),
    ) as PriceEntry['selling'];
    let costCents = entry.costCents;
    if (item.kind === 'bundle') {
      costCents = 0;
      for (const part of item.components) {
        const cost = byId.get(part.skuId)?.costCents;
        if (cost == null) {
          costCents = null;
          break;
        }
        costCents += cost * part.quantity;
      }
    }
    book[item.id] = { ...entry, costCents, selling };
  }
  return book;
}

export function checkPrices(confirmed: ConfirmedPrice[], actual: ConfirmedPrice[]) {
  const prices = new Map(confirmed.map((c) => [c.skuId, c]));
  if (
    confirmed.length !== actual.length ||
    prices.size !== actual.length ||
    actual.some((l) => {
      const shown = prices.get(l.skuId);
      return !shown || shown.quantity !== l.quantity || shown.priceCents !== l.priceCents;
    })
  )
    fail(409, 'Prices or quantities changed. Review your basket and confirm again.');
}

@Controller()
export class Pricing {
  constructor(private readonly db: Db) {}
  @Get('pricing')
  read(@Req() req: Request) {
    return this.db.asMember(
      cookie(req),
      'pricing',
      async (ctx) => {
        const { id } = await one<{ id: string }>(
          ctx.tx,
          sql`SELECT id FROM locations ORDER BY id LIMIT 1`,
        );
        return priceBook(ctx, await catalogData(ctx, id));
      },
      false,
    );
  }
  @Post('pricing')
  update(@Req() req: Request, @Body() body: unknown) {
    return this.db.asMember(cookie(req), 'pricing', async (ctx) => {
      const input = priceChange.parse(body);
      return once(ctx, req, 'pricing', input, async () => {
        const { skuId, version, channel, costCents, rule } = input;
        const item = await one<{ code: string; kind: string; version: number; cost: number | null }>(
          ctx.tx,
          sql`SELECT c.code,c.kind,coalesce(p.version,0) AS version,p.cost_cents AS cost
        FROM catalog c LEFT JOIN sku_pricing p ON p.retailer_id=c.retailer_id AND p.sku_id=c.id WHERE c.id=${skuId}`,
        );
        if (item.kind === 'bundle' && costCents !== undefined)
          fail(400, 'Bundle costs come from their components.');
        if (version !== item.version)
          fail(409, 'Pricing changed. Reopen the editor to review the latest prices.');
        const cost = costCents === undefined ? item.cost : costCents;
        await ctx.tx.execute(sql`INSERT INTO sku_pricing(sku_id,version,cost_cents,rules)
       VALUES(${skuId},${version + 1},${cost},${JSON.stringify({ [channel]: rule })}::jsonb)
       ON CONFLICT(retailer_id,sku_id) DO UPDATE SET version=excluded.version,
       cost_cents=excluded.cost_cents, rules=sku_pricing.rules || excluded.rules`);
        await audit(ctx, 'Updated pricing', item.code + ' · ' + channel);
        return { skuId, version: version + 1 };
      });
    });
  }
}
