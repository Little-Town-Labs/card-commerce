import { sql } from 'drizzle-orm';
import { exportInput, type RetailerExport } from '@card/contracts';
import { withCatalogPlan } from './catalog.js';
import { subscriptionInvoices } from './invoice-data.js';
import { audit, one, type Context, type Db } from './db.js';

// These are the portable business fields. Never serialize whole storage rows,
// guest verifiers, register proofs, invitation codes, sessions or operation payloads.
const sources = {
  subscription_invoices: subscriptionInvoices,
  subscription_events: sql`SELECT id,version,member_id,invoice_id,kind,created_at FROM subscription_events ORDER BY version`,
  retailer: sql`SELECT retailer_id,name,timezone,currency FROM retailers`,
  locations: sql`SELECT id,name FROM locations ORDER BY id`,
  staff: sql`SELECT id,name,role,status,service_actor FROM members ORDER BY id`,
  activity: sql`SELECT id::text,member_id,action,subject,created_at FROM activity ORDER BY activity.id`,
  card_references: sql`SELECT sku_id,68 AS category_id,g AS group_id,p AS product_id,finish,language,condition,card_number,linked_at FROM card_links ORDER BY sku_id`,
  catalog: sql`SELECT id,"productId" AS product_id,name,collection,kind,variant,code,barcode,art,"priceCents" AS price_cents,created_at FROM catalog ORDER BY id`,
  packaging: sql`SELECT parent_id,child_id,units FROM packaging ORDER BY parent_id`,
  components: sql`SELECT offer_id,sku_id,quantity FROM components ORDER BY offer_id,sku_id`,
  prices: sql`SELECT sku_id,version,cost_cents,rules FROM sku_pricing ORDER BY sku_id`,
  tax: sql`SELECT tax_bps FROM checkout_settings`,
  stock: sql`WITH held AS (SELECT location_id,sku_id,sum(quantity)::int AS units FROM stock_reservations GROUP BY location_id,sku_id)
 SELECT l.id AS location_id,c.id AS sku_id,coalesce(b.on_hand,0) AS on_hand,coalesce(h.units,0) AS reserved,
 coalesce(b.on_hand,0)-coalesce(h.units,0) AS available FROM locations l CROSS JOIN catalog c
 LEFT JOIN balances b ON b.location_id=l.id AND b.sku_id=c.id
 LEFT JOIN held h ON h.location_id=l.id AND h.sku_id=c.id WHERE c.kind<>'bundle' ORDER BY l.id,c.id`,
  movements: sql`SELECT id::text,operation_id,member_id,location_id,sku_id,code,name,action,delta,reason,created_at FROM movements ORDER BY movements.id`,
  operations: sql`SELECT id,member_id,created_at FROM operations ORDER BY created_at,id`,
  holds: sql`SELECT id,location_id,member_id,items,state,expires_at FROM holds ORDER BY id`,
  hold_lines: sql`SELECT hold_id,sku_id,quantity FROM hold_lines ORDER BY hold_id,sku_id`,
  sales: sql`SELECT id,location_id,member_id,hold_id,actor,location,lines,total_cents::text,created_at,checkout FROM sales ORDER BY created_at,id`,
  order_records: sql`SELECT id,buyer,destination,snapshots FROM order_records ORDER BY id`,
  order_events: sql`SELECT id::text,order_id,operation_id,member_id,kind,items,restock,reason,created_at FROM order_events ORDER BY order_events.id`,
  payment_events: sql`SELECT id::text,order_id,location_id,operation_id,member_id,kind,method,amount_cents::text,created_at FROM payment_events ORDER BY payment_events.id`,
  fulfillment_events: sql`SELECT id::text,order_id,member_id,operation_id,kind,items,carrier,tracking,created_at FROM fulfillment_events ORDER BY fulfillment_events.id`,
  register_shifts: sql`SELECT id,location_id,member_id,name,opened_at,closed_at,issued->>'openingCents' AS opening_cents,counted_cents::text,expected_cents::text FROM register_shifts ORDER BY id`,
  register_units: sql`SELECT shift_id,sku_id,issued AS allocated,remaining FROM register_units ORDER BY shift_id,sku_id`,
  register_tickets: sql`SELECT shift_id,sequence,order_id,local_at FROM register_tickets ORDER BY shift_id,sequence`,
  storefront: sql`SELECT slug,name,theme,headline,location_id,shipping_cents,enabled,version FROM shops`,
  shop_items: sql`SELECT sku_id FROM shop_items ORDER BY sku_id`,
  channel_listings: sql`SELECT id,location_id,marketplace,sku_id,external_sku,profile,version,verified_revision,confirmed,target,snapshot FROM channel_listings ORDER BY id`,
  channel_units: sql`SELECT listing_id,sku_id,units FROM channel_units ORDER BY listing_id,sku_id`,
  channel_orders: sql`SELECT id,location_id,marketplace,order_ref,lines,node FROM channel_orders ORDER BY id`,
  channel_inbox: sql`SELECT id,marketplace,location_id,event_id,event,state,reviewable,note,order_id,created_at FROM channel_inbox ORDER BY created_at,id`,
  channel_jobs: sql`SELECT id,location_id,marketplace,listing_id,order_id,kind,reference,operation_id,revision,version,message,proposal,target,observed,batch,state,created_at FROM channel_jobs ORDER BY created_at,id`,
  import_batches: sql`SELECT b.id,b.location_id,b.member_id,b.review_id,r.reviewed_at,b.applied_at,r.observations,r.decisions,r.items
    FROM import_batches b JOIN import_reviews r ON r.retailer_id=b.retailer_id AND b.review_id=r.id ORDER BY b.applied_at`,
  import_products: sql`SELECT batch_id,product_key,product_id FROM import_products ORDER BY product_key`,
  pilot_comparisons: sql`SELECT id,sequence::text,location_id,member_id,source,day,timezone,reference,observation,identities,recorded_at FROM pilot_comparisons ORDER BY pilot_comparisons.sequence`,
  pilot_checkpoints: sql`SELECT id,sequence::text,location_id,member_id,timezone,boundary,position,recorded_at FROM pilot_checkpoints ORDER BY pilot_checkpoints.sequence`,
  pilot_rehearsals: sql`SELECT id,sequence::text,location_id,member_id,checkpoint_id,boundary,position,operations,differences,recorded_at FROM pilot_rehearsals ORDER BY pilot_rehearsals.sequence`,
  import_links: sql`SELECT batch_id,source,source_id,sku_id,original_code FROM import_links ORDER BY source,source_id`,
  channel_attempts: sql`SELECT job_id,version,member_id,operation_id,state,batch,note,created_at FROM channel_attempts ORDER BY job_id,version`,
};

export async function snapshot(ctx: Context): Promise<RetailerExport> {
  await audit(ctx, 'Exported retailer records', 'card-commerce/v1');
  // One statement supplies one MVCC snapshot, including every location.
  const fields = Object.entries(sources).map(
    ([name, query]) =>
      sql`coalesce((SELECT jsonb_agg(to_jsonb(entry)) FROM (${query}) entry),'[]'::jsonb) AS ${sql.identifier(name)}`,
  );
  const datasets = await withCatalogPlan(ctx.tx, () =>
    one<Record<string, object[]>>(ctx.tx, sql`SELECT ${sql.join(fields, sql`, `)}`),
  );
  const counts = Object.fromEntries(Object.entries(datasets).map(([name, rows]) => [name, rows.length]));
  return {
    format: 'card-commerce/v1',
    generatedAt: new Date().toISOString(),
    retailerId: ctx.retailerId,
    currency: 'USD',
    counts,
    datasets,
  };
}

export function ownerExport(db: Db, session: { raw: string; expected?: string }, body: unknown) {
  return db.asMember(session, 'settings', async (ctx) => {
    exportInput.parse(body);
    return snapshot(ctx);
  });
}
