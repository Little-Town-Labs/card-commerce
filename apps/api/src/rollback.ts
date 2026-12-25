import { isDeepStrictEqual } from 'node:util';
import { sql } from 'drizzle-orm';
import type { Boundary, Checkpoint, Effect, Rehearsal, ReplayOperation } from '@card/contracts';
import { one, rows, fail, audit, type Context } from './db.js';
import { calendar } from './report-data.js';
import { location } from './session.js';

type Position = Record<string, string>;
type Saved = Checkpoint & { position: Position };
type Cut = { position: Position; boundary: Boundary; drift: string[] };

// Derive the control totals independently of the replay. Stock comes from
// balances, original lines and order totals from receipts, and later events
// from their own histories. Never combine returned units with shipped ones.
async function controls(ctx: Context, locationId: string): Promise<Cut> {
  const boundary = await one<Boundary>(
    ctx.tx,
    sql`SELECT
 (SELECT coalesce(max(id),0)::text FROM movements WHERE location_id=${locationId}) movements,
 (SELECT coalesce(max(e.id),0)::text FROM order_events e JOIN sales s ON s.id=e.order_id AND s.retailer_id=e.retailer_id WHERE s.location_id=${locationId}) orders,
 (SELECT coalesce(max(id),0)::text FROM payment_events WHERE location_id=${locationId}) payments,
 (SELECT coalesce(max(e.id),0)::text FROM fulfillment_events e JOIN sales s ON s.id=e.order_id AND s.retailer_id=e.retailer_id WHERE s.location_id=${locationId}) fulfillments`,
  );
  const drift = await rows<{ id: string }>(
    ctx.tx,
    sql`WITH ledger AS (
 SELECT sku_id,sum(delta) AS quantity FROM movements WHERE location_id=${locationId} GROUP BY sku_id
 ),stock AS (SELECT sku_id,on_hand FROM balances WHERE location_id=${locationId})
 SELECT sku_id AS id FROM ledger FULL JOIN stock USING(sku_id) WHERE quantity IS DISTINCT FROM on_hand`,
  );
  const values = await rows<{ metric: string; total: string }>(
    ctx.tx,
    sql`
 WITH receipts AS (SELECT id,lines,total_cents FROM sales WHERE location_id=${locationId} AND checkout IS NOT NULL),
 metrics AS (
 SELECT 'stock/'||sku_id AS metric,on_hand::bigint AS units FROM balances WHERE location_id=${locationId}
 UNION ALL SELECT 'unjournaled/'||id,1::bigint FROM sales WHERE location_id=${locationId} AND checkout IS NULL
 UNION ALL SELECT 'receipt/'||id,total_cents FROM receipts
 UNION ALL SELECT 'placed/'||s.id||'/'||(l->>'skuId'),(l->>'quantity')::bigint FROM receipts s CROSS JOIN LATERAL jsonb_array_elements(s.lines) l
 UNION ALL SELECT e.kind||'/'||e.order_id||'/'||(l->>'skuId'),(l->>'quantity')::bigint FROM order_events e
 JOIN receipts s ON s.id=e.order_id CROSS JOIN LATERAL jsonb_array_elements(e.items) l WHERE e.kind<>'placed'
 UNION ALL SELECT e.kind||'/'||e.order_id||'/'||(l->>'skuId'),(l->>'quantity')::bigint FROM fulfillment_events e
 JOIN receipts s ON s.id=e.order_id CROSS JOIN LATERAL jsonb_array_elements(e.items) l
 UNION ALL SELECT kind||'/'||coalesce(order_id,operation_id)||'/'||method,amount_cents FROM payment_events WHERE location_id=${locationId}
 )
 SELECT metric,sum(units)::text AS total FROM metrics GROUP BY metric HAVING sum(units)<>0`,
  );
  return {
    boundary,
    position: Object.fromEntries(values.map((v) => [v.metric, v.total])),
    drift: drift.map((v) => 'ledger/' + v.id),
  };
}

