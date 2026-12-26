import { cardLanguages, cardConditions, type SingleKey } from './card-data.js';
import { z } from 'zod';

import { code, id, label } from './identity.js';
import { confirmedPrices } from './pricing.js';
import { posTender, quoteInput, type CheckoutSummary } from './orders.js';
export * from './orders.js';
export * from './identity.js';
export * from './pricing.js';
export const roles = ['owner', 'manager', 'inventory', 'cashier', 'fulfillment'] as const;
export type Role = (typeof roles)[number];
export const permissions = {
  reports: ['owner', 'manager'],
  settings: ['owner'],
  channels: ['owner', 'manager'],
  orders: ['owner', 'manager', 'cashier', 'fulfillment'],
  refunds: ['owner', 'manager'],
  fulfill: ['owner', 'manager', 'fulfillment'],
  pricing: ['owner', 'manager'],
  team: ['owner'],
  locations: ['owner', 'manager'],
  catalog: ['owner', 'manager', 'inventory'],
  stock: ['owner', 'manager', 'inventory'],
  sell: ['owner', 'manager', 'cashier'],
} as const satisfies Record<string, readonly Role[]>;
export type Permission = keyof typeof permissions;
export const can = (role: Role, capability: Permission) =>
  (permissions[capability] as readonly Role[]).includes(role);
export const staffRole = z.enum(['manager', 'inventory', 'cashier', 'fulfillment']);
export const settings = z.strictObject({
  name: label,
  timezone: label.refine((v) => {
    try {
      new Intl.DateTimeFormat('en-US', { timeZone: v });
      return v === 'UTC' || v.startsWith('America/') || v === 'Pacific/Honolulu';
    } catch {
      return false;
    }
  }),
});
export const newRetailer = settings.extend({ location: label });
export const locationInput = z.strictObject({ name: label });
export const invitation = z.strictObject({
  name: label,
  email: z.email().max(254).toLowerCase(),
  role: staffRole,
});
export const changeMember = z.union([
  z.strictObject({ role: staffRole }),
  z.strictObject({ disable: z.literal(true) }),
]);
export const profiles = ['owner', 'manager', 'inventory', 'cashier', 'fulfillment', 'second'] as const;
export const identity = z.strictObject({ profile: z.enum(profiles) });
export type Profile = (typeof profiles)[number];
export type Named = { id: string; name: string };
export type Member = Named & { email: string; role: Role; status: 'invited' | 'disabled' | 'active' };
export type Activity = { id: string; actor: string; action: string; subject: string; createdAt: string };
export type Workspace = {
  retailer: Named & { timezone: string; currency: 'USD' };
  member: Member;
  retailers: Named[];
  locations: Named[];
  locationId: string;
  members: Member[];
  activity: Activity[];
  items: Sku[];
  holds: Hold[];
  history: Movement[];
  receipts: Receipt[];
  taxBps: number;
  counterCents: Record<string, number>;
};

