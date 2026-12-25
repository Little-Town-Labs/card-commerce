import { references } from './card-data.js';
import {
  artwork,
  artworkQuery,
  market,
  searchInput,
  linked,
  changeLink,
  linkChange,
} from './live-catalog.js';
import { liveKey } from '@card/contracts';
import { Query, Get, Body, Controller, Param, Patch, Post, Req } from '@nestjs/common';
import type { Request } from 'express';
import { sql } from 'drizzle-orm';
import type { z } from 'zod';
import {
  capacity,
  id,
  productInput,
  variantInput,
  editSkuInput,
  type Kind,
  type Sku,
} from '@card/contracts';
import { Db, one, rows, audit, fail, type Context } from './db.js';
import { cookie } from './session.js';
type Variant = z.infer<typeof variantInput>;

export async function withCatalogPlan<T>(tx: Context['tx'], read: () => Promise<T>): Promise<T> {
  // The first full read after an import can precede ANALYZE. A new tenant may
  // be estimated at one row, causing one entire code scan for every SKU.
  // Restrict the planner preference to this bulk projection. Point lookups
  // keep their normal plans. Failed queries roll back the local setting.
  const previous = await one<{ value: string; jit: string }>(
    tx,
    sql`SELECT current_setting('enable_nestloop') AS value,current_setting('jit') AS jit`,
  );
  // The mandatory location × SKU cross join in an export cannot avoid a
  // nested loop. Its planner penalty can trigger costly JIT even for an empty store.
  await tx.execute(sql`SELECT set_config('enable_nestloop','off',true),set_config('jit','off',true)`);
  const result = await read();
  await tx.execute(
    sql`SELECT set_config('enable_nestloop',${previous.value},true),set_config('jit',${previous.jit},true)`,
  );
  return result;
}

export async function catalogData({ tx }: Context, locationId: string) {
  const items = await withCatalogPlan(tx, () =>
    rows<Sku>(
      tx,
      sql`WITH reserved AS (
 SELECT sku_id,sum(quantity)::int AS units FROM stock_reservations
 WHERE location_id=${locationId} GROUP BY sku_id),
 recipes AS (SELECT offer_id,jsonb_agg(jsonb_build_object('skuId',sku_id,'quantity',quantity) ORDER BY sku_id) AS parts FROM components GROUP BY offer_id)
 SELECT c.id,c."productId",c.name,c.collection,c.kind,c.variant,c.art,c.code,c.barcode,c."priceCents",
 coalesce(recipes.parts,'[]'::jsonb) AS components,CASE WHEN p.parent_id IS NOT NULL THEN jsonb_build_object('skuId',p.child_id,'quantity',p.units) END AS "opensTo",
 coalesce(b.on_hand,0) AS "onHand",coalesce(r.units,0) AS reserved,coalesce(b.on_hand,0)-coalesce(r.units,0) AS available
 FROM catalog c LEFT JOIN balances b ON b.retailer_id=c.retailer_id AND b.sku_id=c.id AND b.location_id=${locationId}
 LEFT JOIN recipes ON recipes.offer_id=c.id LEFT JOIN packaging p ON p.parent_id=c.id AND p.retailer_id=c.retailer_id
 LEFT JOIN reserved r ON r.sku_id=c.id ORDER BY c.created_at DESC,c.id`,
    ),
  );
  const map = new Map(items.map((item) => [item.id, item]));
  for (const item of items) if (item.kind === 'bundle') item.available = capacity(item.components, map);
  return items;
}
async function codes({ tx }: Context, key: string, input: Variant) {
  await tx.execute(sql`INSERT INTO sku_codes(sku_id,code,barcode) VALUES(${key},${input.code},false)`);
  if (input.barcode)
    await tx.execute(
      sql`INSERT INTO sku_codes(sku_id,code,barcode) VALUES(${key},${input.barcode},true)`,
    );
}
export async function addSku(ctx: Context, productId: string, input: Variant) {
  const sku = await one<{ id: string }>(
    ctx.tx,
    sql`INSERT INTO skus(product_id,variant,art,price_cents)
 VALUES(${productId},${input.variant},${input.art},${input.priceCents}) RETURNING id`,
  );
  await codes(ctx, sku.id, input);
  await audit(ctx, 'Added SKU', input.code);
  return { id: sku.id, productId };
}
export async function createProduct(ctx: Context, input: z.infer<typeof editSkuInput> & { kind: Kind }) {
  const product = await one<{ id: string }>(
    ctx.tx,
    sql`INSERT INTO products(name,collection,kind) VALUES(${input.name},${input.collection},${input.kind}) RETURNING id`,
  );
  return addSku(ctx, product.id, input);
}

