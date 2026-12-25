import { z } from 'zod';
import { code, id, label } from './identity.js';
import { businessDate } from './reporting.js';
import { externalId, sourceSystem, type SourceSystem } from './imports.js';

export const pilotWindow = 30;
const integerCents = z
  .union([z.number().int(), z.string().regex(/^(?:0|-?[1-9][0-9]{0,29})$/)])
  .transform(String);
export const stockLine = z.strictObject({ code, quantity: z.number().int().min(0).max(1_000_000) });
export const pilotQuery = z.strictObject({ locationId: id, day: businessDate.optional() });
export const observationInput = z
  .strictObject({
    locationId: id,
    day: businessDate,
    timezone: label,
    source: sourceSystem,
    reference: externalId,
    orders: z.number().int().nonnegative(),
    netCents: integerCents,
    taxCents: integerCents,
    stock: z.array(stockLine).max(10_000).optional(),
  })
  .refine(
    (v) => (v.source === 'Cart.com') === (v.stock !== undefined),
    'Only Cart.com includes closing stock.',
  )
  .refine(
    (v) => !v.stock || new Set(v.stock.map((x) => x.code)).size === v.stock.length,
    'Only one row per code.',
  );
export const checkpointInput = z.strictObject({ locationId: id });
export const rehearsalInput = checkpointInput.extend({ checkpointId: id });
export type DailyObservation = z.infer<typeof observationInput>;
export type DailyTotals = Pick<DailyObservation, 'orders' | 'netCents' | 'taxCents'>;
export type ObservationReference = Omit<DailyObservation, 'stock' | 'locationId'> & {
  id: string;
  at: string;
  actor: string;
  skuCount: number;
};
export type Gap = {
  measure: 'orders' | 'netCents' | 'taxCents' | 'stock' | 'identity';
  code?: string;
  local: string | null;
  observed: string | null;
};
export type ComparisonState = 'unresolved' | 'missing' | 'stale' | 'different' | 'matched';
export type Check = {
  source: SourceSystem;
  state: ComparisonState;
  expected: DailyTotals;
  unjournaled: number;
  reference: string | null;
  differences: Gap[];
  skuCount: number;
};
export type DaySummary = {
  day: string;
  states: Record<SourceSystem, ComparisonState>;
  matched: boolean;
};
export type ComparisonSummary = {
  windowOrders: number;
  locationId: string;
  timezone: string;
  today: string;
  selected: string;
  days: DaySummary[];
  checks: Check[];
  history: ObservationReference[];
  codes: string[];
};
export type Boundary = { movements: string; orders: string; payments: string; fulfillments: string };
export type Checkpoint = { id: string; at: string; actor: string; timezone: string; boundary: Boundary };
export type Effect = {
  kind: string;
  sequence: string;
  skuId?: string;
  code?: string;
  orderId?: string;
  units?: number;
  amountCents?: string;
  method?: string;
  tracking?: string | null;
  carrier?: string | null;
};
export type ReplayOperation = { operationId: string; at: string; effects: Effect[] };
export type Rehearsal = {
  id: string;
  checkpointId: string;
  at: string;
  actor: string;
  boundary: Boundary;
  matched: boolean;
  stale: boolean;
  operations: ReplayOperation[];
  differences: string[];
};
export type PilotReport = ComparisonSummary & {
  matchedDays: number;
  streak: number;
  complete: boolean;
  checkpoint: Checkpoint | null;
  rehearsal: Rehearsal | null;
  blockers: string[];
  mode: 'simulation';
  cutoverAllowed: false;
};
