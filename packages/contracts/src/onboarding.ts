import { z } from 'zod';
import { id } from './identity.js';
import { unitAmount } from './pricing.js';

export const setupQuery = z.strictObject({ locationId: id });
const target = { retailerId: id, version: z.number().int().min(0).max(2147483646) };
export const simulationInput = z.discriminatedUnion('action', [
  z.strictObject({
    ...target,
    action: z.literal('activate'),
    monthlyCents: unitAmount.positive(),
    confirmed: z.literal(true),
  }),
  z.strictObject({ ...target, action: z.literal('renew'), outcome: z.enum(['paid', 'decline']) }),
  z.strictObject({ ...target, action: z.literal('retry'), invoiceId: id }),
  z.strictObject({ ...target, action: z.literal('cancel') }),
]);
export type SimulationInput = z.infer<typeof simulationInput>;
export type SubscriptionStatus = 'trial' | 'active' | 'past_due' | 'canceled';
export type SimulationInvoice = {
  id: string;
  period: number;
  amountCents: number;
  status: 'paid' | 'unpaid';
};
export type SimulationEvent = {
  id: string;
  version: number;
  kind: 'activated' | 'renewed' | 'declined' | 'recovered' | 'canceled';
  createdAt: string;
  memberId: string;
  actor: string;
  invoiceId: string | null;
};
export type Simulation = {
  version: number;
  status: SubscriptionStatus;
  monthlyCents: number | null;
  invoices: SimulationInvoice[];
  events: SimulationEvent[];
};
export type Setup = {
  retailerId: string;
  locationId: string;
  steps: { location: boolean; catalog: boolean; received: boolean; sale: boolean };
  optional: { team: boolean; register: boolean; storefront: boolean; rehearsal: boolean };
  simulation: Simulation;
};
