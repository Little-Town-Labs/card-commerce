import { sql } from 'drizzle-orm';
import {
  pilotWindow,
  sourceSystems,
  type SourceSystem,
  type ObservationReference,
  type DailyObservation,
  type DailyTotals,
  type ComparisonSummary,
  type DaySummary,
  type Check,
  type Channel,
  type Gap,
} from '@card/contracts';
import { audit, fail, rows, type Context } from './db.js';
import { withCatalogPlan } from './catalog.js';
import { calendar, financialReport } from './report-data.js';
import { location } from './session.js';

// Treat the retailer's date as a calendar value. The reporting query maps
// local midnights to timestamps separately even across clock changes.
export async function pilotDates(ctx: Context, locationId: string) {
  await location(ctx, locationId);
  const { timezone, today } = await calendar(ctx);
  const date = new Date(today + 'T00:00:00Z');
  const dates = Array.from({ length: pilotWindow }, () => {
    date.setUTCDate(date.getUTCDate() - 1);
    return date.toISOString().slice(0, 10);
  });
  return { dates, timezone, today, from: dates[dates.length - 1]!, to: dates[0]! };
}
type Window = Awaited<ReturnType<typeof pilotDates>>;
type StockRow = { id: string; code: string; since: string };
function physical(ctx: Context, timezone: string) {
  return withCatalogPlan(ctx.tx, () =>
    rows<StockRow>(
      ctx.tx,
      sql`SELECT id,code,(created_at AT TIME ZONE ${timezone})::date::text AS since
 FROM catalog WHERE kind<>'bundle' ORDER BY code`,
    ),
  );
}

export async function recordComparison(ctx: Context, key: string, entry: DailyObservation) {
  const { locationId, day, source, timezone, reference } = entry;
  const range = await pilotDates(ctx, locationId);
  if (timezone !== range.timezone) fail(409, 'Store time zone changed. Refresh and compare again.');
  if (!range.dates.includes(day)) fail(400, 'Choose a completed day in the last 30 days.');
  entry.stock?.sort((a, b) => (a.code < b.code ? -1 : a.code > b.code ? 1 : 0));
  const payload = JSON.stringify(entry);
  const [prior] = await rows<{ id: string; same: boolean }>(
    ctx.tx,
    sql`SELECT id,observation=${payload}::jsonb AS same
 FROM pilot_comparisons WHERE location_id=${locationId} AND source=${source} AND reference=${reference}`,
  );
  if (prior) {
    if (!prior.same)
      fail(409, 'This source reference is already recorded. Supply a new reference for a correction.');
    return { id: prior.id };
  }
  const catalog = entry.stock
    ? new Map((await physical(ctx, timezone)).map((r) => [r.code, r.id]))
    : null;
  const identities = entry.stock?.map((r) => catalog?.get(r.code) ?? null) ?? [];
  await ctx.tx
    .execute(sql`INSERT INTO pilot_comparisons(id,location_id,member_id,source,day,timezone,reference,observation,identities)
 VALUES(${key},${locationId},${ctx.member.id},${source},${day},${timezone},${reference},${payload}::jsonb,${JSON.stringify(identities)}::jsonb)`);
  await audit(ctx, 'Recorded comparison', source + ' · ' + day + ' · ' + reference);
  return { id: key };
}

type Evidence = {
  id: string;
  at: string;
  actor: string;
  observation: DailyObservation;
  identities: (string | null)[];
};
const authority: Record<Channel, SourceSystem> = {
  web: 'Shopify',
  counter: 'Lightspeed',
  ebay: 'Cart.com',
  amazon: 'Cart.com',
  walmart: 'Cart.com',
};
const zero = (): DailyTotals => ({ orders: 0, netCents: '0', taxCents: '0' });
async function finance(ctx: Context, locationId: string, w: Window) {
  const report = await financialReport(ctx, locationId, w);
  const totals = new Map<string, DailyTotals>();
  for (const r of report.activity) {
    const key = r.day + authority[r.channel];
    const t = totals.get(key) ?? zero();
    t.orders += r.orders;
    t.netCents = String(BigInt(t.netCents) + BigInt(r.collected));
    t.taxCents = String(BigInt(t.taxCents) + BigInt(r.tax));
    totals.set(key, t);
  }
  return { totals, unposted: new Map(report.unjournaled.map((r) => [r.day, r.receipts])) };
}

