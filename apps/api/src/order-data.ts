import { sql, type SQL } from 'drizzle-orm';
import {
  can,
  type Line,
  type Order,
  type PaymentEvent,
  type Receipt,
  type FulfillmentEvent,
} from '@card/contracts';
import { one, rows, type Context } from './db.js';

export const receiptColumns = sql`id,location_id AS "locationId",actor,location,lines,checkout,to_jsonb(total_cents) AS "totalCents",created_at AS "createdAt"`;
export function saleData(ctx: Context, locationId: string) {
  if (!can(ctx.member.role, 'sell')) return [];
  return rows<Receipt>(
    ctx.tx,
    sql`SELECT ${receiptColumns} FROM sales WHERE location_id=${locationId} ORDER BY created_at DESC LIMIT 100`,
  );
}
export async function taxRate(ctx: Context) {
  const result = await one<{ rate: number }>(
    ctx.tx,
    sql`SELECT coalesce((SELECT tax_bps FROM checkout_settings),0) AS rate`,
  );
  return result.rate;
}

export async function recordTender(
  ctx: Context,
  op: string,
  locationId: string,
  orderId: string | null,
  kind: PaymentEvent['kind'],
  method: PaymentEvent['method'],
  cents: number,
) {
  await ctx.tx
    .execute(sql`INSERT INTO payment_events(operation_id,order_id,member_id,location_id,kind,method,amount_cents)
 VALUES(${op},${orderId},${ctx.member.id},${locationId},${kind},${method},${cents})`);
}
export async function handover(
  ctx: Context,
  op: string,
  orderId: string,
  kind: FulfillmentEvent['kind'],
  items: Line[],
  carrier: string | null = null,
  tracking: string | null = null,
) {
  await ctx.tx
    .execute(sql`INSERT INTO fulfillment_events(operation_id,order_id,member_id,kind,items,carrier,tracking)
 VALUES(${op},${orderId},${ctx.member.id},${kind},${JSON.stringify(items)}::jsonb,${carrier},${tracking})`);
}
export type Snapshot = Line & { recipe: Line[]; costCents: number | null };

const eventProperties = sql`'op',e.operation_id,'kind',e.kind,'at',e.created_at,'actor',m.name`;
const paymentProperties = sql`${eventProperties},'amountCents',e.amount_cents,'method',e.method`;
const actor = sql`JOIN members m ON m.retailer_id=e.retailer_id AND m.id=e.member_id`;
const forOrder = sql`${actor} WHERE e.retailer_id=s.retailer_id AND e.order_id=s.id`;
// Explicit projections keep the financial snapshot private, including its costs.
export function orderQuery(condition: SQL) {
  return sql`SELECT s.id,s.location_id AS "locationId",s.actor,s.location,s.lines,s.checkout,
  to_jsonb(s.total_cents) AS "totalCents",s.created_at AS "createdAt",o.buyer,o.destination,
  (SELECT shift_id FROM register_tickets rt WHERE rt.retailer_id=s.retailer_id AND rt.order_id=s.id) AS "shiftId",
  (SELECT jsonb_agg(jsonb_build_object(${eventProperties},'items',e.items,'restock',e.restock,'reason',e.reason) ORDER BY e.id)
   FROM order_events e ${forOrder}) AS events,
  (SELECT jsonb_agg(jsonb_build_object(${paymentProperties}) ORDER BY e.id) FROM payment_events e ${forOrder}) AS payments,
  COALESCE((SELECT jsonb_agg(jsonb_build_object(${eventProperties},'items',e.items,'carrier',e.carrier,'tracking',e.tracking) ORDER BY e.id)
   FROM fulfillment_events e ${forOrder}),'[]'::jsonb) AS fulfillments
 FROM sales s JOIN order_records o ON o.retailer_id=s.retailer_id AND o.id=s.id WHERE ${condition}
 ORDER BY s.created_at DESC,s.id`;
}
export function readOrder(ctx: Context, id: string) {
  return one<Order>(ctx.tx, orderQuery(sql`s.id=${id}`));
}
export async function readOrders(ctx: Context, locationId: string) {
  const canSell = can(ctx.member.role, 'sell');
  const include = canSell ? sql`true` : sql`s.checkout->>'delivery' IN ('pickup','shipping')`;
  const orders = await rows<Order>(ctx.tx, orderQuery(sql`s.location_id=${locationId} AND ${include}`));
  const declines = canSell
    ? await rows<PaymentEvent>(
        ctx.tx,
        sql`SELECT e.operation_id AS op,e.kind,e.created_at AS at,
   m.name AS actor,to_jsonb(e.amount_cents) AS "amountCents",e.method
 FROM payment_events e ${actor} WHERE e.location_id=${locationId} AND e.order_id IS NULL ORDER BY e.id DESC LIMIT 100`,
      )
    : [];
  return { orders, declines };
}
