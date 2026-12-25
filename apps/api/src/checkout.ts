import { sql } from 'drizzle-orm';
import {
  roundRate,
  totals,
  type Channel,
  type ConfirmedPrice,
  type Decline,
  type Delivery,
  type Line,
  type Quote,
  type Receipt,
  type SaleTender,
  type Sku,
} from '@card/contracts';
import { fail, one, rows, type Context } from './db.js';
import { location } from './session.js';
import { priceBook, checkPrices } from './pricing.js';
import { combine, expand, inventory, move, requireAvailable, sku } from './stock.js';
import { handover, recordTender, receiptColumns, taxRate, type Snapshot } from './order-data.js';

export type OfferSnapshot = Pick<Sku, 'id' | 'code' | 'name' | 'variant' | 'components'> & {
  priceCents: number;
  discountCents: number;
  costCents: number | null;
};
export async function freezePrices(ctx: Context, stock: Map<string, Sku>, channel: Channel) {
  const book = await priceBook(ctx, Array.from(stock.values()));
  const offers = new Map<string, OfferSnapshot>();
  for (const item of stock.values()) {
    const entry = book[item.id]!,
      priceCents = entry.selling[channel];
    const original = entry.rules[channel]?.overrideCents ?? item.priceCents;
    offers.set(item.id, {
      id: item.id,
      code: item.code,
      name: item.name,
      variant: item.variant,
      components: item.components,
      priceCents,
      discountCents: original - priceCents,
      costCents: entry.costCents,
    });
  }
  return { offers, taxBps: await taxRate(ctx) };
}

export type Checkout = {
  locationId: string;
  items: Line[];
  holdId?: string;
  confirmed?: ConfirmedPrice[];
  quote?: Quote;
  channel: Channel;
  tender: SaleTender;
  delivery: Delivery;
  shippingCents: number;
  buyer?: string;
  destination?: string;
  frozen?: Awaited<ReturnType<typeof freezePrices>>;
};

// Called only inside the tenant lock and retry boundary. A thrown refusal rolls
// back both the stock changes and any conditional hold transition.
export async function checkout(ctx: Context, key: string, sale: Checkout): Promise<Receipt | Decline> {
  const { locationId, holdId, tender, channel, delivery, shippingCents } = sale;
  const at = await location(ctx, locationId);
  const items = combine(sale.items);
  if (holdId) {
    const matched = await rows(
      ctx.tx,
      sql`UPDATE holds SET state='sold'
   WHERE id=${holdId} AND member_id=${ctx.member.id} AND location_id=${locationId}
   AND items=${JSON.stringify(items)}::jsonb AND id IN (SELECT id FROM live_holds) RETURNING id`,
    );
    if (!matched.length) fail(409, 'Hold expired, changed or unavailable.');
  }
  const stock = await inventory(ctx, locationId);
  const needs = expand(items, stock);
  for (const part of needs) requireAvailable(sku(stock, part.skuId), part.quantity);
  const { offers, taxBps } = sale.frozen ?? (await freezePrices(ctx, stock, channel));
  const snapshots: Snapshot[] = [];
  const lines = items.map((line) => {
    const offer = offers.get(line.skuId);
    if (!offer) fail(409, 'Offer is unavailable.');
    const { name, code, variant, priceCents, discountCents, costCents, components } = offer;
    snapshots.push({
      ...line,
      costCents,
      recipe: components.length ? components : [{ skuId: line.skuId, quantity: 1 }],
    });
    return {
      ...line,
      name,
      code,
      variant,
      priceCents,
      discountCents,
      taxCents: roundRate(priceCents, taxBps),
    };
  });
  const { subtotalCents, taxCents, totalCents } = totals(lines, taxBps, shippingCents);
  if (sale.confirmed) checkPrices(sale.confirmed, lines);
  if (sale.quote) {
    checkPrices(sale.quote.lines, lines);
    if (
      sale.quote.taxBps !== taxBps ||
      sale.quote.totalCents !== totalCents ||
      sale.quote.shippingCents !== shippingCents
    )
      fail(409, 'Checkout total changed. Review the updated quote.');
  } else if (tender.method !== 'test') fail(400, 'Confirm the current checkout amount.');
  if (tender.method === 'cash' && tender.cashCents < totalCents)
    fail(400, 'Cash received is below the total.');
  if (tender.method === 'card' && tender.simulation === 'decline') {
    if (holdId) await ctx.tx.execute(sql`UPDATE holds SET state='open' WHERE id=${holdId}`);
    await recordTender(ctx, key, locationId, null, 'decline', 'card', totalCents);
    return { declined: true, id: key };
  }
  const cashCents = tender.method === 'cash' ? tender.cashCents : null;
  const summary = {
    subtotalCents,
    shippingCents,
    taxCents,
    taxBps,
    method: tender.method,
    channel,
    delivery,
    cashCents,
    changeCents: cashCents === null ? 0 : cashCents - totalCents,
  };
  for (const part of needs)
    await move(
      ctx,
      key,
      locationId,
      sku(stock, part.skuId),
      -part.quantity,
      'sale',
      'Test sale ' + key.slice(0, 8).toUpperCase(),
    );
  const receipt = await one<Receipt>(
    ctx.tx,
    sql`INSERT INTO sales(id,location_id,member_id,hold_id,actor,location,lines,total_cents,checkout)
  VALUES(${key},${locationId},${ctx.member.id},${holdId ?? null},${ctx.member.name},${at.name},${JSON.stringify(lines)}::jsonb,${totalCents},${JSON.stringify(summary)}::jsonb)
  RETURNING ${receiptColumns}`,
  );
  await ctx.tx.execute(sql`INSERT INTO order_records(id,buyer,destination,snapshots)
  VALUES(${key},${sale.buyer ?? null},${sale.destination ?? null},${JSON.stringify(snapshots)}::jsonb)`);
  await ctx.tx.execute(sql`INSERT INTO order_events(operation_id,order_id,member_id,kind,items)
  VALUES(${key},${key},${ctx.member.id},'placed',${JSON.stringify(items)}::jsonb)`);
  const pending = tender.method === 'card' && tender.simulation === 'pending';
  await recordTender(
    ctx,
    key,
    locationId,
    key,
    pending ? 'pending' : 'capture',
    tender.method,
    totalCents,
  );
  if (delivery === 'counter') await handover(ctx, key, key, 'counter', items);
  return receipt;
}
