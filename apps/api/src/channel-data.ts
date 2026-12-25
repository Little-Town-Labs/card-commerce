import { sql, type SQL } from 'drizzle-orm';
import type {
  ChannelJob,
  ChannelSummary,
  InboxEntry,
  ListingView,
  Marketplace,
  OrderLink,
  ListingDraft,
} from '@card/contracts';
import { rows, type Context } from './db.js';
import type { OfferSnapshot } from './checkout.js';
import { priceBook } from './pricing.js';
import { inventory } from './stock.js';

export type Listing = Omit<ListingView, 'currentPriceCents' | 'priceCents'> & {
  snapshot: OfferSnapshot | null;
};
export type Job = Omit<ChannelJob, 'history'> & { proposal: OfferSnapshot | null };
const listingFields = sql`m.id,m.location_id AS "locationId",m.marketplace,m.sku_id AS "skuId",
 m.external_sku AS "externalSku",m.version,m.verified_revision AS "verifiedRevision",m.confirmed,m.target,
 greatest(m.confirmed,coalesce(m.target,0)) AS held,m.profile,m.snapshot,j.id AS "pendingJobId"`;
const jobFields = sql`j.id,j.location_id AS "locationId",j.marketplace,j.version,j.revision,j.kind,
 j.reference,j.order_id AS "orderId",j.listing_id AS "listingId",j.message,j.target,j.observed,
 j.state,j.batch,j.created_at AS "createdAt"`;
export const eventFields = sql`id,event,state,note,reviewable,order_id AS "orderId",created_at AS "createdAt"`;
export const linkFields = sql`id,location_id AS "locationId",marketplace,order_ref AS "orderRef",lines,node`;
export async function orderLink(ctx: Context, id: string) {
  return (
    await rows<OrderLink>(ctx.tx, sql`SELECT ${linkFields} FROM channel_orders WHERE id=${id}`)
  )[0];
}
export async function listings(ctx: Context, where: SQL) {
  return rows<Listing>(
    ctx.tx,
    sql`SELECT ${listingFields} FROM channel_listings m LEFT JOIN channel_jobs j
 ON j.retailer_id=m.retailer_id AND j.listing_id=m.id AND j.state NOT IN ('confirmed','discarded')
 WHERE ${where} ORDER BY m.marketplace,m.external_sku`,
  );
}
export async function jobById(ctx: Context, locationId: string, id: string) {
  return (
    await rows<Job>(
      ctx.tx,
      sql`SELECT ${jobFields},j.proposal FROM channel_jobs j WHERE
 j.location_id=${locationId} AND j.id=${id}`,
    )
  )[0];
}
export async function summary(ctx: Context, locationId: string): Promise<ChannelSummary> {
  const stock = await inventory(ctx, locationId);
  const prices: ChannelSummary['prices'] = {};
  for (const {
    skuId,
    selling: { ebay, amazon, walmart },
  } of Object.values(await priceBook(ctx, [...stock.values()]))) {
    prices[skuId] = { ebay, amazon, walmart };
  }
  const mappings = await listings(ctx, sql`m.location_id=${locationId}`);
  const jobs = await rows<ChannelJob>(
    ctx.tx,
    sql`SELECT ${jobFields},
   jsonb_agg(jsonb_build_object('at',a.created_at,'actor',m.name,'state',a.state,'batch',a.batch,'note',a.note) ORDER BY a.version) AS history
   FROM channel_jobs j JOIN channel_attempts a ON a.job_id=j.id AND j.retailer_id=a.retailer_id
   JOIN members m ON m.id=a.member_id AND m.retailer_id=a.retailer_id
   WHERE j.location_id=${locationId} GROUP BY j.retailer_id,j.id ORDER BY max(a.created_at) DESC,j.id`,
  );
  const events = await rows<InboxEntry>(
    ctx.tx,
    sql`SELECT ${eventFields} FROM channel_inbox
   WHERE location_id=${locationId} ORDER BY created_at DESC,id`,
  );
  return {
    prices,
    jobs,
    events,
    listings: mappings.map(({ snapshot, ...m }) => ({
      ...m,
      priceCents: snapshot?.priceCents ?? null,
      currentPriceCents: prices[m.skuId]![m.marketplace],
    })),
  };
}

// The channel and revision identify exposure. Price and quantity discrepancies
// stop the sale but cannot clear that exposure automatically.
export async function awaitingSale(ctx: Context, m: Listing) {
  if (!m.confirmed || !m.snapshot) return false;
  const matched = await rows(
    ctx.tx,
    sql`SELECT 1 FROM channel_inbox AS i
 CROSS JOIN LATERAL jsonb_array_elements(i.event->'items') AS l
 WHERE i.marketplace=${m.marketplace} AND i.location_id=${m.locationId} AND i.state='waiting'
 AND i.event->>'kind'='purchase' AND l->>'externalSku'=${m.externalSku}
 AND (i.event->>'node') IS NOT DISTINCT FROM ${m.profile.shipNode ?? null}
 AND (l->>'revision')::int=${m.verifiedRevision} LIMIT 1`,
  );
  return matched.length > 0;
}
export const disputeNote =
  'Verify the previous allocation was retained, then retry this purchase before updating the listing.';
export async function matching(ctx: Context, input: ListingDraft) {
  return listings(
    ctx,
    sql`m.marketplace=${input.marketplace} AND
 (m.sku_id=${input.skuId} OR m.external_sku=${input.externalSku})`,
  );
}
export async function byExternal(ctx: Context, market: Marketplace, external: string) {
  return (await listings(ctx, sql`m.marketplace=${market} AND m.external_sku=${external}`))[0];
}
