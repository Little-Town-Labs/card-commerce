import { Body, Controller, Get, Param, Post, Query, Req } from '@nestjs/common';
import type { Request } from 'express';
import { isDeepStrictEqual } from 'node:util';
import { sql } from 'drizzle-orm';
import {
  decideJob,
  inboundEvent,
  retryInput,
  id,
  listingDraft,
  queueListing,
  type ListingDraft,
  type Preview,
} from '@card/contracts';
import { audit, Db, fail, one, type Context } from './db.js';
import { cookie } from './session.js';
import { expand, inventory, once, requireAvailable, sku } from './stock.js';
import { freezePrices } from './checkout.js';
import { summary, matching, awaitingSale } from './channel-data.js';
import { receive, retryEvent } from './channel-events.js';
import { offerExample } from './channel-adapters.js';
import { decide, enqueue } from './channel-jobs.js';

async function prepare(ctx: Context, input: ListingDraft) {
  const { locationId, marketplace, skuId, externalSku, version, quantity } = input;
  const stock = await inventory(ctx, locationId);
  const item = sku(stock, skuId);
  const matches = await matching(ctx, input);
  const current = matches[0];
  if (current) {
    if (
      matches.length > 1 ||
      current.locationId !== locationId ||
      current.skuId !== skuId ||
      current.externalSku !== externalSku
    )
      fail(409, 'This listing is already mapped. Use the original location, SKU and reference.');
    if (current.confirmed && !isDeepStrictEqual(input.profile, current.profile))
      fail(409, 'Withdraw this allocation before changing the marketplace details.');
    if (current.target !== null) fail(409, 'Resolve the outstanding update first.');
    if (await awaitingSale(ctx, current))
      fail(409, 'Reconcile the waiting purchase before changing this listing.');
  }
  if ((current?.version ?? 0) !== version)
    fail(409, 'This listing changed. Refresh and review it again.');
  const confirmed = current?.confirmed ?? 0;
  if (!quantity && !confirmed) fail(400, 'Choose a positive quantity for a new listing.');
  const held = Math.max(quantity, confirmed);
  const recipe = expand([{ skuId, quantity: 1 }], stock);
  const parts = recipe.map((line) => {
    const part = sku(stock, line.skuId);
    requireAvailable(part, (held - confirmed) * line.quantity);
    return { code: part.code, quantity: held * line.quantity };
  });
  const snapshot = (await freezePrices(ctx, stock, marketplace)).offers.get(skuId)!;
  const priceCents = snapshot.priceCents;
  if (quantity > 0 && !priceCents)
    fail(400, 'Set a positive marketplace price before listing this offer.');
  const title = item.name + (item.variant === 'Standard' ? '' : ' · ' + item.variant);
  const message = offerExample({ ...input, priceCents, title, collection: item.collection });
  const preview: Preview = {
    marketplace,
    priceCents,
    message,
    parts,
    held,
    available: item.available + confirmed,
  };
  return { current, snapshot, recipe, preview };
}
@Controller('channels')
export class Channels {
  constructor(private readonly db: Db) {}
  @Get()
  get(@Req() req: Request, @Query('locationId') value: string) {
    return this.db.asMember(cookie(req), 'channels', (ctx) => summary(ctx, id.parse(value)), false);
  }
  @Post('preview')
  preview(@Req() req: Request, @Body() body: unknown) {
    return this.db.asMember(
      cookie(req),
      'channels',
      async (ctx) => (await prepare(ctx, listingDraft.parse(body))).preview,
      false,
    );
  }
  @Post('events')
  accept(@Req() req: Request, @Body() body: unknown) {
    return this.db.asMember(cookie(req), 'channels', (ctx) => {
      const event = inboundEvent.parse(body);
      return once(ctx, req, 'channel-event', event, (key) => receive(ctx, key, event));
    });
  }
  @Post('events/:id/retry')
  retry(@Req() req: Request, @Param('id') value: string, @Body() body: unknown) {
    return this.db.asMember(cookie(req), 'channels', (ctx) => {
      const eventId = id.parse(value);
      const input = retryInput.parse(body);
      return once(ctx, req, 'channel-retry', { ...input, eventId }, (key) =>
        retryEvent(ctx, key, eventId, input.locationId, input.confirmNoSale),
      );
    });
  }
  @Post('decisions')
  decision(@Req() req: Request, @Body() body: unknown) {
    return this.db.asMember(cookie(req), 'channels', (ctx) => {
      const input = decideJob.parse(body);
      return once(ctx, req, 'channel-decision', input, (key) => decide(ctx, key, input));
    });
  }
  @Post('listings')
  queue(@Req() req: Request, @Body() body: unknown) {
    return this.db.asMember(cookie(req), 'channels', (ctx) => {
      const input = queueListing.parse(body);
      return once(ctx, req, 'channel-listing', input, async (key) => {
        const { current, snapshot, recipe, preview } = await prepare(ctx, input);
        if (snapshot.priceCents !== input.priceCents)
          fail(409, 'The channel price changed. Preview the listing again.');
        const { marketplace, skuId, quantity, externalSku, locationId } = input;
        const profile = JSON.stringify(input.profile);
        const listing = await one<{ id: string; version: number }>(
          ctx.tx,
          current
            ? sql`UPDATE channel_listings SET version=version+1,target=${quantity},profile=${profile}::jsonb
      WHERE id=${current.id} AND version=${input.version} AND target IS NULL RETURNING id,version`
            : sql`INSERT INTO channel_listings(marketplace,location_id,sku_id,external_sku,profile,target)
      VALUES(${marketplace},${locationId},${skuId},${externalSku},${profile}::jsonb,${quantity}) RETURNING id,version`,
        );
        if (!current)
          for (const { skuId, quantity } of recipe) {
            await ctx.tx.execute(
              sql`INSERT INTO channel_units(listing_id,sku_id,units) VALUES(${listing.id},${skuId},${quantity})`,
            );
          }
        const job = await enqueue(ctx, key, {
          kind: 'listing',
          marketplace,
          locationId,
          reference: externalSku,
          listingId: listing.id,
          target: quantity,
          proposal: snapshot,
          revision: listing.version,
          message: preview.message,
        });
        await audit(ctx, 'Queued marketplace offer', marketplace + ' · ' + externalSku);
        return { listing, job };
      });
    });
  }
}
