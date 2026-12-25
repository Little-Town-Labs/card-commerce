import { walmart } from './walmart.js';
import { amazon } from './amazon.js';
import { ebay } from './ebay.js';
import type { ExampleMessage, ListingDraft, Marketplace, OrderLink, JobKind } from '@card/contracts';

export type OfferInput = ListingDraft & { priceCents: number; title: string; collection: string };
export type OrderUpdate = OrderLink & {
  kind: Exclude<JobKind, 'listing'>;
  carrier?: string;
  tracking?: string;
  refundCents?: number;
};
export type ResultStage = 'submitted' | 'blocked' | 'confirmed';
export type Adapter = {
  note: (stage: ResultStage, quantity: number) => string;
  offer: (draft: OfferInput) => ExampleMessage;
  order: (sale: OrderUpdate) => ExampleMessage;
};

const adapters: Record<Marketplace, Adapter> = {
  ebay,
  amazon,
  walmart,
};
export function offerExample(input: OfferInput) {
  return { simulation: true, ...adapters[input.marketplace].offer(input) };
}
export function orderExample(input: OrderUpdate) {
  return { simulation: true, ...adapters[input.marketplace].order(input) };
}

export function resultNote(
  job: { marketplace: Marketplace; target: number | null },
  stage: ResultStage,
) {
  if (job.target !== null) return adapters[job.marketplace].note(stage, job.target);
  return stage === 'blocked'
    ? 'The simulated marketplace rejected this update.'
    : 'Submitted in simulation. Waiting for final verification.';
}
