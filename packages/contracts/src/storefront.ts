import { z } from 'zod';
import { id, label } from './identity.js';
import { unitAmount } from './pricing.js';
import { quoteInput, selectedUnits } from './orders.js';
import type { Sku } from './index.js';

export const shopSlug = z
  .string()
  .trim()
  .toLowerCase()
  .min(3)
  .max(52)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
export const themes = ['violet', 'ocean', 'ember', 'forest'] as const;
export const shopConfig = z
  .strictObject({
    slug: shopSlug,
    name: label,
    headline: label,
    theme: z.enum(themes),
    locationId: id,
    shippingCents: unitAmount,
    enabled: z.boolean(),
    skuIds: z
      .array(id)
      .max(1000)
      .refine((a) => new Set(a).size === a.length),
    version: z.number().int().nonnegative(),
  })
  .refine((s) => !s.enabled || s.skuIds.length > 0, 'Select at least one product.');
export type ShopConfig = z.infer<typeof shopConfig>;
export type ShopItem = Pick<
  Sku,
  'id' | 'code' | 'name' | 'variant' | 'collection' | 'art' | 'kind' | 'priceCents'
> & { inStock: boolean };
export type Shop = Pick<
  ShopConfig,
  'slug' | 'name' | 'headline' | 'theme' | 'shippingCents' | 'version'
> & {
  location: string;
  items: ShopItem[];
  taxBps: number;
};
export const testBuyers = ['Alex Sample', 'Casey Example', 'Jordan Demo', 'Riley Test'] as const;
export const testDestinations = [
  'Test Lane · Austin, TX',
  'Demo Avenue · Denver, CO',
  'Sample Street · Portland, OR',
] as const;
export const guestInput = z
  .strictObject({
    version: z.number().int().positive(),
    items: selectedUnits,
    quote: quoteInput,
    buyer: z.enum(testBuyers),
    delivery: z.enum(['pickup', 'shipping']),
    destination: z.enum(testDestinations).nullable(),
  })
  .refine((g) => (g.delivery === 'shipping') === (g.destination !== null));
export type GuestInput = z.infer<typeof guestInput>;
export type GuestOrder = {
  id: string;
  placedAt: string;
  totalCents: number;
  refundedCents: number;
  shippingCents: number;
  taxCents: number;
  delivery: 'pickup' | 'shipping';
  status: string;
  lines: {
    name: string;
    code: string;
    variant: string;
    quantity: number;
    priceCents: number;
    handed: number;
    staged: number;
    canceled: number;
    returned: number;
  }[];
  tracking: { carrier: string; tracking: string }[];
};
