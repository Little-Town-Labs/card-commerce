import { sql } from 'drizzle-orm';
import {
  marketQuery,
  summarizeHoldings,
  unitValue,
  valuePageSize,
  type Holding,
  type LiveItem,
  type LiveKey,
  type MarketDashboard,
  type TrendPoint,
} from '@card/contracts';
import { fail, rows, type Context } from './db.js';
import { location } from './session.js';

const key = ({ g, p, finish }: LiveKey) => JSON.stringify([g, p, finish]);
const dayMs = 86400000;
const date = (time: number) => new Date(time).toISOString().slice(0, 10);
function series(end: number, prices: Map<string, string>, days = 90): TrendPoint[] {
  return Array.from({ length: days }, (_, i) => {
    const day = date(end - (days - 1 - i) * dayMs);
    return { day, cents: prices.get(day) ?? null };
  });
}
export async function readMarketValue(ctx: Context, query: unknown): Promise<MarketDashboard> {
  const { tx } = ctx;
  const { locationId, sku, set, condition, metric, offset, search } = marketQuery.parse(query);
  await location(ctx, locationId);
  const [head] = await rows<{ stamp: string }>(tx, sql`SELECT stamp FROM card_reference.publication`);
  const now = Date.now();
  const published = head ? new Date(head.stamp).getTime() : null;
  const stale = published === null || published > now || now - published >= 48 * 3600000;
  const end = stale ? now : published;
  const stamp = published === null ? null : new Date(published).toISOString();
  const all = await rows<Holding>(
    tx,
    sql`
 SELECT c.id,c.code,c.name,c.collection AS "set",l.g,l.p,l.finish,l.language,l.condition,l.card_number AS number,
 b.on_hand AS units,c."priceCents" AS retail,s.cost_cents AS cost,i.cents,i.bps,i."imageUrl"
 FROM balances b JOIN catalog c ON c.retailer_id=b.retailer_id AND c.id=b.sku_id
 JOIN card_links l ON l.retailer_id=b.retailer_id AND l.sku_id=b.sku_id
 LEFT JOIN sku_pricing s ON s.retailer_id=b.retailer_id AND s.sku_id=b.sku_id
 LEFT JOIN card_reference.items i ON i.g=l.g AND i.p=l.p AND i.finish=l.finish AND i.kind='printing'
 WHERE b.location_id=${locationId} AND b.on_hand>0 AND c.kind='single' AND l.language IS NOT NULL
 ${sku ? sql`AND c.id=${sku}` : sql``}`,
  );
  if (sku && !all.length) fail(404, 'No copies of this single at this location.');
  const sets = [...new Set(all.map((row) => row.set))].sort();
  const holdings = all.filter(
    (r) => sku || ((!set || r.set === set) && (!condition || r.condition === condition)),
  );
  const selected = sku ? holdings[0] : undefined;
  const alternatives = selected?.number
    ? await rows<LiveItem>(
        tx,
        sql`
 SELECT * FROM card_reference.items WHERE g=${selected.g} AND number=${selected.number} AND kind='printing'
 AND NOT(p=${selected.p} AND finish=${selected.finish}) ORDER BY p,finish LIMIT 12`,
      )
    : [];
  for (const item of [...holdings, ...alternatives])
    if (stale || !item.cents) item.bps = item.cents = null;
  const summary = summarizeHoldings(holdings);
  const terms = search.toLowerCase().split(/\s+/);
  const ranked = holdings
    .filter((r) => {
      if (sku) return true;
      if ((metric === 'unpriced' && r.cents !== null) || (metric === 'uncosted' && r.cost !== null))
        return false;
      if (
        metric !== 'movers' &&
        metric !== 'unpriced' &&
        metric !== 'uncosted' &&
        unitValue(r, metric) === null
      )
        return false;
      const text = [r.name, r.number, r.set, r.code, r.p, r.finish, r.language, r.condition]
        .join(' ')
        .toLowerCase();
      return terms.every((t) => text.includes(t));
    })
    .sort((a, b) => {
      if (metric === 'cost' || metric === 'gain' || metric === 'retail' || metric === 'market') {
        const diff =
          BigInt(unitValue(b, metric)!) * BigInt(b.units) -
          BigInt(unitValue(a, metric)!) * BigInt(a.units);
        if (diff) return Number(diff);
      }
      return (
        (b.bps === null ? -1 : Math.abs(b.bps)) - (a.bps === null ? -1 : Math.abs(a.bps)) ||
        a.code.localeCompare(b.code)
      );
    });
  const page = sku ? ranked : ranked.slice(offset, offset + valuePageSize);
  const wanted = [...page, ...alternatives];
  const trends = new Map(wanted.map((r) => [key(r), new Map<string, string>()]));
  const history = new Map<string, string>();
  // A SKU chart is per copy. The portfolio uses a fixed basket, with complete days only.
  const basket = selected ? [{ ...selected, units: 1 }] : holdings.filter((r) => r.cents !== null);
  if (basket.length) {
    const weights = basket.map(({ g, p, finish, units }) => ({ g, p, finish, units }));
    const observations = await rows<{ day: string; cents: string }>(
      tx,
      sql`
     WITH basket AS (SELECT * FROM jsonb_to_recordset(${JSON.stringify(weights)}::jsonb) AS w(g int,p int,finish text,units int))
     SELECT h.day::text, SUM(h.cents::numeric*w.units)::text AS cents
     FROM basket w JOIN card_reference.daily_prices h USING(g,p,finish)
     WHERE h.day BETWEEN ${date(end - 89 * dayMs)}::date AND ${date(end)}::date AND h.cents>0
     GROUP BY h.day HAVING COUNT(*)=${basket.length}`,
    );
    for (const r of observations) history.set(r.day, r.cents);
  }
  if (wanted.length) {
    const identities = wanted.map(({ g, p, finish }) => ({ g, p, finish }));
    const points = await rows<LiveKey & { day: string; cents: string }>(
      tx,
      sql`
     SELECT g,p,finish,h.day::text,h.cents::text FROM card_reference.daily_prices h
     JOIN jsonb_to_recordset(${JSON.stringify(identities)}::jsonb) AS k(g int,p int,finish text) USING(g,p,finish)
     WHERE h.day BETWEEN ${date(end - 6 * dayMs)}::date AND ${date(end)}::date AND h.cents>0`,
    );
    for (const r of points) trends.get(key(r))?.set(r.day, r.cents);
  }
  const value = selected ? selected.cents : summary.totals.market.cents;
  if (value !== null) history.set(date(end), String(value));
  const withTrend = <T extends Holding | LiveItem>(row: T) => {
    const points = trends.get(key(row))!;
    if (row.cents !== null) points.set(date(end), String(row.cents));
    return { ...row, trend: series(end, points, 7) };
  };
  return {
    ...summary,
    sets,
    stamp,
    stale,
    history: series(end, history),
    matches: ranked.length,
    rows: page.map(withTrend),
    alternatives: alternatives.map(withTrend),
  };
}
