import { Body, Controller, Get, HttpException, Param, Post, Req } from '@nestjs/common';
import type { Request } from 'express';
import { sql } from 'drizzle-orm';
import {
  fulfillmentStatus,
  guestInput,
  id,
  orderQuantities,
  paidState,
  shopConfig,
  shopSlug,
  type GuestOrder,
  type Member,
  type Order,
  type Shop,
  type ShopConfig,
} from '@card/contracts';
import { Db, audit, digest, fail, one, rows, scope, type Context } from './db.js';
import { cookie, location } from './session.js';
import { inventory, once } from './stock.js';
import { checkout, freezePrices } from './checkout.js';
import { readOrder } from './order-data.js';

async function settings(ctx: Pick<Context, 'tx'>): Promise<ShopConfig | null> {
  return (
    (
      await rows<ShopConfig>(
        ctx.tx,
        sql`SELECT slug,name,theme,headline,location_id AS "locationId",version,
 shipping_cents AS "shippingCents",enabled,ARRAY(SELECT sku_id FROM shop_items ORDER BY sku_id) AS "skuIds" FROM shops`,
      )
    )[0] ?? null
  );
}
async function publish(ctx: Context, config: ShopConfig) {
  if (
    (
      await rows(
        ctx.tx,
        sql`SELECT 1 FROM catalog WHERE kind='single' AND id IN
  (SELECT value::uuid FROM jsonb_array_elements_text(${JSON.stringify(config.skuIds)}::jsonb)) LIMIT 1`,
      )
    ).length
  )
    fail(400, 'Singles are private inventory only.');
  const prev = await settings(ctx);
  if (config.version !== (prev?.version ?? 0))
    fail(409, 'Storefront changed. Reopen settings to edit the current version.');
  if (
    prev &&
    prev.slug !== config.slug &&
    (await rows(ctx.tx, sql`SELECT 1 FROM guest_orders LIMIT 1`)).length
  )
    fail(409, 'Keep the existing address so guests can find their orders.');
  await location(ctx, config.locationId);
  const actor = prev
    ? await one<{ id: string }>(ctx.tx, sql`SELECT actor_id AS id FROM shops`)
    : await one<{ id: string }>(
        ctx.tx,
        sql`INSERT INTO members(name,email,role,status,service_actor)
    VALUES('Web store','web-'||gen_random_uuid()||'@system.invalid','fulfillment','disabled',true) RETURNING id`,
      );
  await ctx.tx
    .execute(sql`INSERT INTO shops(slug,name,theme,headline,location_id,actor_id,shipping_cents,enabled,version)
    VALUES(${config.slug},${config.name},${config.theme},${config.headline},${config.locationId},${actor.id},${config.shippingCents},${config.enabled},${config.version + 1})
    ON CONFLICT(retailer_id) DO UPDATE SET slug=excluded.slug,name=excluded.name,theme=excluded.theme,headline=excluded.headline,
     location_id=excluded.location_id,shipping_cents=excluded.shipping_cents,enabled=excluded.enabled,version=excluded.version`);
  await ctx.tx.execute(sql`DELETE FROM shop_items`);
  if (config.skuIds.length)
    await ctx.tx.execute(
      sql`INSERT INTO shop_items(sku_id) SELECT value::uuid FROM jsonb_array_elements_text(${JSON.stringify(config.skuIds)}::jsonb)`,
    );
  await audit(ctx, config.enabled ? 'Opened local shop' : 'Disabled local shop', config.slug);
  return { version: config.version + 1 };
}

function guestProof(req: Request) {
  const value = req.header('x-order-proof');
  if (!value || !/^[a-f0-9]{64}$/.test(value)) fail(404, 'Order unavailable.');
  return digest(value);
}

export function guestSummary(order: Order): GuestOrder {
  if (order.checkout.delivery === 'counter') fail(404, 'Order unavailable.');
  const {
    id,
    createdAt: placedAt,
    totalCents,
    checkout: { delivery, shippingCents, taxCents },
  } = order;
  const lines = orderQuantities(order).map(
    ({ name, code, variant, quantity, priceCents, handed, staged, canceled, returned }) => ({
      name,
      code,
      variant,
      quantity,
      priceCents,
      handed,
      staged,
      canceled,
      returned,
    }),
  );
  const tracking = order.fulfillments.flatMap((e) =>
    e.tracking && e.carrier ? [{ carrier: e.carrier, tracking: e.tracking }] : [],
  );
  return {
    id,
    placedAt,
    totalCents,
    delivery,
    shippingCents,
    taxCents,
    refundedCents: paidState(order).refundedCents,
    status: fulfillmentStatus(order),
    lines,
    tracking,
  };
}

