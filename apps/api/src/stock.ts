import { Body, Controller, Get, Param, Post, Req } from '@nestjs/common';
import { sql } from 'drizzle-orm';
import type { Request } from 'express';
import {
  can,
  basketInput,
  basketLimits,
  demand,
  id,
  stockInput,
  type Line,
  type Hold,
  type Movement,
  type Sku,
  type Difference,
} from '@card/contracts';
import { Db, fail, one, rows, type Context } from './db.js';
import { cookie, location } from './session.js';
import { catalogData } from './catalog.js';

export async function stockData({ tx, member }: Context, locationId: string) {
  const holds = await rows<Hold>(
    tx,
    sql`SELECT id,items,location_id AS "locationId",expires_at AS "expiresAt"
  FROM live_holds WHERE location_id=${locationId} AND member_id=${member.id} ORDER BY expires_at`,
  );
  const history = await rows<Movement>(
    tx,
    sql`SELECT j.id,j.code,j.name,j.delta,j.reason,j.action,j.sku_id AS "skuId",j.member_id AS "memberId",
  j.operation_id AS "operationId",j.created_at AS "createdAt",m.name AS actor FROM movements j
  JOIN members m ON m.retailer_id=j.retailer_id AND m.id=j.member_id WHERE j.location_id=${locationId}
 AND (${can(member.role, 'catalog')} OR NOT EXISTS (SELECT 1 FROM card_links l WHERE l.sku_id=j.sku_id AND l.language IS NOT NULL)) ORDER BY j.id DESC LIMIT 100`,
  );
  return { holds, history };
}

// The tenant write lock has already been acquired. The reply and all effects share one commit.
export async function once(
  ctx: Context,
  req: Request,
  action: string,
  input: unknown,
  apply: (key: string) => Promise<object>,
) {
  const key = id.parse(req.header('idempotency-key'));
  const payload = JSON.stringify({ action, input });
  const prev = (
    await rows<{ match: boolean; result: object }>(
      ctx.tx,
      sql`SELECT
    member_id=${ctx.member.id} AND request=${payload}::jsonb AS match,result FROM operations WHERE id=${key}`,
    )
  )[0];
  if (prev) {
    if (!prev.match) fail(409, 'This action key was used for a different request.');
    return prev.result;
  }
  const result = await apply(key);
  await ctx.tx.execute(sql`INSERT INTO operations(id,member_id,request,result)
 VALUES(${key},${ctx.member.id},${payload}::jsonb,${JSON.stringify(result)}::jsonb)`);
  return result;
}

export function sku(items: Map<string, Sku>, key: string) {
  const item = items.get(key);
  if (!item) fail(404, 'Product not found.');
  return item;
}
export async function inventory(ctx: Context, locationId: string, purpose: 'sale' | 'stock' = 'sale') {
  await location(ctx, locationId);
  const items = await catalogData(ctx, locationId);
  return new Map(items.filter((i) => purpose === 'stock' || i.kind !== 'single').map((i) => [i.id, i]));
}

export function requireAvailable(item: Sku, quantity: number) {
  if (item.kind === 'bundle') fail(400, 'Only physical items can move.');
  if (quantity > item.available)
    fail(409, 'Insufficient available stock for ' + item.code + '. Check active holds.');
}

export const maxStock = 1000000;
export async function move(
  ctx: Context,
  operationId: string,
  locationId: string,
  item: Sku,
  delta: number,
  action: string,
  reason: string,
) {
  if (item.kind === 'bundle' || !Number.isSafeInteger(delta) || !delta)
    fail(400, 'Choose a physical item and a nonzero movement.');
  if (delta < 0) requireAvailable(item, -delta);
  if (item.onHand + delta > maxStock) fail(400, 'This exceeds the maximum stock per SKU.');
  const name = item.variant === 'Standard' ? item.name : item.name + ' · ' + item.variant;
  await ctx.tx
    .execute(sql`INSERT INTO movements(operation_id,member_id,location_id,sku_id,code,name,delta,action,reason)
   VALUES(${operationId},${ctx.member.id},${locationId},${item.id},${item.code},${name},${delta},${action},${reason})`);
}

