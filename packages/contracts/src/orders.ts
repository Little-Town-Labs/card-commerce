import { z } from 'zod';
import { id, label } from './identity.js';
import {
  basisPoints,
  confirmedPrices,
  roundRate,
  type Channel,
  type ConfirmedPrice,
} from './pricing.js';
import type { Line, Receipt } from './index.js';

export const checkoutSettings = z.strictObject({ taxBps: basisPoints });
export const amount = z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER);
export const quoteInput = z.strictObject({
  lines: confirmedPrices,
  taxBps: basisPoints,
  shippingCents: amount,
  totalCents: amount,
});
export type Quote = z.infer<typeof quoteInput>;
export const posTender = z.discriminatedUnion('method', [
  z.strictObject({ method: z.literal('cash'), cashCents: amount }),
  z.strictObject({ method: z.literal('card'), simulation: z.enum(['approve', 'decline']) }),
]);
export type PosTender = z.infer<typeof posTender>;
export type SaleTender =
  PosTender | { method: 'test' } | { method: 'card'; simulation: 'pending' } | { method: 'marketplace' };
export type TenderMethod = SaleTender['method'];
export type Delivery = 'counter' | 'shipping' | 'pickup';
export type PaymentState = 'paid' | 'pending' | 'declined' | 'partial refund' | 'refunded';
export const selectedUnits = z
  .array(z.strictObject({ skuId: id, quantity: z.number().int().min(1).max(9999) }))
  .min(1)
  .max(100)
  .refine((lines) => new Set(lines.map((x) => x.skuId)).size === lines.length);
export const returnInput = z.strictObject({ items: selectedUnits, restock: z.boolean(), reason: label });
export type CheckoutSummary = {
  taxBps: number;
  taxCents: number;
  shippingCents: number;
  subtotalCents: number;
  changeCents: number;
  cashCents: number | null;
  method: TenderMethod;
  channel: Channel;
  delivery: Delivery;
};
export type OrderEvent = {
  op: string;
  kind: 'placed' | 'returned' | 'canceled';
  items: Line[];
  restock: boolean;
  reason: string;
  actor: string;
  at: string;
};
export type PaymentEvent = {
  op: string;
  kind: 'capture' | 'decline' | 'pending' | 'refund';
  method: TenderMethod;
  amountCents: number;
  actor: string;
  at: string;
};
export type FulfillmentEvent = {
  op: string;
  kind: 'counter' | 'prepare' | 'ship' | 'collect';
  items: Line[];
  actor: string;
  at: string;
  carrier: string | null;
  tracking: string | null;
};
export type Order = Receipt & {
  shiftId: string | null;
  checkout: CheckoutSummary;
  buyer: string | null;
  destination: string | null;
  events: OrderEvent[];
  payments: PaymentEvent[];
  fulfillments: FulfillmentEvent[];
};
export type OrderList = { orders: Order[]; declines: PaymentEvent[] };
export type Decline = { declined: true; id: string };
export function totals(lines: ConfirmedPrice[], taxBps: number, shippingCents = 0) {
  let subtotalCents = 0,
    taxCents = 0;
  for (const line of lines) {
    subtotalCents += line.priceCents * line.quantity;
    taxCents += roundRate(line.priceCents, taxBps) * line.quantity;
  }
  const totalCents = subtotalCents + taxCents + shippingCents;
  if (!Number.isSafeInteger(totalCents) || totalCents < 0) throw Error('Total exceeds the order limit.');
  return { subtotalCents, taxCents, totalCents };
}
export function quote(lines: ConfirmedPrice[], taxBps: number, shippingCents = 0): Quote {
  return { lines, taxBps, shippingCents, totalCents: totals(lines, taxBps, shippingCents).totalCents };
}
export function paidState(o: Order) {
  let capturedCents = 0,
    refundedCents = 0;
  let state: PaymentState = 'pending';
  for (const e of o.payments) {
    if (e.kind === 'capture') {
      capturedCents += e.amountCents;
      state = 'paid';
    }
    if (e.kind === 'refund') {
      refundedCents += e.amountCents;
      state = refundedCents === capturedCents ? 'refunded' : 'partial refund';
    }
    if (e.kind === 'decline') state = 'declined';
  }
  return {
    state: state as PaymentState,
    // A full refund can leave free lines outstanding. Monetary state alone cannot close a line.
    settled:
      capturedCents === o.totalCents &&
      o.payments.some((e) => e.kind === 'capture') &&
      state !== 'pending' &&
      state !== 'declined',
    capturedCents,
    refundedCents,
    netCents: capturedCents - refundedCents,
    dueCents: o.totalCents - capturedCents,
  };
}
export function orderQuantities(order: Order) {
  return order.lines.map((line) => {
    const units = (e: { items: Line[] }) => e.items.find((i) => i.skuId === line.skuId)?.quantity ?? 0;
    const returned = order.events.filter((e) => e.kind === 'returned').reduce((n, e) => n + units(e), 0);
    const canceled = order.events.filter((e) => e.kind === 'canceled').reduce((n, e) => n + units(e), 0);
    const prepared = order.fulfillments
      .filter((e) => e.kind === 'prepare')
      .reduce((n, e) => n + units(e), 0);
    const handed = order.fulfillments
      .filter((e) => e.kind !== 'prepare')
      .reduce((n, e) => n + units(e), 0);
    const remaining = line.quantity - canceled - handed;
    // Cancel unprepared stock first, then release prepared quantities.
    const staged = Math.min(remaining, Math.max(0, prepared - handed));
    return {
      ...line,
      returned,
      canceled,
      handed,
      remaining,
      staged,
      unprepared: remaining - staged,
      returnable: handed - returned,
    };
  });
}

export function fulfillmentStatus(order: Order) {
  const lines = orderQuantities(order);
  if (lines.every((i) => i.canceled === i.quantity)) return 'Canceled';
  if (lines.every((i) => i.remaining === 0)) {
    if (lines.every((i) => i.returned === i.handed)) return 'Returned';
    return order.checkout.delivery === 'shipping'
      ? 'Shipped'
      : order.checkout.delivery === 'pickup'
        ? 'Collected'
        : 'Completed';
  }
  if (lines.some((i) => i.handed > 0))
    return order.checkout.delivery === 'shipping' ? 'Partially shipped' : 'Partially collected';
  if (lines.every((i) => i.unprepared === 0))
    return order.checkout.delivery === 'pickup' ? 'Ready for pickup' : 'Packed';
  if (lines.some((i) => i.staged > 0)) return 'Preparing';
  return 'Received';
}