export const physicalKinds = ['pack', 'box', 'case', 'deck', 'sleeves', 'accessory'] as const;
export const kindLabels = {
  single: 'One Piece single',
  pack: 'Booster pack',
  box: 'Booster box',
  case: 'Sealed case',
  deck: 'Deck',
  sleeves: 'Sleeves',
  accessory: 'Accessory',
  bundle: 'Bundle',
} as const;
export const arts = [
  'Violet',
  'Ember',
  'Ocean',
  'Forest',
  'Solar',
  'Obsidian',
  'Rose',
  'Arctic',
] as const;
export type Art = (typeof arts)[number];
export type Kind = keyof typeof kindLabels;
export const variantInput = z.strictObject({
  variant: label,
  code,
  barcode: code.nullable(),
  priceCents: z.number().int().min(0).max(99999999),
  art: z.enum(arts),
});
export const productInput = variantInput.extend({
  name: label,
  collection: label,
  kind: z.enum(physicalKinds),
});
export const editSkuInput = variantInput.extend({ name: label, collection: label });
export type Sku = z.infer<typeof editSkuInput> & {
  id: string;
  productId: string;
  kind: Kind;
  single?: (SingleKey & { number: string | null }) | null;
  components: Line[];
  opensTo: Line | null;
  onHand: number;
  reserved: number;
  available: number;
};
export function parsePrice(input: string) {
  if (!/^\d{1,6}(\.\d{1,2})?$/.test(input))
    throw Error('Enter a USD price with up to two decimal places.');
  const [whole, cents = ''] = input.split('.');
  return Number(whole) * 100 + Number(cents.padEnd(2, '0'));
}
export function findSku(items: Sku[], search: string) {
  const key = search.trim().toUpperCase();
  if (!key) return undefined;
  return items.find((x) => x.code === key || x.barcode === key);
}
export function matches(item: Sku, search: string) {
  const value = [
    item.name,
    item.collection,
    item.code,
    item.variant,
    item.barcode,
    kindLabels[item.kind],
    ...(item.single
      ? [item.single.number, cardLanguages[item.single.language], cardConditions[item.single.condition]]
      : []),
  ]
    .join(' ')
    .toLowerCase();
  return search
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .every((word) => value.includes(word));
}

export const quantity = z.number().int().positive().max(1000000);
export const stockInput = z.discriminatedUnion('action', [
  z.strictObject({
    action: z.literal('receive'),
    locationId: id,
    skuId: id,
    quantity,
    reason: label.optional(),
  }),
  z.strictObject({
    action: z.literal('count'),
    locationId: id,
    skuId: id,
    quantity: z.number().int().min(0).max(1000000),
    reason: label,
  }),
  z.strictObject({
    action: z.literal('transfer'),
    locationId: id,
    skuId: id,
    quantity,
    destinationId: id,
  }),
]);
export const basketLimits = { perSku: 9999, lines: 100 } as const;
export const basketInput = z.strictObject({
  locationId: id,
  items: z
    .array(z.strictObject({ skuId: id, quantity: quantity.max(basketLimits.perSku) }))
    .min(1)
    .max(basketLimits.lines),
});
export type Basket = z.infer<typeof basketInput>;
export type Line = Basket['items'][number];
export type Hold = Basket & { id: string; expiresAt: string };
export type Movement = {
  id: string;
  skuId: string;
  code: string;
  name: string;
  actor: string;
  reason: string;
  delta: number;
  action: string;
  createdAt: string;
  operationId: string;
};
export type Difference = {
  skuId: string;
  locationId: string;
  balance: number | null;
  ledger: number | null;
};
export type Reconciliation = { differences: Difference[] };

export const packageInput = z.strictObject({ parentId: id, childId: id, units: quantity });
export const openInput = z.strictObject({ locationId: id, parentId: id, quantity });
export const bundleInput = editSkuInput.extend({
  components: z
    .array(z.strictObject({ skuId: id, quantity: quantity.max(9999) }))
    .min(1)
    .max(50),
});
export const saleInput = basketInput
  .extend({
    holdId: id.optional(),
    confirmed: confirmedPrices.optional(),
    quote: quoteInput.optional(),
    tender: posTender.optional(),
  })
  .refine(
    (i) => Boolean(i.tender) === Boolean(i.quote) && !(i.quote && i.confirmed),
    'Confirm the quoted tender.',
  );
export type ReceiptLine = Line & {
  code: string;
  name: string;
  variant: string;
  priceCents: number;
  taxCents: number;
  discountCents: number;
};
export type Receipt = {
  id: string;
  locationId: string;
  location: string;
  actor: string;
  createdAt: string;
  checkout: CheckoutSummary | null;
  lines: ReceiptLine[];
  totalCents: number;
};
export * from './quantities.js';
export * from './register.js';
export * from './storefront.js';
export * from './fulfillment.js';
export * from './channels.js';
export * from './ebay.js';
export * from './amazon.js';
export * from './walmart.js';
export * from './reporting.js';
export * from './imports.js';
export * from './pilot.js';
export * from './onboarding.js';
export * from './card-data.js';
export * from './market-value.js';