function latest(ctx: Context, locationId: string) {
  return rows<Saved>(
    ctx.tx,
    sql`SELECT c.id,c.recorded_at AS at,c.timezone,c.boundary,c.position,m.name AS actor
 FROM pilot_checkpoints c JOIN members m ON m.retailer_id=c.retailer_id AND m.id=c.member_id
 WHERE c.location_id=${locationId} ORDER BY c.sequence DESC LIMIT 1`,
  ).then((r) => r[0]);
}
export async function checkpoint(ctx: Context, key: string, locationId: string) {
  await location(ctx, locationId);
  const { timezone } = await calendar(ctx);
  const { boundary, position, drift } = await controls(ctx, locationId);
  if (drift.length) fail(409, 'Check physical balances against the ledger before setting a checkpoint.');
  await ctx.tx
    .execute(sql`INSERT INTO pilot_checkpoints(id,location_id,member_id,timezone,boundary,position)
 VALUES(${key},${locationId},${ctx.member.id},${timezone},${JSON.stringify(boundary)}::jsonb,${JSON.stringify(position)}::jsonb)`);
  await audit(ctx, 'Created local rollback checkpoint', key);
  return { id: key, boundary };
}

// The lock is held across both reads. Per-stream sequence gaps can belong
// to other tenants and carry no business meaning for the selected location.
async function since(ctx: Context, locationId: string, b: Boundary) {
  const events = await rows<{ operationId: string; at: string; effect: Effect }>(
    ctx.tx,
    sql`
 WITH effects AS (
 SELECT operation_id,1 AS source,id AS priority,jsonb_build_object('kind','stock','sequence',id::text,'skuId',sku_id,'units',delta,'code',code) AS effect
 FROM movements WHERE location_id=${locationId} AND id>${b.movements}::bigint
 UNION ALL
 SELECT e.operation_id,2,e.id,jsonb_build_object('kind',e.kind,'sequence',e.id::text,'orderId',e.order_id,'skuId',l->>'skuId','units',(l->>'quantity')::int)
 FROM order_events e JOIN sales s ON s.id=e.order_id AND s.retailer_id=e.retailer_id CROSS JOIN LATERAL jsonb_array_elements(e.items) l
 WHERE s.location_id=${locationId} AND e.id>${b.orders}::bigint
 UNION ALL
 SELECT e.operation_id,3,e.id,jsonb_build_object('kind','receipt','sequence',e.id::text,'orderId',e.order_id,'amountCents',s.total_cents::text)
 FROM order_events e JOIN sales s ON s.id=e.order_id AND s.retailer_id=e.retailer_id
 WHERE s.location_id=${locationId} AND e.id>${b.orders}::bigint AND e.kind='placed'
 UNION ALL
 SELECT operation_id,4,id,jsonb_strip_nulls(jsonb_build_object('kind',kind,'sequence',id::text,'method',method,'orderId',order_id,'amountCents',amount_cents::text))
 FROM payment_events WHERE location_id=${locationId} AND id>${b.payments}::bigint
 UNION ALL
 SELECT e.operation_id,5,e.id,jsonb_build_object('kind',e.kind,'sequence',e.id::text,'orderId',e.order_id,
 'skuId',l->>'skuId','units',(l->>'quantity')::int,'carrier',e.carrier,'tracking',e.tracking)
 FROM fulfillment_events e JOIN sales s ON s.id=e.order_id AND s.retailer_id=e.retailer_id CROSS JOIN LATERAL jsonb_array_elements(e.items) l
 WHERE s.location_id=${locationId} AND e.id>${b.fulfillments}::bigint)
 SELECT e.operation_id AS "operationId",a.created_at AS at,e.effect
 FROM effects e JOIN operations a ON a.id=e.operation_id ORDER BY a.created_at,a.id,e.source,e.priority,e.effect->>'skuId'`,
  );
  const ops = new Map<string, ReplayOperation>();
  for (const { operationId, at, effect } of events) {
    const op = ops.get(operationId) ?? { operationId, at, effects: [] as Effect[] };
    op.effects.push(effect);
    ops.set(operationId, op);
  }
  return Array.from(ops.values());
}
function reconstruct(initial: Position, operations: ReplayOperation[]) {
  const state = { ...initial };
  for (const op of operations)
    for (const e of op.effects) {
      const metric =
        e.kind === 'stock'
          ? 'stock/' + e.skuId
          : e.kind === 'receipt'
            ? 'receipt/' + e.orderId
            : [e.kind, e.orderId ?? op.operationId, e.method ?? e.skuId].join('/');
      const total = BigInt(state[metric] ?? 0) + BigInt(e.units ?? e.amountCents!);
      if (total === 0n) delete state[metric];
      else state[metric] = String(total);
    }
  return state;
}
export async function rehearse(ctx: Context, key: string, locationId: string, checkpointId: string) {
  await location(ctx, locationId);
  const start = await latest(ctx, locationId);
  if (!start || start.id !== checkpointId) fail(409, 'Choose the latest checkpoint at this location.');
  if (start.timezone !== (await calendar(ctx)).timezone)
    fail(409, 'Time zone changed. Create a fresh checkpoint.');
  const { boundary, position, drift } = await controls(ctx, locationId);
  const operations = await since(ctx, locationId, start.boundary);
  const reconstructed = reconstruct(start.position, operations);
  const keys = new Set([...Object.keys(reconstructed), ...Object.keys(position)]);
  const differences = [...drift, ...Array.from(keys).filter((k) => reconstructed[k] !== position[k])];
  await ctx.tx
    .execute(sql`INSERT INTO pilot_rehearsals(id,location_id,member_id,checkpoint_id,boundary,position,operations,differences)
 VALUES(${key},${locationId},${ctx.member.id},${start.id},${JSON.stringify(boundary)}::jsonb,
 ${JSON.stringify(position)}::jsonb,${JSON.stringify(operations)}::jsonb,${JSON.stringify(differences)}::jsonb)`);
  await audit(ctx, 'Rehearsed local rollback', key);
  return { id: key, matched: !differences.length, operations: operations.length };
}
export async function rollbackStatus(ctx: Context, locationId: string, timezone: string) {
  const stored = await latest(ctx, locationId);
  const now = await controls(ctx, locationId);
  const warnings: string[] = [];
  if (now.drift.length) warnings.push('Reconcile physical balances with the signed movement ledger.');
  if (Object.keys(now.position).some((k) => k.startsWith('unjournaled/')))
    warnings.push(
      'Review older receipts without payment journals in the owner export. Their tenders and tax are unknown.',
    );
  if (!stored) return { checkpoint: null, rehearsal: null, warnings };
  const { id, at, actor, boundary } = stored;
  const checkpoint = { id, at, actor, boundary, timezone: stored.timezone };
  if (stored.timezone !== timezone) warnings.push('Set a fresh checkpoint in the current time zone.');
  const [last] = await rows<Omit<Rehearsal, 'stale' | 'matched'> & { position: Position }>(
    ctx.tx,
    sql`SELECT r.id,r.recorded_at AS at,m.name AS actor,
 r.checkpoint_id AS "checkpointId",r.boundary,r.position,r.operations,r.differences
 FROM pilot_rehearsals r JOIN members m ON m.retailer_id=r.retailer_id AND m.id=r.member_id
 WHERE r.location_id=${locationId} AND r.checkpoint_id=${id} ORDER BY r.sequence DESC LIMIT 1`,
  );
  if (!last) return { checkpoint, rehearsal: null, warnings };
  const { position, ...result } = last;
  const stale =
    stored.timezone !== timezone ||
    !isDeepStrictEqual(last.boundary, now.boundary) ||
    !isDeepStrictEqual(position, now.position);
  const rehearsal = { ...result, matched: !last.differences.length, stale };
  return { checkpoint, rehearsal, warnings };
}
