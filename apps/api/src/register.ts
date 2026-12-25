import { Body, Controller, Get, Param, Post, Query, Req } from '@nestjs/common';
import { sql } from 'drizzle-orm';
import type { Request } from 'express';
import {
  applyTicket,
  can,
  closeShift,
  id,
  openShift,
  paidState,
  settleInput,
  ticketInput,
  type Line,
  type Progress,
  type Shift,
  type ShiftDetails,
} from '@card/contracts';
import { audit, Db, digest, fail, one, rows, type Context } from './db.js';
import { cookie, location } from './session.js';
import { inventory, once, requireAvailable, sku } from './stock.js';
import { checkout, freezePrices, type OfferSnapshot } from './checkout.js';
import { readOrder, recordTender } from './order-data.js';

function proof(req: Request) {
  const value = req.header('x-card-device');
  if (!value || !/^[a-f0-9]{64}$/.test(value)) fail(403, 'Use the original register.');
  return digest(value);
}
type StoredShift = {
  issued: Shift;
  digest: string;
  memberId: string;
  closedAt: string | null;
  prices: OfferSnapshot[];
};
async function loadShift(ctx: Context, shiftId: string, device: string) {
  const shift = await one<StoredShift>(
    ctx.tx,
    sql`SELECT issued,device_digest AS digest,member_id AS "memberId",
     closed_at AS "closedAt",frozen_prices AS prices FROM register_shifts WHERE id=${shiftId}`,
  );
  if (shift.digest !== device || shift.memberId !== ctx.member.id)
    fail(403, 'Use the original device and operator.');
  if (shift.closedAt) fail(409, 'This shift has already closed.');
  return shift;
}

async function progress(ctx: Context, shiftId: string): Promise<Progress> {
  const totals = await one<Omit<Progress, 'remaining'>>(
    ctx.tx,
    sql`SELECT count(*)::int AS sequence,
  to_jsonb(coalesce(sum(s.total_cents) FILTER(WHERE s.checkout->>'method'='cash'),0)) AS "cashSalesCents",
  to_jsonb(coalesce(sum(s.total_cents) FILTER(WHERE s.checkout->>'method'='card'),0)) AS "cardCents",
  count(*) FILTER(WHERE s.checkout->>'method'='card')::int AS "cardCount"
 FROM register_tickets t JOIN sales s ON s.retailer_id=t.retailer_id AND s.id=t.order_id WHERE t.shift_id=${shiftId}`,
  );
  const remaining = await rows<Line>(
    ctx.tx,
    sql`SELECT sku_id AS "skuId",remaining AS quantity
   FROM register_units WHERE shift_id=${shiftId} ORDER BY sku_id`,
  );
  return { ...totals, remaining };
}
async function shifts(ctx: Context, locationId: string) {
  const all = can(ctx.member.role, 'refunds');
  return rows<ShiftDetails>(
    ctx.tx,
    sql`WITH payments AS (
   SELECT t.shift_id,count(DISTINCT t.sequence)::int AS tickets,
    (count(DISTINCT t.sequence)-count(*) FILTER(WHERE e.kind='capture'))::int AS outstanding,
    coalesce(sum(CASE WHEN e.kind='capture' THEN e.amount_cents WHEN e.kind='refund' THEN -e.amount_cents ELSE 0 END)
     FILTER(WHERE e.method='cash'),0) AS net
    FROM register_tickets t JOIN payment_events e ON e.retailer_id=t.retailer_id AND e.order_id=t.order_id GROUP BY t.shift_id
 )
 SELECT s.id,s.name,s.location_id AS "locationId",m.name AS operator,s.member_id=${ctx.member.id} AS own,
   s.opened_at AS "openedAt",s.closed_at AS "closedAt",coalesce(p.tickets,0) AS sequence,
   to_jsonb(coalesce(s.expected_cents,(issued->>'openingCents')::bigint+coalesce(p.net,0))) AS "expectedCents",
   to_jsonb(s.counted_cents) AS "countedCents",to_jsonb(s.counted_cents-s.expected_cents) AS "varianceCents",
   coalesce(p.outstanding,0) AS outstanding
 FROM register_shifts s JOIN members m ON m.retailer_id=s.retailer_id AND m.id=s.member_id
 LEFT JOIN payments p ON p.shift_id=s.id
 WHERE s.location_id=${locationId} AND (${all} OR s.member_id=${ctx.member.id})
 ORDER BY s.opened_at DESC`,
  );
}

