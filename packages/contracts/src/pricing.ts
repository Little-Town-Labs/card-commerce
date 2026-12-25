import { z } from 'zod';
import { id } from './identity.js';

export const channels = ['counter', 'web', 'ebay', 'amazon', 'walmart'] as const;
export type Channel = (typeof channels)[number];
export const channelLabel: Record<Channel, string> = {
  counter: 'Counter',
  web: 'Website',
  ebay: 'eBay',
  amazon: 'Amazon',
  walmart: 'Walmart',
};
export const unitAmount = z.number().int().nonnegative().max(99999999);
export const basisPoints = z.number().int().min(0).max(10000);
const dateField = z.iso.datetime({ offset: true }).nullable();
export const priceRule = z
  .strictObject({
    overrideCents: unitAmount.nullable(),
    discountBps: basisPoints,
    startsAt: dateField,
    endsAt: dateField,
  })
  .refine(
    (r) => !r.startsAt || !r.endsAt || Date.parse(r.startsAt) < Date.parse(r.endsAt),
    'Choose a later end time.',
  );
export const priceChange = z.strictObject({
  skuId: id,
  version: z.number().int().nonnegative(),
  channel: z.enum(channels),
  costCents: unitAmount.nullable().optional(),
  rule: priceRule,
});
export type PriceRule = z.infer<typeof priceRule>;
export const standardRule: PriceRule = {
  overrideCents: null,
  discountBps: 0,
  startsAt: null,
  endsAt: null,
};
export type PriceEntry = {
  skuId: string;
  version: number;
  costCents: number | null;
  rules: Partial<Record<Channel, PriceRule>>;
  selling: Record<Channel, number>;
};
export type PriceBook = Record<string, PriceEntry>;
export const confirmedPrices = z
  .array(
    z.strictObject({
      skuId: id,
      quantity: z.number().int().positive().max(9999),
      priceCents: unitAmount,
    }),
  )
  .min(1)
  .max(100);
export type ConfirmedPrice = z.infer<typeof confirmedPrices>[number];

// Inputs are capped so multiplying one unit by 10,000 remains an exact integer.
export function roundRate(amount: number, bps: number) {
  if (
    !Number.isSafeInteger(amount) ||
    amount < 0 ||
    !Number.isSafeInteger(bps) ||
    bps < 0 ||
    bps > 10000 ||
    !Number.isSafeInteger(amount * bps + 5000)
  )
    throw Error('Amount outside the allowed range.');
  return Math.floor((amount * bps + 5000) / 10000);
}
export function unitPrice(base: number, rule: PriceRule | undefined, now: number) {
  if (!rule) return base;
  const amount = rule.overrideCents ?? base;
  const active =
    (!rule.startsAt || Date.parse(rule.startsAt) <= now) &&
    (!rule.endsAt || now < Date.parse(rule.endsAt));
  return active ? roundRate(amount, 10000 - rule.discountBps) : amount;
}
