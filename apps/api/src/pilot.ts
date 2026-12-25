import { Body, Controller, Get, Post, Query, Req } from '@nestjs/common';
import { sql } from 'drizzle-orm';
import { checkpoint, rehearse, rollbackStatus } from './rollback.js';
import { orderQuery } from './order-data.js';
import {
  checkpointInput,
  rehearsalInput,
  observationInput,
  pilotQuery,
  orderQuantities,
  paidState,
  pilotWindow,
  type Order,
  type ComparisonSummary,
  type PilotReport,
} from '@card/contracts';
import type { Request } from 'express';
import { cookie } from './session.js';
import { Db, one, rows, type Context } from './db.js';
import { once } from './stock.js';
import { comparisons, recordComparison } from './comparisons.js';
@Controller('pilot')
export class Pilot {
  constructor(private readonly db: Db) {}
  @Get()
  view(@Req() req: Request, @Query() query: unknown) {
    return this.db.asMember(
      cookie(req),
      'settings',
      async (ctx) => {
        const input = pilotQuery.parse(query);
        const evidence = await comparisons(ctx, input.locationId, input.day);
        return status(ctx, evidence);
      },
      false,
    );
  }
  @Post('checkpoints')
  save(@Req() req: Request, @Body() body: unknown) {
    return this.db.asMember(cookie(req), 'settings', (ctx) => {
      const input = checkpointInput.parse(body);
      return once(ctx, req, 'pilot-checkpoint', input, (key) => checkpoint(ctx, key, input.locationId));
    });
  }
  @Post('rehearsals')
  replay(@Req() req: Request, @Body() body: unknown) {
    return this.db.asMember(cookie(req), 'settings', (ctx) => {
      const input = rehearsalInput.parse(body);
      return once(ctx, req, 'pilot-rehearsal', input, (key) =>
        rehearse(ctx, key, input.locationId, input.checkpointId),
      );
    });
  }
  @Post('comparisons')
  record(@Req() req: Request, @Body() body: unknown) {
    return this.db.asMember(cookie(req), 'settings', (ctx) => {
      const input = observationInput.parse(body);
      return once(ctx, req, 'pilot-observation', input, (key) => recordComparison(ctx, key, input));
    });
  }
}

async function openWork(ctx: Context, locationId: string) {
  const counts = await one<{
    registers: number;
    variance: number;
    holds: number;
    jobs: number;
    inbox: number;
    exposure: number;
  }>(
    ctx.tx,
    sql`SELECT
 (SELECT count(*)::int FROM register_shifts WHERE location_id=${locationId} AND closed_at IS NULL) registers,
 (SELECT count(*)::int FROM register_shifts WHERE location_id=${locationId} AND counted_cents<>expected_cents) variance,
 (SELECT count(*)::int FROM live_holds WHERE location_id=${locationId}) holds,
 (SELECT count(*)::int FROM channel_jobs WHERE location_id=${locationId} AND state NOT IN ('confirmed','discarded')) jobs,
 (SELECT count(*)::int FROM channel_inbox WHERE location_id=${locationId} AND state IN ('waiting','conflict')) inbox,
 (SELECT count(*)::int FROM channel_listings WHERE location_id=${locationId} AND confirmed>0) exposure`,
  );
  const orders = await rows<Order>(ctx.tx, orderQuery(sql`s.location_id=${locationId}`));
  const blockers: string[] = [];
  if (counts.holds) blockers.push('Resolve active holds before freezing stock.');
  if (counts.registers) blockers.push('Sync and close open registers.');
  if (counts.variance) blockers.push('Reconcile register variances against the cash count.');
  if (counts.jobs) blockers.push('Verify outstanding marketplace updates.');
  if (counts.inbox) blockers.push('Investigate marketplace inbox exceptions.');
  if (counts.exposure)
    blockers.push('Reconcile active listing quantities before handing off a channel.');
  if (orders.some((o) => !paidState(o).settled)) blockers.push('Resolve pending or declined payments.');
  if (orders.some((o) => orderQuantities(o).some((l) => l.remaining > 0)))
    blockers.push('Account for orders awaiting fulfillment or pickup.');
  return blockers;
}
async function status(ctx: Context, e: ComparisonSummary): Promise<PilotReport> {
  const matchedDays = e.days.filter((d) => d.matched).length;
  let streak = 0;
  for (const day of e.days) {
    if (!day.matched) break;
    streak++;
  }
  const complete = streak === pilotWindow;
  const blockers = await openWork(ctx, e.locationId);
  if (!complete) blockers.unshift('Match all three sources on 30 consecutive completed days.');
  if (e.days.some((d) => Object.values(d.states).includes('stale')))
    blockers.push('Refresh evidence recorded in another time zone.');
  if (!e.windowOrders)
    blockers.push('No sales in this window. Rehearse representative order and refund activity.');
  const { checkpoint, rehearsal, warnings } = await rollbackStatus(ctx, e.locationId, e.timezone);
  blockers.push(...warnings);
  if (!rehearsal || rehearsal.stale || !rehearsal.matched || !rehearsal.operations.length)
    blockers.push(
      'Verify a current rollback rehearsal with post-checkpoint activity against the journals.',
    );
  blockers.push(
    'Qualify migration and balances with the actual Cart.com, Shopify and Lightspeed exports.',
    'Verify provider settlement, fulfillment and each register device through an outage.',
    'Obtain staff acceptance, 30 days of real parallel evidence and an independently tested recovery.',
    'Obtain an explicit owner decision for one coordinated cutover.',
  );
  return {
    ...e,
    matchedDays,
    streak,
    complete,
    checkpoint,
    rehearsal,
    blockers,
    mode: 'simulation',
    cutoverAllowed: false,
  };
}