@Controller()
export class Storefront {
  constructor(private readonly db: Db) {}
  @Get('storefront')
  get(@Req() req: Request) {
    return this.db.asMember(
      cookie(req),
      'settings',
      async (ctx) => ({ config: await settings(ctx) }),
      false,
    );
  }
  @Post('storefront')
  set(@Req() req: Request, @Body() body: unknown) {
    return this.db.asMember(cookie(req), 'settings', (ctx) => {
      const config = shopConfig.parse(body);
      return once(ctx, req, 'storefront', config, () => publish(ctx, config));
    });
  }

  // A guest action never uses the staff session. Recheck the address after taking
  // the same retailer lock as the POS, including after a simultaneous change.
  private async shop<T>(
    value: string,
    write: boolean,
    run: (ctx: Context, site: ShopConfig) => Promise<T>,
  ) {
    const slug = shopSlug.parse(value);
    return this.db.transaction(
      async (tx) => {
        const { retailerId } = await one<{ retailerId: string | null }>(
          tx,
          sql`SELECT resolve_shop(${slug}) AS "retailerId"`,
        );
        if (!retailerId) fail(404, 'Shop unavailable.');
        await scope(tx, retailerId, write);
        const site = await settings({ tx });
        if (!site?.enabled || site.slug !== slug) fail(404, 'Shop unavailable.');
        const member = await one<Member>(
          tx,
          sql`SELECT m.id,m.name,m.email,m.role,m.status FROM members m
       JOIN shops s ON s.retailer_id=m.retailer_id AND s.actor_id=m.id
       WHERE m.service_actor AND m.status='disabled'`,
        );
        return run({ tx, member, identityId: '', token: '', retailerId }, site);
      },
      write
        ? { isolationLevel: 'read committed' }
        : { isolationLevel: 'repeatable read', accessMode: 'read only' },
    );
  }
  @Get('shops/:slug')
  catalog(@Param('slug') slug: string) {
    return this.shop(slug, false, async (ctx, site) => {
      const at = await location(ctx, site.locationId);
      const stock = await inventory(ctx, at.id);
      const { offers, taxBps } = await freezePrices(ctx, stock, 'web');
      const include = new Set(site.skuIds);
      const items = Array.from(stock.values())
        .filter((i) => include.has(i.id))
        .map(({ id, code, name, variant, kind, collection, art, available }) => ({
          id,
          code,
          name,
          variant,
          kind,
          collection,
          art,
          priceCents: offers.get(id)!.priceCents,
          inStock: available > 0,
        }));
      const { slug, name, theme, headline, shippingCents, version } = site;
      return {
        slug,
        name,
        theme,
        headline,
        shippingCents,
        version,
        taxBps,
        location: at.name,
        items,
      } satisfies Shop;
    });
  }
  @Post('shops/:slug/checkout')
  purchase(@Req() req: Request, @Param('slug') slug: string, @Body() body: unknown) {
    const input = guestInput.parse(body),
      verifier = guestProof(req);
    return this.shop(slug, true, async (ctx, site) => {
      try {
        return await once(ctx, req, 'guest-order', { input, verifier }, async (key) => {
          if (input.version !== site.version || input.items.some((i) => !site.skuIds.includes(i.skuId)))
            fail(409, 'The shop selection changed.');
          const paid = await checkout(ctx, key, {
            ...input,
            locationId: site.locationId,
            channel: 'web',
            tender: { method: 'card', simulation: 'approve' },
            shippingCents: input.delivery === 'shipping' ? site.shippingCents : 0,
            destination: input.destination ?? undefined,
          });
          if ('declined' in paid) fail(409, 'Test payment declined.');
          await ctx.tx.execute(
            sql`INSERT INTO guest_orders(order_id,verifier) VALUES(${key},${verifier})`,
          );
          return guestSummary(await readOrder(ctx, key));
        });
      } catch (e) {
        if (e instanceof HttpException && [400, 404, 409].includes(e.getStatus()))
          fail(
            409,
            'Availability, prices or checkout details changed. Review your basket and try again.',
          );
        throw e;
      }
    });
  }
  @Get('shops/:slug/orders/:id')
  receipt(@Req() req: Request, @Param('slug') slug: string, @Param('id') raw: string) {
    const orderId = id.parse(raw),
      verifier = guestProof(req);
    return this.shop(slug, false, async (ctx) => {
      await one(
        ctx.tx,
        sql`SELECT 1 FROM guest_orders WHERE order_id=${orderId} AND verifier=${verifier}`,
      );
      return guestSummary(await readOrder(ctx, orderId));
    });
  }
}
