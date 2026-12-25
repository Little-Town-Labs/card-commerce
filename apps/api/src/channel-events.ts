import { sql } from 'drizzle-orm';
import {
  channelLabel,
  orderQuantities,
  quote,
  type InboundEvent,
  type InboxEntry,
  type PurchaseEvent,
  type OrderChannelLine,
  type ChannelItem,
  type OrderLink,
} from '@card/contracts';
import { audit, digest, fail, one, rows, type Context } from './db.js';
import { location } from './session.js';
import { readOrder } from './order-data.js';
import { RestockCapacity, reverse } from './orders.js';
import { checkout, type OfferSnapshot } from './checkout.js';
import { byExternal, disputeNote, eventFields, linkFields, type Listing } from './channel-data.js';
import { dispute } from './channel-jobs.js';
import { queueOrderUpdate } from './channel-orders.js';

type Result = Pick<InboxEntry, 'state' | 'orderId' | 'note'> & { reviewable?: boolean };
const waiting = (note: string): Result => ({
  state: 'waiting',
  orderId: null,
  note,
});
const conflict = (note: string): Result => ({ state: 'conflict', orderId: null, note });
const duplicate = (orderId: string): Result => ({
  state: 'duplicate',
  orderId,
  note: 'Already processed. No changes made.',
});
const applied = (orderId: string, note: string): Result => ({ state: 'applied', orderId, note });

function original(event: PurchaseEvent) {
  const { marketplace, locationId, orderRef, items, node, taxBps, shippingCents } = event;
  return JSON.stringify({
    marketplace,
    locationId,
    orderRef,
    node,
    taxBps,
    shippingCents,
    items: items
      .map(({ externalSku, lineRef, quantity, revision, priceCents }) => ({
        externalSku,
        lineRef,
        quantity,
        revision,
        priceCents,
      }))
      .sort((a, b) => (a.lineRef < b.lineRef ? -1 : a.lineRef > b.lineRef ? 1 : 0)),
  });
}

async function cancel(ctx: Context, key: string, link: OrderLink) {
  const order = await readOrder(ctx, link.id);
  const lines = orderQuantities(order);
  if (lines.some((l) => l.handed))
    return conflict('Part of this order already shipped. Review a return instead.');
  const items = lines.filter((l) => l.remaining).map((l) => ({ skuId: l.skuId, quantity: l.remaining }));
  if (!items.length) return duplicate(order.id);
  try {
    await reverse(ctx, key, order, 'canceled', {
      items,
      restock: true,
      reason: 'Marketplace cancellation · ' + link.orderRef,
    });
  } catch (error) {
    if (!(error instanceof RestockCapacity)) throw error;
    return {
      ...waiting(
        'Insufficient stock capacity. Make space for the returned components, then retry the cancellation.',
      ),
      orderId: link.id,
    };
  }
  return applied(order.id, 'Remaining order canceled and refunded.');
}
type Allocation = { mapping: Listing; item: ChannelItem; snapshot: OfferSnapshot };
async function inspectPurchase(ctx: Context, event: PurchaseEvent) {
  const reserved: Allocation[] = [],
    changes: Listing[] = [];
  let issue: string | undefined;
  for (const item of event.items) {
    const m = await byExternal(ctx, event.marketplace, item.externalSku);
    if (!m || m.locationId !== event.locationId)
      issue ??= 'No listing at this location for ' + item.externalSku + '.';
    else if (event.node !== m.profile.shipNode)
      issue ??= 'Check the fulfillment node for ' + item.externalSku + '.';
    else if (!m.snapshot || item.revision !== m.verifiedRevision)
      issue ??= 'Check the verified revision for ' + item.externalSku + '.';
    else {
      // Protect every matching revision, even if this line cannot be posted.
      if (m.pendingJobId && m.confirmed > 0) changes.push(m);
      if (item.priceCents !== m.snapshot.priceCents)
        issue ??= 'Price differs from the verified offer for ' + item.externalSku + '.';
      else if (item.quantity > m.confirmed)
        issue ??= 'Order exceeds the verified quantity for ' + item.externalSku + '.';
      else reserved.push({ mapping: m, item, snapshot: m.snapshot });
    }
  }
  return { reserved, changes, issue };
}
async function purchase(ctx: Context, key: string, event: PurchaseEvent) {
  const { locationId, marketplace, orderRef, shippingCents, taxBps } = event;
  const { reserved, changes, issue } = await inspectPurchase(ctx, event);
  if (changes.length) {
    for (const mapping of changes) await dispute(ctx, key, mapping);
    return waiting(issue ? disputeNote + ' ' + issue : disputeNote);
  }
  if (issue) return { ...waiting(issue), reviewable: true };
  const lines: OrderChannelLine[] = [];
  const offers = new Map<string, OfferSnapshot>();
  for (const { mapping: m, item, snapshot } of reserved) {
    const taken = await rows(
      ctx.tx,
      sql`UPDATE channel_listings SET version=version+1,confirmed=confirmed-${item.quantity}
   WHERE id=${m.id} AND version=${m.version} AND target IS NULL AND confirmed>=${item.quantity} RETURNING id`,
    );
    if (!taken.length) fail(409, 'Check the current marketplace allocation.');
    const { lineRef, externalSku, quantity } = item;
    lines.push({ skuId: m.skuId, lineRef, externalSku, quantity });
    offers.set(m.skuId, snapshot);
  }
  const items = lines.map(({ skuId, quantity }) => ({ skuId, quantity }));
  const receipt = await checkout(ctx, key, {
    locationId,
    items,
    channel: marketplace,
    quote: quote(
      items.map((l) => ({ ...l, priceCents: offers.get(l.skuId)!.priceCents })),
      taxBps,
      shippingCents,
    ),
    frozen: { offers, taxBps },
    tender: { method: 'marketplace' },
    shippingCents,
    delivery: 'shipping',
    buyer: channelLabel[marketplace] + ' · ' + orderRef,
    destination: '100 Sample Way, Test City, IL 00000 · Simulation only',
  });
  if ('declined' in receipt) fail(409, 'The test order payment was not captured.');
  await ctx.tx
    .execute(sql`INSERT INTO channel_orders(id,location_id,marketplace,order_ref,lines,node,original)
 VALUES(${receipt.id},${locationId},${marketplace},${orderRef},${JSON.stringify(lines)}::jsonb,${event.node ?? null},${original(event)}::jsonb)`);
  await queueOrderUpdate(ctx, key, receipt.id, 'acknowledge', items);
  return applied(receipt.id, 'Order and marketplace payment recorded.');
}

