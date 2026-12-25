import { sql } from 'drizzle-orm';
import { one, rows, fail, type Context } from './db.js';
import {
  allowedActions,
  sampleFeed,
  type JobDecision,
  type JobState,
  type ExampleMessage,
  type Marketplace,
  type JobKind,
} from '@card/contracts';
import { resultNote } from './channel-adapters.js';
import { jobById, listings, type Job, type Listing } from './channel-data.js';
import type { OfferSnapshot } from './checkout.js';

type NewJob = {
  locationId: string;
  marketplace: Marketplace;
  reference: string;
  message: ExampleMessage;
  revision: number;
} & (
  | { kind: 'listing'; listingId: string; target: number; proposal: OfferSnapshot }
  | { kind: Exclude<JobKind, 'listing'>; orderId: string }
);
async function record(ctx: Context, key: string, id: string, note: string) {
  return one<{ id: string; version: number }>(
    ctx.tx,
    sql`INSERT INTO channel_attempts(job_id,version,member_id,operation_id,state,batch,note)
 SELECT id,version,${ctx.member.id},${key},state,batch,${note} FROM channel_jobs WHERE id=${id}
 RETURNING job_id AS id,version`,
  );
}
export async function enqueue(ctx: Context, key: string, input: NewJob) {
  const listing = input.kind === 'listing' ? input : null;
  const { id } = await one<{ id: string }>(
    ctx.tx,
    sql`INSERT INTO channel_jobs(location_id,marketplace,reference,kind,operation_id,revision,message,
 listing_id,target,proposal,order_id)
 VALUES(${input.locationId},${input.marketplace},${input.reference},${input.kind},${key},${input.revision},${JSON.stringify(input.message)}::jsonb,
 ${listing?.listingId ?? null},${listing?.target ?? null},${listing ? JSON.stringify(listing.proposal) : null}::jsonb,${input.kind === 'listing' ? null : input.orderId}) RETURNING id`,
  );
  return record(ctx, key, id, 'Queued in the local simulator.');
}

async function advance(
  ctx: Context,
  key: string,
  job: Job,
  state: JobState,
  note: string,
  observed: number | null = null,
  batch = job.batch,
) {
  const changed = await rows(
    ctx.tx,
    sql`UPDATE channel_jobs SET version=version+1,state=${state},observed=${observed},batch=${batch}
 WHERE id=${job.id} AND version=${job.version} RETURNING id`,
  );
  if (!changed.length) fail(409, 'The job changed. Review its latest state.');
  return record(ctx, key, job.id, note);
}

async function pending(ctx: Context, job: Job) {
  const listing = (await listings(ctx, sql`m.id=${job.listingId}`))[0];
  if (
    !listing ||
    listing.pendingJobId !== job.id ||
    listing.version !== job.revision ||
    listing.target !== job.target
  )
    fail(409, 'This revision is no longer current.');
  return listing;
}

async function discard(ctx: Context, key: string, job: Job, note: string) {
  await ctx.tx.execute(
    sql`UPDATE channel_listings SET version=version+1,target=NULL WHERE id=${job.listingId}`,
  );
  return advance(ctx, key, job, 'discarded', note);
}

// This is an internal action of the same purchase transaction. A later vote on
// the proposal is now stale even if the reported quantity happens to match.
export async function dispute(ctx: Context, key: string, listing: Listing) {
  if (!listing.pendingJobId) return;
  const job = await jobById(ctx, listing.locationId, listing.pendingJobId);
  if (!job || job.revision !== listing.version) fail(409, 'The pending offer changed.');
  if (job.state !== 'disputed')
    await advance(
      ctx,
      key,
      job,
      'disputed',
      'A sale arrived against the earlier offer. Verify that the update did not take effect.',
      job.observed,
    );
}

async function confirm(
  ctx: Context,
  key: string,
  job: Job,
  input: Extract<JobDecision, { action: 'verify' | 'retain' }>,
) {
  const { observed, node } = input;
  if (job.kind !== 'listing') {
    if (observed !== undefined || node !== undefined)
      fail(400, 'Order responses have no stock reading.');
    return advance(ctx, key, job, 'confirmed', 'Order update verified in simulation.');
  }
  const listing = await pending(ctx, job);
  if (observed === undefined) fail(400, 'Provide the quantity seen in the simulation.');
  if (node !== listing.profile.shipNode) fail(409, 'Check the fulfillment node.');
  if (input.action === 'retain') {
    if (observed !== listing.confirmed)
      fail(409, 'Verify the previous quantity before resuming this sale.');
    return discard(
      ctx,
      key,
      job,
      'Previous offer retained at ' + observed + '. Retry the disputed purchase.',
    );
  }
  if (job.target !== observed)
    return advance(
      ctx,
      key,
      job,
      'submitted',
      'Saw ' + observed + ' units instead of ' + job.target + '. Check again before releasing stock.',
      observed,
    );
  await ctx.tx
    .execute(sql`UPDATE channel_listings SET confirmed=target,target=NULL,snapshot=${JSON.stringify(job.proposal)}::jsonb,
 verified_revision=${job.revision},version=version+1 WHERE id=${job.listingId}`);
  return advance(ctx, key, job, 'confirmed', resultNote(job, 'confirmed'), observed);
}

async function apply(ctx: Context, key: string, job: Job, input: JobDecision) {
  if (!allowedActions(job).includes(input.action)) fail(409, 'This action is no longer available.');
  switch (input.action) {
    case 'verify':
    case 'retain':
      return confirm(ctx, key, job, input);
    case 'submit': {
      if (job.orderId) {
        const prior = await rows(
          ctx.tx,
          sql`SELECT 1 FROM channel_jobs WHERE order_id=${job.orderId}
    AND revision<${job.revision} AND state<>'confirmed' LIMIT 1`,
        );
        if (prior.length) fail(409, 'Verify the earlier order updates first.');
      }
      const batch = job.marketplace === 'walmart' && job.kind === 'listing' ? key : null;
      return advance(ctx, key, job, 'submitted', resultNote(job, 'submitted'), null, batch);
    }
    case 'reject':
      return advance(ctx, key, job, 'blocked', resultNote(job, 'blocked'));
    case 'outage':
      return advance(ctx, key, job, 'failed', 'Simulated connection failure. The request was not sent.');
    case 'retry':
      return advance(ctx, key, job, 'queued', 'Same request queued again.', null, null);
    case 'discard':
      await pending(ctx, job);
      return discard(ctx, key, job, 'Rejected request discarded. Previous offer preserved.');
  }
}
export async function decide(ctx: Context, key: string, input: JobDecision) {
  const jobs = [],
    feed: ExampleMessage[] = [];
  for (const { id, version } of input.jobs) {
    const job = await jobById(ctx, input.locationId, id);
    if (!job) fail(404, 'Job not found.');
    if (job.version !== version) fail(409, 'This job has changed. Refresh and try again.');
    if (input.jobs.length > 1 && (job.marketplace !== 'walmart' || job.kind !== 'listing'))
      fail(400, 'Group only Walmart listings from this location.');
    if (input.action === 'submit' && job.marketplace === 'walmart' && job.kind === 'listing')
      feed.push(job.message);
    jobs.push(await apply(ctx, key, job, input));
  }
  return feed.length ? { jobs, feed: { id: key, ...sampleFeed(feed) } } : { jobs };
}
