import { ebayExample, amazonExample, walmartExample } from '@card/contracts';
import type {
  ChannelJob,
  ListingView,
  PurchaseEvent,
  ChannelSummary,
  ListingDraft,
  Marketplace,
  ProfileFields,
  QueueListing,
} from '@card/contracts';
import type { Client } from './support.ts';
export const sample: Record<Marketplace, ProfileFields> = {
  ebay: ebayExample,
  amazon: amazonExample,
  walmart: walmartExample,
};
export const draft = (
  locationId: string,
  skuId: string,
  quantity = 2,
  marketplace: Marketplace = 'ebay',
  externalSku = 'DEMO-1',
  version = 0,
): ListingDraft => ({
  marketplace,
  locationId,
  skuId,
  externalSku,
  quantity,
  version,
  profile: sample[marketplace],
});
export const proposal = (...params: Parameters<typeof draft>): QueueListing => ({
  ...draft(...params),
  priceCents: 499,
});
export function channelData(owner: Client, locationId: string): Promise<ChannelSummary> {
  return owner.get('/channels?locationId=' + locationId);
}
export async function balance(owner: Client, skuId: string) {
  const { available, onHand, reserved } = (await owner.workspace()).items.find((i) => i.id === skuId)!;
  return { available, onHand, reserved };
}
export function target({ id, version }: ChannelJob) {
  return { id, version };
}

export async function currentJob(owner: Client, locationId: string, id?: string): Promise<ChannelJob> {
  const jobs = (await channelData(owner, locationId)).jobs;
  const job = id ? jobs.find((j) => j.id === id) : jobs[0];
  if (!job) throw Error('Missing channel job');
  return job;
}
export async function decision(
  owner: Client,
  job: ChannelJob,
  action: string,
  details: object = {},
  status = 201,
  key?: string,
) {
  await owner.post(
    '/channels/decisions',
    { locationId: job.locationId, jobs: [target(job)], action, ...details },
    status,
    key,
  );
  return currentJob(owner, job.locationId, job.id);
}
export async function activate(owner: Client, input: QueueListing) {
  const { job } = await owner.post('/channels/listings', input);
  const processing = await decision(owner, await currentJob(owner, input.locationId, job.id), 'submit');
  const verified = await decision(owner, processing, 'verify', {
    observed: input.quantity,
    node: input.profile.shipNode,
  });
  const listing = (await channelData(owner, input.locationId)).listings.find(
    (l) => l.id === verified.listingId,
  )!;
  if (listing.confirmed !== input.quantity || listing.verifiedRevision !== verified.revision)
    throw Error('Unverified listing');
  return listing;
}

export function purchase(
  listing: ListingView,
  quantity = 1,
  orderRef = 'ORDER-1',
  eventId = 'EVENT-1',
): PurchaseEvent {
  return {
    marketplace: listing.marketplace,
    locationId: listing.locationId,
    kind: 'purchase',
    eventId,
    orderRef,
    items: [
      {
        externalSku: listing.externalSku,
        lineRef: 'LINE-1',
        quantity,
        revision: listing.verifiedRevision,
        priceCents: listing.priceCents!,
      },
    ],
    node: listing.profile.shipNode,
    taxBps: 725,
    shippingCents: 550,
  };
}

export async function shipOne(owner: Client, orderId: string, listing: ListingView) {
  const input = { locationId: listing.locationId, items: [{ skuId: listing.skuId, quantity: 1 }] };
  const path = '/orders/' + orderId + '/fulfillment';
  await owner.post(path, { ...input, action: 'prepare' });
  await owner.post(path, { ...input, action: 'ship', carrier: 'UPS', tracking: 'TEST-123' });
  const job = await currentJob(owner, listing.locationId);
  if (job.kind !== 'shipment') throw Error('Shipment not queued');
  return job.message;
}
