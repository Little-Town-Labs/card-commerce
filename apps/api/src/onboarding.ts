import { Body, Controller, Get, Post, Query, Req } from '@nestjs/common';
import type { Request } from 'express';
import { sql } from 'drizzle-orm';
import {
  simulationInput,
  type Simulation,
  type SimulationEvent,
  type SimulationInvoice,
  type SimulationInput,
  setupQuery,
  orderQuantities,
  paidState,
  type Order,
  type Setup,
} from '@card/contracts';
import { audit, Db, fail, one, rows, type Context } from './db.js';
import { cookie, location } from './session.js';
import { once } from './stock.js';
import { subscriptionInvoices } from './invoice-data.js';
import { orderQuery } from './order-data.js';

@Controller('setup')
export class Onboarding {
  constructor(private readonly db: Db) {}
  @Get()
  read(@Req() req: Request, @Query() query: unknown) {
    return this.db.asMember(
      cookie(req),
      'settings',
      async (ctx): Promise<Setup> => {
        const { locationId } = setupQuery.parse(query);
        await location(ctx, locationId);
        return {
          retailerId: ctx.retailerId,
          locationId,
          ...(await checklist(ctx, locationId)),
          simulation: await simulation(ctx),
        };
      },
      false,
    );
  }
  @Post('subscription')
  act(@Req() req: Request, @Body() body: unknown) {
    return this.db.asMember(cookie(req), 'settings', async (ctx) => {
      const input = simulationInput.parse(body);
      if (input.retailerId !== ctx.retailerId) fail(409, 'The active retailer changed. Refresh Setup.');
      return once(ctx, req, 'subscription-simulation', input, (key) => record(ctx, input, key));
    });
  }
}

async function checklist(ctx: Context, locationId: string) {
  const { catalog, received, ...optional } = await one<
    Setup['optional'] & { catalog: boolean; received: boolean }
  >(
    ctx.tx,
    sql`SELECT
    EXISTS(SELECT FROM catalog WHERE kind <> 'bundle') AS catalog,
    EXISTS(SELECT FROM movements WHERE location_id=${locationId} AND action='receive' AND delta>0) AS received,
    EXISTS(SELECT FROM members WHERE status='active' AND role<>'owner' AND NOT service_actor) AS team,
    EXISTS(SELECT FROM register_shifts WHERE location_id=${locationId}) AS register,
    EXISTS(SELECT FROM shops WHERE location_id=${locationId} AND enabled) AS storefront,
    EXISTS(SELECT FROM pilot_rehearsals WHERE location_id=${locationId}) AS rehearsal`,
  );
  const orders = await rows<Order>(ctx.tx, orderQuery(sql`s.location_id=${locationId}`));
  // A completed sale remains part of store history after a return.
  const sale = orders.some((order) => {
    if (!paidState(order).settled) return false;
    const items = orderQuantities(order);
    return items.some((line) => line.handed > 0) && items.every((line) => line.remaining === 0);
  });
  return { steps: { location: true, catalog, received, sale }, optional };
}

async function simulation(ctx: Context): Promise<Simulation> {
  const events = await rows<SimulationEvent>(
    ctx.tx,
    sql`SELECT e.id,e.version,e.kind,e.created_at AS "createdAt",e.member_id AS "memberId",m.name AS actor,e.invoice_id AS "invoiceId"
 FROM subscription_events e JOIN members m ON m.retailer_id=e.retailer_id AND m.id=e.member_id
 ORDER BY e.version`,
  );
  const invoices = await rows<SimulationInvoice>(
    ctx.tx,
    sql`SELECT id,period,amount_cents AS "amountCents",status FROM (${subscriptionInvoices}) i ORDER BY period`,
  );
  const last = events.at(-1);
  const status = !last
    ? 'trial'
    : last.kind === 'canceled'
      ? 'canceled'
      : last.kind === 'declined'
        ? 'past_due'
        : 'active';
  return {
    version: last?.version ?? 0,
    status,
    monthlyCents: invoices[0]?.amountCents ?? null,
    invoices,
    events,
  };
}

// All calls hold the same per-retailer lock used for idempotent stock commands.
// The two journals below are independent of payment events for merchandise.
async function record(ctx: Context, input: SimulationInput, key: string) {
  const current = await simulation(ctx);
  if (input.version !== current.version)
    fail(409, 'The test plan changed. Close this dialog and check the latest results.');
  const version = input.version + 1;
  const latest = current.invoices.at(-1);
  let kind: SimulationEvent['kind'];
  let invoiceId: string | null = key;
  switch (input.action) {
    case 'activate':
      if (current.status !== 'trial') fail(409, 'This trial has already been used.');
      kind = 'activated';
      break;
    case 'renew':
      if (current.status !== 'active') fail(409, 'Only an active test plan can renew.');
      kind = input.outcome === 'paid' ? 'renewed' : 'declined';
      break;
    case 'retry':
      if (
        current.status !== 'past_due' ||
        !latest ||
        latest.status !== 'unpaid' ||
        latest.id !== input.invoiceId
      )
        fail(409, 'This invoice is not awaiting a retry.');
      kind = 'recovered';
      invoiceId = latest.id;
      break;
    case 'cancel':
      if (current.status !== 'active' && current.status !== 'past_due')
        fail(409, 'Only an active or past due test plan can be canceled.');
      kind = 'canceled';
      invoiceId = null;
      break;
  }
  if (input.action === 'activate' || input.action === 'renew') {
    const cents = input.action === 'activate' ? input.monthlyCents : current.monthlyCents;
    await ctx.tx.execute(sql`INSERT INTO subscription_invoices(id,period,amount_cents)
     VALUES(${key},${(latest?.period ?? 0) + 1},${cents})`);
  }
  await ctx.tx.execute(sql`INSERT INTO subscription_events(id,version,member_id,kind,invoice_id)
    VALUES(${key},${version},${ctx.member.id},${kind},${invoiceId})`);
  await audit(ctx, 'Simulated subscription', kind);
  return { id: key, kind, version, invoiceId };
}
