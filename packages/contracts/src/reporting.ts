import { z } from 'zod';
import { id } from './identity.js';
import type { Channel } from './pricing.js';

export const businessDate = z.iso.date().refine((v) => !v.startsWith('0000'));
export const reportInput = z.strictObject({
  locationId: id,
  from: businessDate.optional(),
  to: businessDate.optional(),
});
export const exportInput = z.strictObject({});
export type Period = { from: string; to: string; timezone: string; today: string };
export type CentString = string; // signed integer cents, also for amounts beyond the JS safe integer range
export const flows = [
  'gross',
  'discount',
  'reversed',
  'merchandise',
  'shipping',
  'tax',
  'sales',
  'captured',
  'refunded',
  'collected',
  'pending',
  'declined',
] as const;
export type Flow = (typeof flows)[number];
export type Summary = Record<Flow, CentString> & {
  orders: number;
  reversals: number;
  pendingCount: number;
  declines: number;
  cost: CentString | null;
  margin: CentString | null;
};
export type ChannelActivity = Summary & { day: string; channel: Channel };
export type UnjournaledDay = { day: string; receipts: number; faceCents: CentString };
export type FinancialReport = Period & {
  unjournaled: UnjournaledDay[];
  totals: Summary;
  channels: (Summary & { channel: Channel })[];
  activity: ChannelActivity[];
};
export type Valuation = {
  skuId: string;
  code: string;
  name: string;
  variant: string;
  onHand: number;
  reserved: number;
  available: number;
  cost: CentString | null;
  value: CentString | null;
};
export type InventoryValue = {
  items: Valuation[];
  onHand: number;
  reserved: number;
  available: number;
  knownValue: CentString;
  unpricedUnits: number;
};
export type Report = FinancialReport & { locationId: string; stock: InventoryValue };
export type RetailerExport = {
  format: 'card-commerce/v1';
  retailerId: string;
  currency: 'USD';
  generatedAt: string;
  counts: Record<string, number>;
  datasets: Record<string, object[]>;
};
