import { z } from 'zod';
import { id, label } from './identity.js';
import { amount, quote, quoteInput, selectedUnits } from './orders.js';
import { demand } from './quantities.js';
import type { Line, Sku } from './index.js';

export const readerLimits = z.strictObject({
  perTicketCents: amount.min(1).max(99999999),
  totalCents: amount.min(1).max(99999999),
  count: z.number().int().min(1).max(100),
});
export const openShift = z.strictObject({
  name: label,
  locationId: id,
  openingCents: amount.max(99999999),
  units: selectedUnits,
  reader: readerLimits.nullable(),
});
export type OpenShift = z.infer<typeof openShift>;
export type Shift = OpenShift & {
  id: string;
  location: string;
  cashier: string;
  retailer: string;
  openedAt: string;
  taxBps: number;
  offers: Sku[];
};
export type Progress = {
  sequence: number;
  remaining: Line[];
  cashSalesCents: number;
  cardCents: number;
  cardCount: number;
};

export const ticketInput = z.strictObject({
  shiftId: id,
  operationId: id,
  sequence: z.number().int().min(1).max(1000000),
  items: selectedUnits,
  soldAt: z.iso.datetime(),
  quote: quoteInput,
  tender: z.discriminatedUnion('method', [
    z.strictObject({ method: z.literal('cash'), cashCents: amount }),
    z.strictObject({ method: z.literal('card'), simulation: z.literal('pending') }),
  ]),
});
export type Ticket = z.infer<typeof ticketInput>;
export const closeShift = z.strictObject({
  sequence: z.number().int().nonnegative(),
  remaining: z
    .array(z.strictObject({ skuId: id, quantity: z.number().int().min(0).max(9999) }))
    .max(100),
  countedCents: amount,
});
export type ShiftClose = z.infer<typeof closeShift> & { operationId: string };
export const settleInput = z.strictObject({
  orderId: id,
  decision: z.enum(['approve', 'decline', 'replace-cash']),
});
export type DeviceData = {
  shift: Shift;
  progress: Progress;
  tickets: Ticket[];
  ack: number;
  sealed?: ShiftClose;
};
export type CountResult = {
  id: string;
  expectedCents: number;
  countedCents: number;
  varianceCents: number;
};
export type ShiftDetails = {
  id: string;
  name: string;
  locationId: string;
  operator: string;
  openedAt: string;
  closedAt: string | null;
  sequence: number;
  expectedCents: number;
  countedCents: number | null;
  varianceCents: number | null;
  own: boolean;
  outstanding: number;
};

export function startDevice(shift: Shift): DeviceData {
  return {
    shift,
    progress: { sequence: 0, remaining: shift.units, cashSalesCents: 0, cardCount: 0, cardCents: 0 },
    tickets: [],
    ack: 0,
  };
}
export function deviceQuote(shift: Shift, items: Line[]) {
  const catalog = new Map(shift.offers.map((s) => [s.id, s]));
  return quote(
    items.map((item) => {
      const sku = catalog.get(item.skuId);
      if (!sku) throw Error('Item not issued to this device.');
      return { ...item, priceCents: sku.priceCents };
    }),
    shift.taxBps,
  );
}
export function applyTicket(shift: Shift, progress: Progress, ticket: Ticket): Progress {
  if (ticket.shiftId !== shift.id || ticket.sequence !== progress.sequence + 1)
    throw Error('Sync earlier receipts first.');
  const expected = deviceQuote(shift, ticket.items);
  if (JSON.stringify(quoteInput.parse(ticket.quote)) !== JSON.stringify(quoteInput.parse(expected)))
    throw Error('Ticket does not match the issued prices.');
  const catalog = new Map(shift.offers.map((s) => [s.id, s]));
  const remaining = new Map(progress.remaining.map((r) => [r.skuId, r.quantity]));
  for (const part of demand(ticket.items, catalog)) {
    const current = remaining.get(part.skuId) ?? 0;
    if (part.quantity > current) throw Error('Insufficient stock issued to this register.');
    remaining.set(part.skuId, current - part.quantity);
  }
  const card = ticket.tender.method === 'card',
    due = expected.totalCents;
  if (ticket.tender.method === 'cash' && ticket.tender.cashCents < due)
    throw Error('Cash received is below the total.');
  const limits = shift.reader;
  if (
    card &&
    (!limits ||
      due > limits.perTicketCents ||
      progress.cardCount + 1 > limits.count ||
      progress.cardCents + due > limits.totalCents)
  )
    throw Error('Reader simulation is disabled or a test limit would be exceeded.');
  return {
    sequence: ticket.sequence,
    remaining: Array.from(remaining, ([skuId, quantity]) => ({ skuId, quantity })),
    cashSalesCents: amount.parse(progress.cashSalesCents + (card ? 0 : due)),
    cardCents: progress.cardCents + (card ? due : 0),
    cardCount: progress.cardCount + (card ? 1 : 0),
  };
}
export function appendTicket(device: DeviceData, input: Ticket): DeviceData {
  if (device.sealed) throw Error('Shift sealed for closing.');
  const ticket = ticketInput.parse(input);
  if (device.tickets.some((t) => t.operationId === ticket.operationId))
    throw Error('Receipt already recorded.');
  const progress = applyTicket(device.shift, device.progress, ticket);
  return { ...device, progress, tickets: [...device.tickets, ticket] };
}
export function sealShift(device: DeviceData, operationId: string, countedCents: number): DeviceData {
  if (device.sealed) throw Error('Already sealed.');
  const { remaining, sequence } = device.progress;
  return {
    ...device,
    sealed: {
      ...closeShift.parse({ remaining, sequence, countedCents }),
      operationId: id.parse(operationId),
    },
  };
}
export function issuedAvailability(device: DeviceData) {
  const counts = new Map(device.progress.remaining.map((l) => [l.skuId, l.quantity]));
  return device.shift.offers.map((item) => ({
    ...item,
    available:
      item.kind === 'bundle'
        ? Math.min(...item.components.map((p) => Math.floor((counts.get(p.skuId) ?? 0) / p.quantity)))
        : (counts.get(item.id) ?? 0),
  }));
}
