import { sql } from 'drizzle-orm';
import {
  flows,
  channels,
  type Flow,
  type InventoryValue,
  type FinancialReport,
  type Summary,
  type CheckoutSummary,
  type ReceiptLine,
  type Line,
  type OrderEvent,
  type PaymentEvent,
  type Channel,
  type Period,
  type UnjournaledDay,
} from '@card/contracts';
import type { Snapshot } from './order-data.js';
import { catalogData } from './catalog.js';
import { priceBook } from './pricing.js';
import { fail, one, rows, type Context } from './db.js';

// A single tenant-local clock anchors a request, including one that spans midnight.
export async function calendar(ctx: Context) {
  return one<{ timezone: string; today: string }>(
    ctx.tx,
    sql`SELECT timezone,
  (current_setting('card.decision_time')::timestamptz AT TIME ZONE timezone)::date::text AS today FROM retailers`,
  );
}
export async function period(ctx: Context, input: { from?: string; to?: string }): Promise<Period> {
  const { timezone, today } = await calendar(ctx);
  const from = input.from ?? today,
    to = input.to ?? today;
  if (from > to) fail(400, 'Select an end date on or after the start date.');
  return { from, to, timezone, today };
}

type Posting = {
  day: string;
  channel: Channel;
  kind: OrderEvent['kind'] | null;
  items: Line[] | null;
  restock: boolean | null;
  lines: ReceiptLine[] | null;
  snapshots: Snapshot[] | null;
  checkout: CheckoutSummary | null;
  payment: PaymentEvent['kind'];
  amount: string;
};