@Controller('register')
export class Register {
  constructor(private readonly db: Db) {}
  @Get()
  read(@Req() req: Request, @Query('locationId') value: string) {
    return this.db.asMember(
      cookie(req),
      'sell',
      async (ctx) => {
        const at = await location(ctx, id.parse(value));
        return shifts(ctx, at.id);
      },
      false,
    );
  }

  @Get(':id/status')
  status(@Req() req: Request, @Param('id') value: string) {
    return this.db.asMember(
      cookie(req),
      'sell',
      async (ctx) => {
        const key = id.parse(value);
        const { issued } = await loadShift(ctx, key, proof(req));
        const match = (await shifts(ctx, issued.locationId)).find(
          (s) => s.id === key && s.own && !s.closedAt,
        );
        if (!match) fail(409, 'This shift is no longer open.');
        return match;
      },
      false,
    );
  }
  @Post('open')
  open(@Req() req: Request, @Body() body: unknown) {
    return this.db.asMember(cookie(req), 'sell', async (ctx) => {
      // Only a rejection past the workspace check is safe for a device to discard.
      req.res?.setHeader('x-register-workspace', ctx.retailerId + ':' + ctx.member.id);
      const input = openShift.parse(body),
        device = proof(req);
      if (input.reader && !can(ctx.member.role, 'refunds'))
        fail(403, 'Only management can enable the reader simulation.');
      return once(ctx, req, 'register-open', { input, device }, async (key) => {
        const at = await location(ctx, input.locationId);
        const existing = await rows(
          ctx.tx,
          sql`SELECT id FROM register_shifts WHERE closed_at IS NULL
     AND (member_id=${ctx.member.id} OR device_digest=${device})`,
        );
        if (existing.length) fail(409, 'Close the existing shift on its original device first.');
        const stock = await inventory(ctx, input.locationId);
        const issued = new Map(input.units.map((l) => [l.skuId, l.quantity]));
        for (const line of input.units) requireAvailable(sku(stock, line.skuId), line.quantity);
        const { offers, taxBps } = await freezePrices(ctx, stock, 'counter');
        const catalog = Array.from(stock.values()).flatMap((item) => {
          const units =
            item.kind === 'bundle'
              ? Math.min(
                  ...item.components.map((part) =>
                    Math.floor((issued.get(part.skuId) ?? 0) / part.quantity),
                  ),
                )
              : (issued.get(item.id) ?? 0);
          if (!units) return [];
          return [
            {
              ...item,
              priceCents: offers.get(item.id)!.priceCents,
              onHand: item.kind === 'bundle' ? 0 : units,
              reserved: 0,
              available: units,
            },
          ];
        });
        const retailer = await one<{ name: string }>(ctx.tx, sql`SELECT name FROM retailers`);
        const snapshot: Shift = {
          ...input,
          id: key,
          location: at.name,
          cashier: ctx.member.name,
          retailer: retailer.name,
          openedAt: new Date().toISOString(),
          taxBps,
          offers: catalog,
        };
        const frozen = catalog.map((item) => offers.get(item.id));
        await ctx.tx
          .execute(sql`INSERT INTO register_shifts(id,location_id,member_id,device_digest,name,issued,frozen_prices)
     VALUES(${key},${at.id},${ctx.member.id},${device},${input.name},${JSON.stringify(snapshot)}::jsonb,${JSON.stringify(frozen)}::jsonb)`);
        for (const unit of input.units)
          await ctx.tx.execute(sql`INSERT INTO register_units(shift_id,sku_id,issued,remaining)
      VALUES(${key},${unit.skuId},${unit.quantity},${unit.quantity})`);
        await audit(ctx, 'Opened register', input.name);
        return snapshot;
      });
    });
  }

