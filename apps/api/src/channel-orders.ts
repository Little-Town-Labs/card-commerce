import { sql } from 'drizzle-orm';
import type { Line } from '@card/contracts';
import { one, rows, fail, type Context } from './db.js';
import { orderLink } from './channel-data.js';
import { enqueue } from './channel-jobs.js';
import { orderExample, type OrderUpdate } from './channel-adapters.js';

export async function queueOrderUpdate(
  ctx: Context,
  key: string,
  orderId: string,
  kind: OrderUpdate['kind'],
  items: Line[],
  details: Pick<OrderUpdate, 'carrier' | 'tracking' | 'refundCents'> = {},
) {
  const source = await orderLink(ctx, orderId);
  if (!source) fail(409, 'Check the original marketplace order.');
  if (kind === 'shipment') {
    const pending = await rows(
      ctx.tx,
      sql`SELECT 1 FROM channel_inbox WHERE marketplace=${source.marketplace}
   AND location_id=${source.locationId} AND state='waiting'
   AND event->>'kind'='cancel' AND event->>'orderRef'=${source.orderRef} LIMIT 1`,
    );
    if (pending.length) fail(409, 'Review the pending marketplace cancellation before shipping.');
  }
  const lines = items.map(({ skuId, quantity }) => {
    const original = source.lines.find((l) => l.skuId === skuId);
    if (!original || quantity > original.quantity) fail(409, 'Check the marketplace line reference.');
    return { ...original, quantity };
  });
  const { revision } = await one<{ revision: number }>(
    ctx.tx,
    sql`SELECT coalesce(max(revision),0)+1 AS revision
 FROM channel_jobs WHERE order_id=${orderId}`,
  );
  return enqueue(ctx, key, {
    marketplace: source.marketplace,
    locationId: source.locationId,
    reference: source.orderRef,
    orderId,
    kind,
    revision,
    message: orderExample({ ...source, lines, kind, ...details }),
  });
}
