import { z } from 'zod';
import { id } from './identity.js';
import { basisPoints, unitAmount } from './pricing.js';

export const marketplaces = ['ebay', 'amazon', 'walmart'] as const;
export type Marketplace = (typeof marketplaces)[number];
export const marketplace = z.enum(marketplaces);
const quantity = z.number().int().min(0).max(9999);
const version = z.number().int().min(0).max(2147483646);
const reference = z
  .string()
  .trim()
  .regex(/^[A-Za-z0-9][A-Za-z0-9_-]{0,69}$/);
const externalSku = z
  .string()
  .trim()
  .regex(/^[A-Z0-9._/-]{1,48}$/);
const channelAddress = { marketplace, locationId: id };
const profile = z
  .record(z.string().regex(/^[a-zA-Z][a-zA-Z0-9]{0,39}$/), z.string().trim().min(1).max(70))
  .refine((value) => Object.keys(value).length <= 12);
export type ProfileFields = z.infer<typeof profile>;
export const listingDraft = z.strictObject({
  ...channelAddress,
  skuId: id,
  externalSku,
  profile,
  quantity,
  version,
});
export const queueListing = listingDraft.extend({ priceCents: unitAmount });
export type ListingDraft = z.infer<typeof listingDraft>;
export type QueueListing = z.infer<typeof queueListing>;

export const jobStates = [
  'queued',
  'failed',
  'submitted',
  'blocked',
  'disputed',
  'confirmed',
  'discarded',
] as const;
export type JobState = (typeof jobStates)[number];
export type JobKind = 'listing' | 'acknowledge' | 'shipment' | 'cancellation' | 'return';
const jobTarget = z.strictObject({ id, version });
const individual = z.strictObject({ locationId: id, jobs: z.array(jobTarget).length(1) });
export const decideJob = z.discriminatedUnion('action', [
  individual.extend({
    action: z.literal('submit'),
    jobs: z
      .array(jobTarget)
      .min(1)
      .max(50)
      .refine((v) => new Set(v.map((j) => j.id)).size === v.length),
  }),
  individual.extend({ action: z.literal('outage') }),
  individual.extend({ action: z.literal('reject') }),
  individual.extend({ action: z.literal('retry') }),
  individual.extend({
    action: z.literal('verify'),
    observed: quantity.optional(),
    node: reference.optional(),
  }),
  individual.extend({ action: z.literal('discard') }),
  individual.extend({ action: z.literal('retain'), observed: quantity, node: reference.optional() }),
]);
export type JobDecision = z.infer<typeof decideJob>;
export type JobAction = JobDecision['action'];

const inboundItem = z.strictObject({
  externalSku,
  lineRef: reference,
  revision: version.min(1),
  quantity: quantity.min(1),
  priceCents: unitAmount,
});
const eventAddress = { ...channelAddress, eventId: reference, orderRef: reference };
export const inboundEvent = z.discriminatedUnion('kind', [
  z.strictObject({
    ...eventAddress,
    kind: z.literal('purchase'),
    items: z
      .array(inboundItem)
      .min(1)
      .max(100)
      .refine(
        (v) =>
          new Set(v.map((l) => l.externalSku)).size === v.length &&
          new Set(v.map((l) => l.lineRef)).size === v.length,
      ),
    node: reference.optional(),
    taxBps: basisPoints,
    shippingCents: unitAmount,
  }),
  z.strictObject({ ...eventAddress, kind: z.literal('cancel') }),
]);
export const retryInput = z.strictObject({ locationId: id, confirmNoSale: reference.optional() });
export type InboundEvent = z.infer<typeof inboundEvent>;
export type PurchaseEvent = Extract<InboundEvent, { kind: 'purchase' }>;
export type ChannelItem = z.infer<typeof inboundItem>;
export type ListingView = {
  id: string;
  marketplace: Marketplace;
  locationId: string;
  skuId: string;
  externalSku: string;
  profile: ProfileFields;
  version: number;
  verifiedRevision: number;
  confirmed: number;
  target: number | null;
  held: number;
  priceCents: number | null;
  currentPriceCents: number;
  pendingJobId: string | null;
};
export type ExampleMessage = Record<string, unknown>;
export type Preview = {
  marketplace: Marketplace;
  message: ExampleMessage;
  priceCents: number;
  available: number;
  held: number;
  parts: { code: string; quantity: number }[];
};
export type ProgressEntry = {
  state: JobState;
  at: string;
  actor: string;
  note: string;
  batch: string | null;
};
export type ChannelJob = {
  id: string;
  version: number;
  revision: number;
  locationId: string;
  marketplace: Marketplace;
  kind: JobKind;
  listingId: string | null;
  orderId: string | null;
  reference: string;
  state: JobState;
  target: number | null;
  observed: number | null;
  message: ExampleMessage;
  history: ProgressEntry[];
  batch: string | null;
  createdAt: string;
};
export type InboxEntry = {
  id: string;
  event: InboundEvent;
  state: 'waiting' | 'applied' | 'duplicate' | 'conflict' | 'excluded';
  reviewable: boolean;
  note: string;
  orderId: string | null;
  createdAt: string;
};
export type ChannelSummary = {
  listings: ListingView[];
  jobs: ChannelJob[];
  events: InboxEntry[];
  prices: Record<string, Record<Marketplace, number>>;
};
export type OrderChannelLine = { skuId: string; lineRef: string; externalSku: string; quantity: number };
export type OrderLink = {
  id: string;
  marketplace: Marketplace;
  locationId: string;
  orderRef: string;
  lines: OrderChannelLine[];
  node: string | null;
};
export const openJob = (job: ChannelJob) => !['confirmed', 'discarded'].includes(job.state);

export function allowedActions(job: Pick<ChannelJob, 'state' | 'kind' | 'observed'>): JobAction[] {
  switch (job.state) {
    case 'queued':
      return ['submit', 'outage'];
    case 'failed':
      return ['retry'];
    case 'submitted':
      return job.observed === null ? ['verify', 'reject'] : ['verify'];
    case 'blocked':
      return job.kind === 'listing' ? ['retry', 'discard'] : ['retry'];
    case 'disputed':
      return ['retain'];
    default:
      return [];
  }
}