export function combine(lines: Line[]): Line[] {
  const sums = new Map<string, number>();
  for (const { skuId, quantity } of lines) {
    const next = (sums.get(skuId) ?? 0) + quantity;
    if (!Number.isSafeInteger(next) || next <= 0 || next > basketLimits.perSku)
      fail(400, 'Invalid combined quantity.');
    sums.set(skuId, next);
  }
  return Array.from(sums, ([skuId, quantity]) => ({ skuId, quantity })).sort((a, b) =>
    a.skuId.localeCompare(b.skuId),
  );
}

export function expand(items: Line[], stock: Map<string, Sku>) {
  for (const line of items) sku(stock, line.skuId);
  return demand(items, stock);
}

@Controller()
export class Stock {
  constructor(private readonly db: Db) {}
  @Post('stock')
  change(@Req() req: Request, @Body() body: unknown) {
    return this.db.asMember(cookie(req), 'stock', async (ctx) => {
      const input = stockInput.parse(body);
      return once(ctx, req, 'stock', input, async (key) => {
        const { action, skuId, locationId, quantity } = input;
        const item = sku(await inventory(ctx, locationId, 'stock'), skuId);
        if (action === 'transfer') {
          if (input.destinationId === locationId) fail(400, 'Choose a different destination.');
          const from = await location(ctx, locationId);
          const to = await location(ctx, input.destinationId);
          const destination = sku(await inventory(ctx, to.id, 'stock'), skuId);
          await move(ctx, key, locationId, item, -quantity, action, 'To ' + to.name);
          await move(ctx, key, to.id, destination, quantity, action, 'From ' + from.name);
        } else {
          const delta = action === 'count' ? quantity - item.onHand : quantity;
          if (!delta) fail(409, 'Count matches stock. No adjustment needed.');
          await move(ctx, key, locationId, item, delta, action, input.reason || 'Received stock');
        }
        return { operationId: key };
      });
    });
  }
  @Post('holds')
  reserve(@Req() req: Request, @Body() body: unknown) {
    return this.db.asMember(cookie(req), 'sell', (ctx) => {
      const input = basketInput.parse(body);
      return once(ctx, req, 'reserve', input, async () => {
        const items = combine(input.items);
        const stock = await inventory(ctx, input.locationId);
        const needs = expand(items, stock);
        for (const line of needs) requireAvailable(sku(stock, line.skuId), line.quantity);
        const hold = await one<Hold>(
          ctx.tx,
          sql`INSERT INTO holds(location_id,member_id,items)
    VALUES(${input.locationId},${ctx.member.id},${JSON.stringify(items)}::jsonb)
    RETURNING id,items,location_id AS "locationId",expires_at AS "expiresAt"`,
        );
        for (const line of needs)
          await ctx.tx.execute(
            sql`INSERT INTO hold_lines(hold_id,sku_id,quantity) VALUES(${hold.id},${line.skuId},${line.quantity})`,
          );
        return hold;
      });
    });
  }
  @Post('holds/:id/release')
  release(@Req() req: Request, @Param('id') key: string) {
    return this.db.asMember(cookie(req), 'sell', (ctx) => {
      const holdId = id.parse(key);
      return once(ctx, req, 'release', { holdId }, async () => {
        const hold = (
          await rows(
            ctx.tx,
            sql`UPDATE holds SET state='released' WHERE id=${holdId} AND member_id=${ctx.member.id}
    AND id IN (SELECT id FROM live_holds) RETURNING id`,
          )
        )[0];
        if (!hold) fail(409, 'Hold already closed or unavailable.');
        return { id: holdId };
      });
    });
  }
  @Get('reconciliation')
  check(@Req() req: Request) {
    return this.db.asMember(
      cookie(req),
      null,
      async ({ tx, member }) => {
        const differences = await rows<Difference>(
          tx,
          sql`WITH totals AS (
     SELECT retailer_id,location_id,sku_id,sum(delta)::int AS ledger FROM movements GROUP BY retailer_id,location_id,sku_id)
    SELECT location_id AS "locationId",sku_id AS "skuId",on_hand AS balance,ledger
     FROM balances FULL OUTER JOIN totals USING(retailer_id,location_id,sku_id)
     WHERE on_hand IS DISTINCT FROM ledger
       AND (${can(member.role, 'catalog')} OR sku_id NOT IN
            (SELECT sku_id FROM card_links WHERE language IS NOT NULL))
     ORDER BY location_id,sku_id`,
        );
        return { differences };
      },
      false,
    );
  }
}
