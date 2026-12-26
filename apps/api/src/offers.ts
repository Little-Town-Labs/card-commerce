import { Body, Controller, Post, Req } from '@nestjs/common';
import type { Request } from 'express';
import { sql } from 'drizzle-orm';
import { bundleInput, openInput, packageInput } from '@card/contracts';
import { Db, audit, fail, one, rows } from './db.js';
import { cookie } from './session.js';
import { createProduct } from './catalog.js';
import { inventory, move, once, sku } from './stock.js';

@Controller()
export class Offers {
  constructor(private readonly db: Db) {}
  @Post('packaging')
  packaging(@Req() req: Request, @Body() body: unknown) {
    return this.db.asMember(cookie(req), 'catalog', async (ctx) => {
      const { parentId, childId, units } = packageInput.parse(body);
      if (parentId === childId) fail(400, 'Choose two different SKUs.');
      const parent = await one<{ kind: string; code: string }>(
        ctx.tx,
        sql`SELECT kind,code FROM catalog WHERE id=${parentId}`,
      );
      const child = await one<{ kind: string; code: string }>(
        ctx.tx,
        sql`SELECT kind,code FROM catalog WHERE id=${childId}`,
      );
      if (!['case', 'box'].includes(parent.kind) || ['bundle', 'single'].includes(child.kind))
        fail(400, 'Open only a sealed case or box into physical units.');
      const cycle = await rows(
        ctx.tx,
        sql`WITH RECURSIVE contents(id) AS (
     SELECT ${childId}::uuid UNION SELECT p.child_id FROM packaging p JOIN contents c ON p.parent_id=c.id
    ) SELECT id FROM contents WHERE id=${parentId}`,
      );
      if (cycle.length) fail(409, 'This definition would create an opening cycle.');
      await ctx.tx.execute(
        sql`INSERT INTO packaging(parent_id,child_id,units) VALUES(${parentId},${childId},${units})`,
      );
      await audit(ctx, 'Defined packaging', parent.code + ' → ' + units + ' × ' + child.code);
      return { parentId, childId, units };
    });
  }
  @Post('openings')
  open(@Req() req: Request, @Body() body: unknown) {
    return this.db.asMember(cookie(req), 'stock', (ctx) => {
      const input = openInput.parse(body);
      return once(ctx, req, 'open', input, async (key) => {
        const { parentId, locationId, quantity } = input;
        const items = await inventory(ctx, locationId);
        const parent = sku(items, parentId);
        if (!parent.opensTo) fail(409, 'Define the contents of this package first.');
        const child = sku(items, parent.opensTo.skuId);
        const units = quantity * parent.opensTo.quantity;
        await move(ctx, key, locationId, parent, -quantity, 'open', 'Opened into ' + child.code);
        await move(ctx, key, locationId, child, units, 'open', 'From ' + parent.code);
        return { operationId: key, units };
      });
    });
  }
  @Post('bundles')
  bundle(@Req() req: Request, @Body() body: unknown) {
    return this.db.asMember(cookie(req), 'catalog', async (ctx) => {
      const { components, ...details } = bundleInput.parse(body);
      const ids = components.map((c) => c.skuId);
      if (new Set(ids).size !== ids.length) fail(400, 'Combine repeated components into one quantity.');
      const parts = await rows<{ kind: string }>(
        ctx.tx,
        sql`SELECT kind FROM catalog WHERE id IN (${sql.join(
          ids.map((k) => sql`${k}`),
          sql`,`,
        )})`,
      );
      if (parts.length !== ids.length) fail(404, 'Component not found.');
      if (parts.some((p) => ['bundle', 'single'].includes(p.kind)))
        fail(400, 'Bundles can only contain physical products.');
      const created = await createProduct(ctx, { ...details, kind: 'bundle' });
      for (const part of components)
        await ctx.tx.execute(sql`INSERT INTO components(offer_id,sku_id,quantity)
    VALUES(${created.id},${part.skuId},${part.quantity})`);
      return created;
    });
  }
}