  @Post(':id/tickets')
  receive(@Req() req: Request, @Param('id') value: string, @Body() body: unknown) {
    return this.db.asMember(cookie(req), 'sell', async (ctx) => {
      const shiftId = id.parse(value),
        ticket = ticketInput.parse(body),
        device = proof(req);
      return once(ctx, req, 'register-ticket', { shiftId, ticket, device }, async (key) => {
        if (ticket.operationId !== key || ticket.shiftId !== shiftId)
          fail(409, 'Wrong receipt or shift.');
        const { issued, prices } = await loadShift(ctx, shiftId, device);
        const before = await progress(ctx, shiftId);
        let after: Progress;
        try {
          after = applyTicket(issued, before, ticket);
        } catch {
          fail(409, 'Check ticket sequence, issued prices, available units or payment limits.');
        }
        // Release exactly this ticket's quota, then use the same stock-posting path
        // as an online sale. Rollback restores both sides in case of failure.
        for (let i = 0; i < after.remaining.length; i++) {
          const unit = after.remaining[i]!;
          if (unit.quantity !== before.remaining[i]!.quantity)
            await ctx.tx.execute(sql`UPDATE register_units SET remaining=${unit.quantity}
       WHERE shift_id=${shiftId} AND sku_id=${unit.skuId}`);
        }
        const receipt = await checkout(ctx, key, {
          locationId: issued.locationId,
          items: ticket.items,
          quote: ticket.quote,
          tender: ticket.tender,
          delivery: 'counter',
          shippingCents: 0,
          channel: 'counter',
          frozen: { taxBps: issued.taxBps, offers: new Map(prices.map((p) => [p.id, p])) },
        });
        await ctx.tx.execute(sql`INSERT INTO register_tickets(shift_id,sequence,order_id,local_at)
      VALUES(${shiftId},${ticket.sequence},${key},${ticket.soldAt})`);
        return receipt;
      });
    });
  }

  @Post(':id/settle')
  settle(@Req() req: Request, @Param('id') value: string, @Body() body: unknown) {
    return this.db.asMember(cookie(req), 'refunds', async (ctx) => {
      const shiftId = id.parse(value),
        input = settleInput.parse(body);
      return once(ctx, req, 'register-settlement', { shiftId, input }, async (key) => {
        const o = await readOrder(ctx, input.orderId);
        const { decision } = input;
        if (o.shiftId !== shiftId) fail(404, 'Ticket not found.');
        const { state } = paidState(o);
        const replace = decision === 'replace-cash';
        if (state !== (replace ? 'declined' : 'pending'))
          fail(409, 'Payment status changed. Check the order.');
        await recordTender(
          ctx,
          key,
          o.locationId,
          o.id,
          decision === 'decline' ? 'decline' : 'capture',
          replace ? 'cash' : 'card',
          o.totalCents,
        );
        return { orderId: o.id, decision };
      });
    });
  }

  @Post(':id/close')
  close(@Req() req: Request, @Param('id') value: string, @Body() body: unknown) {
    return this.db.asMember(cookie(req), 'sell', async (ctx) => {
      const shiftId = id.parse(value),
        input = closeShift.parse(body),
        device = proof(req);
      return once(ctx, req, 'register-close', { shiftId, input, device }, async () => {
        const { issued } = await loadShift(ctx, shiftId, device);
        const server = await progress(ctx, shiftId);
        const counts = new Map(input.remaining.map((l) => [l.skuId, l.quantity]));
        if (
          server.sequence !== input.sequence ||
          counts.size !== server.remaining.length ||
          counts.size !== input.remaining.length ||
          server.remaining.some((l) => counts.get(l.skuId) !== l.quantity)
        )
          fail(409, 'Sync every receipt and reconcile unused stock before closing.');
        const drawer = (await shifts(ctx, issued.locationId)).find((s) => s.id === shiftId)!;
        if (drawer.outstanding)
          fail(409, 'Resolve pending or declined card payments in Orders before closing.');
        const expectedCents = drawer.expectedCents,
          countedCents = input.countedCents;
        await ctx.tx.execute(
          sql`UPDATE register_shifts SET closed_at=clock_timestamp(),counted_cents=${countedCents},expected_cents=${expectedCents} WHERE id=${shiftId}`,
        );
        await audit(ctx, 'Closed register', issued.name);
        return { id: shiftId, expectedCents, countedCents, varianceCents: countedCents - expectedCents };
      });
    });
  }
}
