import { z } from 'zod';
import { id } from './identity.js';
import { singleKey, type SingleKey, type LiveItem } from './card-data.js';

export const marketFilters = [
  'movers',
  'market',
  'cost',
  'gain',
  'retail',
  'unpriced',
  'uncosted',
] as const;
export const marketQuery = z.strictObject({
  locationId: id,
  sku: id.optional(),
  set: z.string().min(1).max(64).optional(),
  condition: singleKey.shape.condition.optional(),
  metric: z.enum(marketFilters).default('movers'),
  offset: z.coerce.number().int().nonnegative().default(0),
  search: z.string().trim().max(100).default(''),
});
export type MarketFilter = (typeof marketFilters)[number];
export type Holding = SingleKey & {
  id: string;
  code: string;
  name: string;
  set: string;
  number: string | null;
  units: number;
  retail: number;
  cost: number | null;
  cents: number | null;
  bps: number | null;
  imageUrl: string | null;
};
export type TrendPoint = { day: string; cents: string | null };
export type MarketMetric = 'market' | 'cost' | 'gain' | 'retail';
export type MarketTotals = Record<MarketMetric, { units: number; cents: string | null }>;
export type MarketDashboard = {
  stamp: string | null;
  stale: boolean;
  sets: string[];
  units: number;
  totals: MarketTotals;
  allocation: { set: string; cents: string }[];
  history: TrendPoint[];
  rows: (Holding & { trend: TrendPoint[] })[];
  matches: number;
  alternatives: (LiveItem & { trend: TrendPoint[] })[];
};
export const valuePageSize = 20;
export function unitValue(row: Holding, metric: MarketMetric) {
  if (metric === 'gain') return row.cents === null || row.cost === null ? null : row.cents - row.cost;
  return metric === 'market' ? row.cents : row[metric];
}
export function summarizeHoldings(rows: Holding[]) {
  const bySet = new Map<string, bigint>();
  const totals: MarketTotals = {
    market: { units: 0, cents: null },
    cost: { units: 0, cents: null },
    gain: { units: 0, cents: null },
    retail: { units: 0, cents: null },
  };
  let units = 0;
  for (const row of rows) {
    units += row.units;
    for (const metric of ['market', 'cost', 'gain', 'retail'] as const) {
      const price = unitValue(row, metric);
      if (price === null) continue;
      const amount = BigInt(row.units) * BigInt(price);
      totals[metric].units += row.units;
      totals[metric].cents = String(BigInt(totals[metric].cents ?? 0) + amount);
      if (metric === 'market') bySet.set(row.set, (bySet.get(row.set) ?? 0n) + amount);
    }
  }
  const allocation = Array.from(bySet, ([set, cents]) => ({ set, cents: String(cents) })).sort(
    (a, b) => Number(b.cents) - Number(a.cents),
  );
  return { units, totals, allocation };
}
