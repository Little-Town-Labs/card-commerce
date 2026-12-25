import { isDeepStrictEqual } from 'node:util';
import { Body, Controller, Get, Query, Post, Req } from '@nestjs/common';
import type { Request } from 'express';
import { sql } from 'drizzle-orm';
import { move, once } from './stock.js';
import {
  applyImport,
  id,
  importPreview,
  importReview,
  productInput,
  type ReviewedImport,
  type CommittedImport,
  type Choice,
} from '@card/contracts';
import { Db, fail, audit, one, rows, type Context } from './db.js';
import { cookie, location } from './session.js';
import { preflight, selectItems } from './import-plan.js';

import { createProduct, addSku } from './catalog.js';

async function apply(ctx: Context, key: string, reviewId: string, locationId: string) {
  const approved = await one<ReviewedImport & { decisions: Choice[] }>(
    ctx.tx,
    sql`
 SELECT observations AS rows,decisions,items FROM import_reviews
 WHERE id=${reviewId} AND location_id=${locationId} AND member_id=${ctx.member.id}`,
  );
  const summary = await preflight(ctx, { locationId, rows: approved.rows });
  const items = selectItems(summary, approved.decisions);
  if (!isDeepStrictEqual(items, approved.items)) fail(409, 'The proposal changed. Run a new preview.');
  await ctx.tx.execute(sql`INSERT INTO import_batches(id,review_id,location_id,member_id)
 VALUES(${key},${reviewId},${locationId},${ctx.member.id})`);
  const families = new Map<string, string>();
  for (const item of items) {
    const { name, collection, code, barcode, variant, priceCents, kind, productKey } = item;
    const entry = productInput.parse({
      name,
      collection,
      code,
      barcode,
      variant,
      priceCents,
      kind,
      art: 'Violet',
    });
    const family = families.get(productKey);
    const added = family ? await addSku(ctx, family, entry) : await createProduct(ctx, entry);
    if (!family) {
      families.set(productKey, added.productId);
      await ctx.tx.execute(sql`INSERT INTO import_products(batch_id,product_key,product_id)
     VALUES(${key},${productKey},${added.productId})`);
    }
    if (item.quantity)
      await move(
        ctx,
        key,
        locationId,
        {
          ...entry,
          id: added.id,
          productId: added.productId,
          components: [],
          opensTo: null,
          onHand: 0,
          reserved: 0,
          available: 0,
        },
        item.quantity,
        'receive',
        'Opening stock · ' + item.source + ' · ' + item.sourceId,
      );
    for (const row of approved.rows.filter((r) => r.code === code))
      await ctx.tx.execute(sql`INSERT INTO import_links(batch_id,source,source_id,sku_id,original_code)
     VALUES(${key},${row.source},${row.sourceId},${added.id},${code})`);
  }
  await audit(ctx, 'Imported opening stock', key);
  return { id: key, locationId, reviewId };
}

@Controller('imports')
export class Imports {
  constructor(private readonly db: Db) {}
  @Get()
  history(@Req() req: Request, @Query('locationId') value: string) {
    return this.db.asMember(
      cookie(req),
      'settings',
      async (ctx) => {
        const at = await location(ctx, id.parse(value));
        return rows<CommittedImport>(
          ctx.tx,
          sql`SELECT b.id,b.review_id AS "reviewId",b.location_id AS "locationId",
       b.applied_at AS "appliedAt",m.name AS actor,r.items,r.observations AS rows
       FROM import_batches b JOIN import_reviews r ON r.retailer_id=b.retailer_id AND r.id=b.review_id
       JOIN members m ON m.retailer_id=b.retailer_id AND m.id=b.member_id
       WHERE b.location_id=${at.id} ORDER BY b.applied_at DESC`,
        );
      },
      false,
    );
  }
  @Post('apply')
  apply(@Req() req: Request, @Body() body: unknown) {
    return this.db.asMember(cookie(req), 'settings', (ctx) => {
      const input = applyImport.parse(body);
      return once(ctx, req, 'apply-import', input, (key) =>
        apply(ctx, key, input.reviewId, input.locationId),
      );
    });
  }
  @Post('review')
  review(@Req() req: Request, @Body() body: unknown) {
    return this.db.asMember(cookie(req), 'settings', (ctx) => {
      const input = importReview.parse(body);
      return once(ctx, req, 'review-import', input, async (key): Promise<ReviewedImport> => {
        const result = await preflight(ctx, input);
        if (result.preview !== input.preview)
          fail(409, 'The input or location changed. Run the preview again.');
        const items = selectItems(result, input.choices);
        await ctx.tx
          .execute(sql`INSERT INTO import_reviews(id,location_id,member_id,observations,decisions,items)
        VALUES(${key},${input.locationId},${ctx.member.id},${JSON.stringify(input.rows)}::jsonb,${JSON.stringify(input.choices)}::jsonb,${JSON.stringify(items)}::jsonb)`);
        return { reviewId: key, locationId: input.locationId, rows: input.rows, items };
      });
    });
  }
  @Post('preview')
  preview(@Req() req: Request, @Body() body: unknown) {
    return this.db.asMember(
      cookie(req),
      'settings',
      (ctx) => preflight(ctx, importPreview.parse(body)),
      false,
    );
  }
}
