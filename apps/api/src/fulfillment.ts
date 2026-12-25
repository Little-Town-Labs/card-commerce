import { Body, Controller, Param, Post, Req } from '@nestjs/common';
import type { Request } from 'express';
import { fulfillmentInput, id, orderQuantities, paidState } from '@card/contracts';
import { Db, fail, requirePermission } from './db.js';
import { cookie } from './session.js';
import { once } from './stock.js';
import { readOrder, handover } from './order-data.js';
import { queueOrderUpdate } from './channel-orders.js';
import { reverse } from './orders.js';

@Controller()
export class Fulfillment {
  constructor(private readonly db: Db) {}
  @Post('orders/:id/fulfillment')
  apply(@Req() req: Request, @Param('id') value: string, @Body() body: unknown) {
    return this.db.asMember(cookie(req), 'fulfill', (ctx) => {
      const input = fulfillmentInput.parse(body),
        orderId = id.parse(value);
      if (input.action === 'cancel') requirePermission(ctx, 'refunds');
      return once(ctx, req, 'fulfillment', { orderId, input }, async (key) => {
        const order = await readOrder(ctx, orderId);
        const { delivery } = order.checkout;
        if (input.locationId !== order.locationId || delivery === 'counter')
          fail(404, 'Order not available at this location.');
        if (input.action === 'cancel')
          return reverse(ctx, key, order, 'canceled', {
            items: input.items,
            reason: input.reason,
            restock: true,
          });
        const payment = paidState(order);
        if (!payment.settled) fail(409, 'Confirm payment before handover.');
        if (
          (input.action === 'ship' && delivery !== 'shipping') ||
          (input.action === 'collect' && delivery !== 'pickup')
        )
          fail(409, 'Check the delivery method for this order.');
        if (
          input.action === 'ship' &&
          order.fulfillments.some(
            (e) =>
              e.kind === 'ship' &&
              e.carrier === input.carrier &&
              e.tracking?.toUpperCase() === input.tracking.toUpperCase(),
          )
        )
          fail(409, 'This tracking number is already recorded for this order. Use a different parcel.');
        const lines = orderQuantities(order);
        for (const item of input.items) {
          const line = lines.find((l) => l.skuId === item.skuId);
          if (!line || item.quantity > (input.action === 'prepare' ? line.unprepared : line.staged))
            fail(409, 'Check the remaining quantities. Prepare units before handover.');
        }
        await handover(
          ctx,
          key,
          orderId,
          input.action,
          input.items,
          input.action === 'ship' ? input.carrier : null,
          input.action === 'ship' ? input.tracking : null,
        );
        if (input.action === 'ship' && order.checkout.method === 'marketplace')
          await queueOrderUpdate(ctx, key, orderId, 'shipment', input.items, {
            carrier: input.carrier,
            tracking: input.tracking,
          });
        return { id: key, orderId };
      });
    });
  }
}