async function processEvent(
  ctx: Context,
  key: string,
  event: InboundEvent,
  retryId?: string,
): Promise<Result> {
  const order = (
    await rows<OrderLink & { matches: boolean }>(
      ctx.tx,
      sql`SELECT ${linkFields},
 original=${event.kind === 'purchase' ? original(event) : null}::jsonb AS matches
 FROM channel_orders WHERE marketplace=${event.marketplace} AND order_ref=${event.orderRef}`,
    )
  )[0];
  if (order && order.locationId !== event.locationId)
    return conflict('This order belongs to a different location.');
  if (event.kind === 'cancel')
    return order ? cancel(ctx, key, order) : waiting('Order has not arrived yet. Retry after import.');
  if (order)
    return order.matches
      ? duplicate(order.id)
      : conflict('Order number already used with different details.');
  // Posting and claiming an external order are different moments. A waiting
  // purchase is immutable even if a new event arrives before its first retry.
  const claim = (
    await rows<{ id: string; state: string; event: PurchaseEvent }>(
      ctx.tx,
      sql`SELECT id,state,event FROM channel_inbox
   WHERE marketplace=${event.marketplace} AND event->>'orderRef'=${event.orderRef}
   AND event->>'kind'='purchase' AND state IN ('waiting','applied','excluded')`,
    )
  )[0];
  if (claim && claim.id !== retryId) {
    if (claim.state === 'excluded')
      return conflict('Excluded order number. Review the original test event.');
    if (original(claim.event) !== original(event))
      return conflict('Order number already held by a different purchase.');
    return {
      state: 'duplicate',
      orderId: null,
      note: 'Purchase already waiting. Retry the original event.',
    };
  }
  return purchase(ctx, key, event);
}

export async function receive(ctx: Context, key: string, event: InboundEvent) {
  await location(ctx, event.locationId);
  const input = JSON.stringify(event);
  const hash = digest(input);
  const prior = await rows<InboxEntry & { fingerprint: string }>(
    ctx.tx,
    sql`SELECT ${eventFields},fingerprint FROM channel_inbox
 WHERE marketplace=${event.marketplace} AND event_id=${event.eventId}`,
  );
  const replay = prior.find((e) => e.fingerprint === hash);
  if (replay)
    return one<InboxEntry>(ctx.tx, sql`SELECT ${eventFields} FROM channel_inbox WHERE id=${replay.id}`);
  const result = prior.length
    ? conflict('Event ID already used for a different message.')
    : await processEvent(ctx, key, event);
  return one<InboxEntry>(
    ctx.tx,
    sql`INSERT INTO channel_inbox(id,marketplace,location_id,event_id,fingerprint,event,state,note,order_id)
 VALUES(${key},${event.marketplace},${event.locationId},${event.eventId},${hash},${input}::jsonb,${result.state},${result.note},${result.orderId}) RETURNING ${eventFields}`,
  );
}

export async function retryEvent(
  ctx: Context,
  key: string,
  id: string,
  locationId: string,
  confirmNoSale?: string,
) {
  const saved = await one<InboxEntry>(
    ctx.tx,
    sql`SELECT ${eventFields} FROM channel_inbox WHERE id=${id} AND location_id=${locationId}`,
  );
  if (saved.state !== 'waiting') fail(409, 'Only waiting events can be retried.');
  let result: Result;
  if (confirmNoSale !== undefined) {
    if (!saved.reviewable || saved.event.kind !== 'purchase' || confirmNoSale !== saved.event.orderRef)
      fail(409, 'Check the original reference and retry the purchase first.');
    const { changes, issue } = await inspectPurchase(ctx, saved.event);
    if (!issue || changes.length)
      fail(409, 'The offer changed. Retry the purchase and check pending updates.');
    result = {
      state: 'excluded',
      orderId: null,
      note: 'Test operator confirmed no sale. Original reference retained. ' + issue,
    };
    await audit(
      ctx,
      'Excluded unresolved test purchase',
      saved.event.marketplace + ' · ' + saved.event.orderRef,
    );
  } else result = await processEvent(ctx, key, saved.event, id);
  return one<InboxEntry>(
    ctx.tx,
    sql`UPDATE channel_inbox SET state=${result.state},reviewable=${result.reviewable ?? false},note=${result.note},order_id=${result.orderId}
  WHERE id=${id} AND state='waiting' RETURNING ${eventFields}`,
  );
}