type Closing = Map<string, { id: string; quantity: number }>;
async function stockTimeline(ctx: Context, locationId: string, w: Window) {
  const products = await physical(ctx, w.timezone);
  // Net all prior movement into the first day. On subsequent days, only
  // add that day's movements. Keep the SKU identity independent of its code.
  const changes = await rows<{ day: string; skuId: string; delta: number }>(
    ctx.tx,
    sql`
 SELECT greatest(${w.from}::date,(a.created_at AT TIME ZONE ${w.timezone})::date)::text AS day,
 m.sku_id AS "skuId",sum(m.delta)::int AS delta
 FROM movements m JOIN operations a ON a.retailer_id=m.retailer_id AND a.id=m.operation_id
 WHERE m.location_id=${locationId}
 AND a.created_at<(${w.today}::date::timestamp AT TIME ZONE ${w.timezone})
 GROUP BY 1,2 ORDER BY 1`,
  );
  let index = 0;
  const totals = new Map<string, number>();
  return (day: string) => {
    while (index < changes.length && changes[index]!.day <= day) {
      const { skuId, delta } = changes[index++]!;
      totals.set(skuId, (totals.get(skuId) ?? 0) + delta);
    }
    const stock: Closing = new Map();
    for (const p of products)
      if (p.since <= day || totals.has(p.id))
        stock.set(p.code, { id: p.id, quantity: totals.get(p.id) ?? 0 });
    return stock;
  };
}

function compareStock(local: Closing, record: Evidence, gaps: Gap[]) {
  const unmatched = new Set(local.keys());
  for (const [i, item] of (record.observation.stock ?? []).entries()) {
    const { code, quantity } = item;
    unmatched.delete(code);
    const match = local.get(code);
    if (!match || match.quantity !== quantity)
      gaps.push({
        measure: 'stock',
        code,
        local: match ? String(match.quantity) : null,
        observed: String(quantity),
      });
    else if (record.identities[i] !== match.id)
      gaps.push({ measure: 'identity', code, local: match.id, observed: record.identities[i] ?? null });
  }
  for (const code of unmatched)
    gaps.push({ measure: 'stock', code, local: String(local.get(code)!.quantity), observed: null });
}
function check(
  source: SourceSystem,
  timezone: string,
  expected: DailyTotals,
  stock: Closing,
  record: Evidence | undefined,
  unjournaled: number,
): Check {
  const differences: Gap[] = [];
  const value = record?.observation;
  const base = {
    source,
    expected,
    unjournaled,
    differences,
    reference: value?.reference ?? null,
    skuCount: source === 'Cart.com' ? stock.size : 0,
  };
  if (!record || !value) return { ...base, state: 'missing' };
  if (value.timezone !== timezone) return { ...base, state: 'stale' };
  for (const measure of ['orders', 'netCents', 'taxCents'] as const) {
    if (expected[measure] !== value[measure])
      differences.push({ measure, local: String(expected[measure]), observed: String(value[measure]) });
  }
  if (source === 'Cart.com') compareStock(stock, record, differences);
  if (unjournaled) return { ...base, state: 'unresolved' };
  return { ...base, state: differences.length ? 'different' : 'matched' };
}

export async function comparisons(
  ctx: Context,
  locationId: string,
  day?: string,
): Promise<ComparisonSummary> {
  const w = await pilotDates(ctx, locationId);
  const selected = day ?? w.to;
  if (!w.dates.includes(selected)) fail(400, 'Choose a completed day in the last 30 days.');
  const records = await rows<Evidence>(
    ctx.tx,
    sql`SELECT p.id,p.recorded_at AS at,m.name AS actor,p.observation,p.identities
 FROM pilot_comparisons p JOIN members m ON p.retailer_id=m.retailer_id AND p.member_id=m.id
 WHERE p.location_id=${locationId} AND p.day BETWEEN ${w.from} AND ${w.to}
 ORDER BY p.sequence DESC`,
  );
  const latest = new Map<string, Evidence>();
  const history: ObservationReference[] = [];
  for (const entry of records) {
    const { id, at, actor, observation: v } = entry;
    const key = v.day + v.source;
    if (!latest.has(key)) latest.set(key, entry);
    if (v.day === selected)
      history.push({
        id,
        at,
        actor,
        source: v.source,
        day: v.day,
        timezone: v.timezone,
        reference: v.reference,
        skuCount: v.stock?.length ?? 0,
        orders: v.orders,
        netCents: v.netCents,
        taxCents: v.taxCents,
      });
  }
  const { totals, unposted } = await finance(ctx, locationId, w);
  const closing = await stockTimeline(ctx, locationId, w);
  let checks: Check[] = [],
    codes: string[] = [];
  const days: DaySummary[] = [];
  for (const date of [...w.dates].reverse()) {
    const stock = closing(date);
    const comparisons = sourceSystems.map((src) =>
      check(
        src,
        w.timezone,
        totals.get(date + src) ?? zero(),
        stock,
        latest.get(date + src),
        src === 'Lightspeed' ? (unposted.get(date) ?? 0) : 0,
      ),
    );
    const states = Object.fromEntries(
      comparisons.map((x) => [x.source, x.state]),
    ) as DaySummary['states'];
    if (date === selected) {
      checks = comparisons;
      codes = Array.from(stock.keys());
    }
    days.unshift({ day: date, states, matched: comparisons.every((c) => c.state === 'matched') });
  }
  const windowOrders = Array.from(totals.values()).reduce((n, r) => n + r.orders, 0);
  return {
    locationId,
    windowOrders,
    timezone: w.timezone,
    today: w.today,
    selected,
    history,
    checks,
    days,
    codes,
  };
}