@Controller()
export class Catalog {
  constructor(private readonly db: Db) {}
  @Get('card-data')
  async cardData(@Req() req: Request) {
    await this.db.asMember(cookie(req), 'catalog', async () => undefined, false);
    try {
      return await references();
    } catch {
      fail(503, 'Card Data unavailable. Enter product details manually.');
    }
  }
  @Get('card-data/artwork')
  art(@Req() req: Request, @Query() query: unknown) {
    return this.db.asMember(
      cookie(req),
      'catalog',
      (ctx) => artwork(ctx, artworkQuery.parse(query).ids),
      false,
    );
  }
  @Get('card-data/live')
  live(@Req() req: Request, @Query() query: unknown) {
    return this.db.asMember(
      cookie(req),
      'catalog',
      (ctx) => market(ctx, searchInput.parse(query)),
      false,
    );
  }
  @Get('skus/:id/reference')
  lookup(@Req() req: Request, @Param('id') key: string) {
    return this.db.asMember(cookie(req), 'catalog', (ctx) => linked(ctx, id.parse(key)), false);
  }
  @Post('skus/:id/reference')
  link(@Req() req: Request, @Param('id') key: string, @Body() body: unknown) {
    return this.db.asMember(cookie(req), 'catalog', (ctx) =>
      changeLink(ctx, id.parse(key), linkChange.parse(body)),
    );
  }
  @Post('products')
  create(@Req() req: Request, @Body() body: unknown) {
    return this.db.asMember(cookie(req), 'catalog', async (ctx) => {
      const { reference, ...input } = productInput.extend({ reference: liveKey.optional() }).parse(body);
      const created = await createProduct(ctx, input);
      if (reference) await changeLink(ctx, created.id, { action: 'attach', key: reference });
      return created;
    });
  }
  @Post('products/:id/variants')
  variant(@Req() req: Request, @Param('id') key: string, @Body() body: unknown) {
    return this.db.asMember(cookie(req), 'catalog', async (ctx) => {
      const product = await one<{ id: string; kind: Kind }>(
        ctx.tx,
        sql`SELECT id,kind FROM products WHERE id=${id.parse(key)}`,
      );
      if (product.kind === 'bundle') fail(409, 'Create a new bundle to change components.');
      return addSku(ctx, product.id, variantInput.parse(body));
    });
  }
  @Patch('skus/:id')
  update(@Req() req: Request, @Param('id') key: string, @Body() body: unknown) {
    return this.db.asMember(cookie(req), 'catalog', async (ctx) => {
      const input = editSkuInput.parse(body);
      const sku = await one<{ id: string; product_id: string }>(
        ctx.tx,
        sql`UPDATE skus SET variant=${input.variant},art=${input.art},
    price_cents=${input.priceCents} WHERE id=${id.parse(key)} RETURNING id,product_id`,
      );
      await ctx.tx.execute(
        sql`UPDATE products SET name=${input.name},collection=${input.collection} WHERE id=${sku.product_id}`,
      );
      await ctx.tx.execute(sql`DELETE FROM sku_codes WHERE sku_id=${sku.id}`);
      await codes(ctx, sku.id, input);
      await audit(ctx, 'Updated SKU', input.code);
      return { id: sku.id, productId: sku.product_id };
    });
  }
}
