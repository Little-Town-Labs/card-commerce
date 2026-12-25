import { HttpException, Body, Controller, Get, Param, Post, Query, Req } from '@nestjs/common';
import { sql } from 'drizzle-orm';
import type { Request } from 'express';
import {
  checkoutSettings,
  id,
  orderQuantities,
  paidState,
  returnInput,
  saleInput,
  type Line,
  type Order,
} from '@card/contracts';
import { audit, Db, fail, one, type Context } from './db.js';
import { cookie, location } from './session.js';
import { maxStock, inventory, move, once, sku } from './stock.js';
import { queueOrderUpdate } from './channel-orders.js';
import { readOrder, readOrders, recordTender, type Snapshot } from './order-data.js';
import { checkout } from './checkout.js';

export class RestockCapacity extends HttpException {
  constructor() {
    super('This exceeds the maximum stock per SKU.', 400);
  }
}
type Reversal = { items: Line[]; reason: string; restock: boolean };
export async function reverse(
  ctx: Context,
  key: string,
  o: Order,
  kind: 'returned' | 'canceled',
  input: Reversal,
) {
  const payment = paidState(o);
  if (!payment.settled) fail(409, 'Resolve the pending payment before issuing a refund.');
  const capture = o.payments.find((e) => e.kind === 'capture');
  if (!capture) fail(409, 'No captured payment.');
  const lines = orderQuantities(o);
  const { snapshots } = await one<{ snapshots: Snapshot[] }>(
    ctx.tx,
    sql`SELECT snapshots FROM order_records WHERE id=${o.id}`,
  );
  let refundCents = 0;
  const additions = new Map<string, number>();
  for (const item of input.items) {
    const line = lines.find((l) => l.skuId === item.skuId);
    const original = snapshots.find((l) => l.skuId === item.skuId);
    if (!line || !original || item.quantity > (kind === 'returned' ? line.returnable : line.remaining))
      fail(409, 'The selected quantities are no longer eligible.');
    refundCents += item.quantity * (line.priceCents + line.taxCents);
    if (input.restock)
      for (const part of original.recipe) {
        additions.set(part.skuId, (additions.get(part.skuId) ?? 0) + part.quantity * item.quantity);
      }
  }
  const canceledInFull =
    kind === 'canceled' &&
    lines.every(
      (l) =>
        l.handed === 0 && l.remaining === (input.items.find((i) => i.skuId === l.skuId)?.quantity ?? 0),
    );
  if (canceledInFull) refundCents += o.checkout.shippingCents;
  if (!Number.isSafeInteger(refundCents) || refundCents > payment.netCents)
    fail(409, 'Refund exceeds the remaining payment.');
  if (additions.size) {
    const stock = await inventory(ctx, o.locationId);
    // The inbox can defer a known capacity refusal. Check every component
    // first so that this refusal can never leave a partial restock.
    for (const [skuId, count] of additions)
      if (sku(stock, skuId).onHand + count > maxStock) throw new RestockCapacity();
    for (const [skuId, count] of additions)
      await move(
        ctx,
        key,
        o.locationId,
        sku(stock, skuId),
        count,
        kind === 'canceled' ? 'cancel' : 'return',
        input.reason,
      );
  }
  await ctx.tx
    .execute(sql`INSERT INTO order_events(order_id,operation_id,member_id,kind,items,restock,reason)
 VALUES(${o.id},${key},${ctx.member.id},${kind},${JSON.stringify(input.items)}::jsonb,${input.restock},${input.reason})`);
  await recordTender(ctx, key, o.locationId, o.id, 'refund', capture.method, refundCents);
  if (capture.method === 'marketplace')
    await queueOrderUpdate(
      ctx,
      key,
      o.id,
      kind === 'returned' ? 'return' : 'cancellation',
      input.items,
      { refundCents },
    );
  return { id: key, orderId: o.id, refundCents };
}

@Controller()
export class Orders {
  constructor(private readonly db: Db) {}
  @Post('checkout-settings')
  updateTax(@Req() req: Request, @Body() body: unknown) {
    return this.db.asMember(cookie(req), 'settings', async (ctx) => {
      const input = checkoutSettings.parse(body);
      return once(ctx, req, 'checkout-settings', input, async () => {
        await ctx.tx.execute(
          sql`INSERT INTO checkout_settings(tax_bps) VALUES(${input.taxBps}) ON CONFLICT(retailer_id) DO UPDATE SET tax_bps=excluded.tax_bps`,
        );
        await audit(ctx, 'Changed test tax', input.taxBps / 100 + '%');
        return input;
      });
    });
  }
  @Post('sales')
  sell(@Req() req: Request, @Body() body: unknown) {
    return this.db.asMember(cookie(req), 'sell', (ctx) => {
      req.res?.setHeader('x-sale-workspace', ctx.retailerId + ':' + ctx.member.id);
      const input = saleInput.parse(body);
      return once(ctx, req, 'sale', input, (key) =>
        checkout(ctx, key, {
          ...input,
          tender: input.tender ?? { method: 'test' },
          channel: 'counter',
          shippingCents: 0,
          delivery: 'counter',
        }),
      );
    });
  }
  @Get('orders')
  list(@Req() req: Request, @Query('locationId') value: string) {
    return this.db.asMember(
      cookie(req),
      'orders',
      async (ctx) => {
        const at = await location(ctx, id.parse(value));
        return readOrders(ctx, at.id);
      },
      false,
    );
  }
  @Post('orders/:id/returns')
  refund(@Req() req: Request, @Param('id') value: string, @Body() body: unknown) {
    return this.db.asMember(cookie(req), 'refunds', (ctx) => {
      const orderId = id.parse(value);
      const input = returnInput.parse(body);
      return once(ctx, req, 'return', { orderId, input }, async (key) =>
        reverse(ctx, key, await readOrder(ctx, orderId), 'returned', input),
      );
    });
  }
}