// One payment posting per operation, including an orderless counter decline.
// Settlement and fulfillment have different cardinality. Never join to parcel rows.
function postings(ctx: Context, locationId: string, range: Period) {
  const { from, to, timezone } = range;
  return rows<Posting>(
    ctx.tx,
    sql`SELECT (a.created_at AT TIME ZONE ${timezone})::date::text AS day,
  coalesce(s.checkout->>'channel','counter') AS channel,e.kind,e.restock,e.items,s.lines,s.checkout,r.snapshots,
  p.kind AS payment,p.amount_cents::text AS amount
 FROM payment_events p JOIN operations a ON a.retailer_id=p.retailer_id AND a.id=p.operation_id
 LEFT JOIN order_events e ON e.retailer_id=p.retailer_id AND e.operation_id=p.operation_id
 LEFT JOIN sales s ON s.retailer_id=p.retailer_id AND s.id=p.order_id
 LEFT JOIN order_records r ON r.retailer_id=p.retailer_id AND r.id=p.order_id
 WHERE p.location_id=${locationId}
 AND a.created_at>=(${from}::date::timestamp AT TIME ZONE ${timezone})
 AND a.created_at<((${to}::date+1)::timestamp AT TIME ZONE ${timezone})
 ORDER BY day,channel,p.id`,
  );
}
// Before migration 006, counter receipts had stock effects but no tender,
// tax or cost journal. Never turn the face amount into a payment or treat a
// missing journal as evidence of zero activity.
function olderReceipts(ctx: Context, locationId: string, { timezone, from, to }: Period) {
  return rows<UnjournaledDay>(
    ctx.tx,
    sql`SELECT (a.created_at AT TIME ZONE ${timezone})::date::text AS day,
    count(*)::int AS receipts,sum(s.total_cents)::text AS "faceCents"
   FROM sales s JOIN operations a ON a.retailer_id=s.retailer_id AND a.id=s.id
   WHERE s.location_id=${locationId} AND s.checkout IS NULL
   AND a.created_at>=(${from}::date::timestamp AT TIME ZONE ${timezone})
   AND a.created_at<((${to}::date+1)::timestamp AT TIME ZONE ${timezone})
   GROUP BY 1 ORDER BY 1`,
  );
}
function empty() {
  return {
    orders: 0,
    reversals: 0,
    pendingCount: 0,
    declines: 0,
    cost: 0n,
    incomplete: false,
    gross: 0n,
    discount: 0n,
    reversed: 0n,
    merchandise: 0n,
    shipping: 0n,
    tax: 0n,
    sales: 0n,
    captured: 0n,
    refunded: 0n,
    collected: 0n,
    pending: 0n,
    declined: 0n,
  };
}
type Amounts = ReturnType<typeof empty>;
function summarize(a: Amounts): Summary {
  return {
    orders: a.orders,
    reversals: a.reversals,
    pendingCount: a.pendingCount,
    declines: a.declines,
    ...(Object.fromEntries(flows.map((k) => [k, String(a[k])])) as Record<Flow, string>),
    cost: a.incomplete ? null : String(a.cost),
    margin: a.incomplete ? null : String(a.merchandise - a.cost),
  };
}
function add(to: Amounts, part: Amounts) {
  for (const key of flows) to[key] += part[key];
  to.cost += part.cost;
  to.incomplete ||= part.incomplete;
  to.orders += part.orders;
  to.reversals += part.reversals;
  to.pendingCount += part.pendingCount;
  to.declines += part.declines;
}
function activity(row: Posting) {
  const a = empty(),
    amount = BigInt(row.amount);
  switch (row.payment) {
    case 'capture':
      a.captured = amount;
      break;
    case 'refund':
      a.refunded = amount;
      break;
    case 'decline':
      a.declined = amount;
      a.declines++;
      break;
    case 'pending':
      a.pending = amount;
      a.pendingCount++;
      break;
  }
  a.collected = a.captured - a.refunded;
  if (!row.kind) return a;
  const placed = row.kind === 'placed';
  if (placed) a.orders++;
  else a.reversals++;
  if (!row.checkout || !row.items || !row.lines)
    fail(409, 'Missing order details. Check the sale history.');
  for (const item of row.items) {
    const line = row.lines.find((l) => l.skuId === item.skuId);
    if (!line) fail(409, 'Missing sale line. Check the sale history.');
    const units = BigInt(item.quantity),
      paid = units * BigInt(line.priceCents);
    if (placed) {
      a.gross += paid + units * BigInt(line.discountCents);
      a.discount += units * BigInt(line.discountCents);
    } else a.reversed += paid;
    if (placed || row.restock) {
      const cost = row.snapshots?.find((l) => l.skuId === item.skuId)?.costCents;
      if (cost == null) a.incomplete = true;
      else a.cost += (placed ? units : -units) * BigInt(cost);
    }
    a.tax += (placed ? units : -units) * BigInt(line.taxCents);
  }
  a.merchandise = a.gross - a.discount - a.reversed;
  // Only the final eligible cancellation refunds a shipping fee.
  a.shipping = placed ? BigInt(row.checkout.shippingCents) : -a.refunded - a.merchandise - a.tax;
  a.sales = a.merchandise + a.tax + a.shipping;
  return a;
}
export async function financialReport(
  ctx: Context,
  locationId: string,
  range: Period,
): Promise<FinancialReport> {
  const all = empty();
  const byChannel = new Map(channels.map((channel) => [channel, empty()]));
  const daily = new Map<string, { day: string; channel: Channel; totals: Amounts }>();
  for (const row of await postings(ctx, locationId, range)) {
    const { day, channel } = row;
    const key = day + '/' + channel;
    const entry = daily.get(key) ?? { day, channel, totals: empty() };
    const change = activity(row);
    add(entry.totals, change);
    daily.set(key, entry);
    add(byChannel.get(channel)!, change);
    add(all, change);
  }
  const unjournaled = await olderReceipts(ctx, locationId, range);
  for (const row of unjournaled) {
    all.incomplete = true;
    byChannel.get('counter')!.incomplete = true;
    const posted = daily.get(row.day + '/counter');
    if (posted) posted.totals.incomplete = true;
  }
  return {
    ...range,
    unjournaled,
    totals: summarize(all),
    channels: Array.from(byChannel, ([channel, t]) => ({ channel, ...summarize(t) })),
    activity: Array.from(daily.values(), ({ day, channel, totals }) => ({
      day,
      channel,
      ...summarize(totals),
    })),
  };
}

export async function valuation(ctx: Context, locationId: string): Promise<InventoryValue> {
  const items = (await catalogData(ctx, locationId)).filter((x) => x.kind !== 'bundle');
  const book = await priceBook(ctx, items);
  let knownValue = 0n;
  const stock: InventoryValue = {
    items: [],
    onHand: 0,
    reserved: 0,
    available: 0,
    knownValue: '0',
    unpricedUnits: 0,
  };
  for (const { id: skuId, code, name, variant, onHand, reserved, available } of items) {
    const cost = book[skuId]!.costCents;
    const value = cost === null ? null : BigInt(onHand) * BigInt(cost);
    if (value === null) stock.unpricedUnits += onHand;
    else knownValue += value;
    stock.onHand += onHand;
    stock.reserved += reserved;
    stock.available += available;
    stock.items.push({
      skuId,
      code,
      name,
      variant,
      onHand,
      reserved,
      available,
      cost: cost === null ? null : String(cost),
      value: value === null ? null : String(value),
    });
  }
  stock.knownValue = String(knownValue);
  return stock;
}
