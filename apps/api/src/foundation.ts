import { randomUUID } from 'node:crypto';
import { Body, Controller, Get, Param, Patch, Post, Query, Req, Res } from '@nestjs/common';
import type { Request, Response } from 'express';
import { sql } from 'drizzle-orm';
import { z } from 'zod';
import {
  can,
  changeMember,
  id,
  identity,
  invitation,
  locationInput,
  newRetailer,
  profiles,
  settings,
  type Member,
  type Named,
  type Workspace,
} from '@card/contracts';
import { Db, audit, fail, one, rows, scope, token, type Context, type Tx } from './db.js';

import { email as loginEmail, sendLink, verifyLink } from './neon-login.js';
import { location, cookie } from './session.js';
import { priceBook } from './pricing.js';
import { saleData, taxRate } from './order-data.js';
import { stockData } from './stock.js';
import { catalogData } from './catalog.js';
function sessionCookie(res: Response) {
  const preview = res.app.locals.preview === true;
  const options = {
    httpOnly: true,
    sameSite: 'strict',
    secure: preview,
    path: preview ? '/' : '/api',
  } as const;
  return { name: preview ? '__Host-card_preview' : 'card_demo', options };
}
async function issue(db: Db, tx: Tx, identityId: string) {
  const raw = token();
  await tx.execute(sql`DELETE FROM sessions WHERE valid_until<=clock_timestamp()`);
  await tx.execute(
    sql`INSERT INTO sessions(digest,identity_id) VALUES(${db.accessKey('session', raw)},${identityId})`,
  );
  return raw;
}
function enter(res: Response, raw: string) {
  const { name, options } = sessionCookie(res);
  res.cookie(name, raw, { ...options, maxAge: 12 * 60 * 60 * 1000 });
  return { ok: true };
}
async function end(ctx: Context) {
  await ctx.tx.execute(sql`DELETE FROM sessions WHERE digest=${ctx.token}`);
}
@Controller()
export class Foundation {
  constructor(private readonly db: Db) {}
  @Post('login/link')
  async link(@Body() body: unknown, @Res({ passthrough: true }) res: Response) {
    const target = this.db.preview;
    if (!target?.login) fail(404, 'Unavailable.');
    const login = target.login;
    const { email } = z.strictObject({ email: loginEmail }).parse(body);
    const allowed =
      email === login.address ||
      (await this.db.transaction(async (tx) => {
        await scope(tx, target.installation, false);
        return (
          (
            await rows(
              tx,
              sql`SELECT 1 FROM members WHERE lower(email)=${email} AND NOT service_actor AND role<>'owner'
        AND (status='active' OR (status='invited' AND invite_until>clock_timestamp()))`,
            )
          ).length === 1
        );
      }));
    if (allowed) {
      const value = await sendLink(login, email);
      if (value)
        res.cookie('__Host-card_challenge', value, {
          encode: String,
          httpOnly: true,
          secure: true,
          sameSite: 'lax',
          path: '/',
          maxAge: 900000,
        });
    }
    return { ok: true };
  }
  @Post('login/complete')
  async complete(@Body() body: unknown, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const target = this.db.preview;
    if (!target?.login) fail(404, 'Unavailable.');
    const { verifier } = z.strictObject({ verifier: z.string().min(1).max(4096) }).parse(body);
    const { owner, address } = await verifyLink(target.login, verifier, req.headers.cookie ?? '');
    const raw = await this.db.transaction(async (tx) => {
      await scope(tx, target.installation);
      const member = await one<Member & { identityId: string }>(
        tx,
        sql`
        SELECT id,identity_id AS "identityId",name,email,role,status FROM members
        WHERE NOT service_actor AND
        ((${owner} AND role='owner' AND status='active') OR
         (NOT ${owner} AND role<>'owner' AND lower(email)=${address} AND
         (status='active' OR (status='invited' AND invite_until>clock_timestamp()))))
        FOR UPDATE`,
        'Membership unavailable.',
      );
      if (member.status === 'invited')
        await tx.execute(
          sql`UPDATE members SET status='active',invite_hash=NULL,invite_until=NULL WHERE id=${member.id}`,
        );
      await audit(
        { tx, member, identityId: member.identityId, retailerId: target.installation, token: '' },
        'Signed in with Neon Auth',
        member.name,
      );
      return issue(this.db, tx, member.identityId);
    });
    res.clearCookie('__Host-card_challenge', { secure: true, path: '/' });
    return enter(res, raw);
  }
  @Get('health') async health() {
    await this.db.check();
    return { status: 'ready', mode: this.db.preview ? 'preview' : 'synthetic' };
  }
  @Post('demo/session')
  async demo(@Body() body: unknown, @Res({ passthrough: true }) res: Response) {
    if (this.db.preview) fail(404, 'Record not found.');
    const { profile } = identity.parse(body);
    const raw = await this.db.transaction(async (tx) => {
      const tenant =
        profile === 'second'
          ? '10000000-0000-4000-8000-000000000002'
          : '10000000-0000-4000-8000-000000000001';
      const subject = '30000000-0000-4000-8000-00000000000' + (profiles.indexOf(profile) + 1);
      await scope(tx, tenant);
      await one(
        tx,
        sql`SELECT id FROM members WHERE identity_id=${subject} AND status='active'`,
        'Demo profile unavailable.',
      );
      return issue(this.db, tx, subject);
    });
    return enter(res, raw);
  }
  @Post('session/end')
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    await this.db.asMember(cookie(req), null, end);
    const { name, options } = sessionCookie(res);
    res.clearCookie(name, options);
    return { ok: true };
  }
  @Post('session/switch')
  async switch(@Req() req: Request, @Body() body: unknown, @Res({ passthrough: true }) res: Response) {
    const { retailerId } = z.strictObject({ retailerId: id }).parse(body);
    const raw = await this.db.asMember(cookie(req), null, async (ctx) => {
      const { tx } = ctx;
      const stores = await rows<Named>(tx, sql`SELECT * FROM my_retailers(${ctx.token})`);
      if (!stores.some((x) => x.id === retailerId))
        fail(403, 'You do not have access to that retailer.');
      await end(ctx);
      // Switching changes session routing only. The next request rechecks membership.
      await scope(tx, retailerId, false);
      return issue(this.db, tx, ctx.identityId);
    });
    return enter(res, raw);
  }
  @Get('workspace')
  async workspace(@Req() req: Request, @Query('locationId') locationId?: string) {
    return this.db.asMember(
      cookie(req),
      null,
      async (ctx) => {
        const { tx, member } = ctx;
        const retailer = await one<Workspace['retailer']>(
          tx,
          sql`SELECT retailer_id AS id,name,timezone,currency FROM retailers`,
        );
        const retailers = await rows<Named>(tx, sql`SELECT * FROM my_retailers(${ctx.token})`);
        const locations = await rows<Named>(tx, sql`SELECT id,name FROM locations ORDER BY name,id`);
        const selected = locationId === undefined ? locations[0]?.id : id.parse(locationId);
        if (!selected || !locations.some((l) => l.id === selected)) fail(404, 'Location not found.');
        const members =
          member.role === 'owner'
            ? await rows<Member>(
                tx,
                sql`SELECT id,name,email,role,status FROM members WHERE NOT service_actor ORDER BY role='owner' DESC,name`,
              )
            : [];
        const activity =
          member.role === 'owner'
            ? await rows<Workspace['activity'][number]>(
                tx,
                sql`
    SELECT a.id,m.name AS actor,a.action,a.subject,a.created_at AS "createdAt"
    FROM activity a JOIN members m ON m.retailer_id=a.retailer_id AND m.id=a.member_id ORDER BY a.id DESC LIMIT 60`,
              )
            : [];
        const items = (await catalogData(ctx, selected)).filter(
          (i) => i.kind !== 'single' || can(member.role, 'catalog'),
        );
        const stock = await stockData(ctx, selected);
        const receipts = await saleData(ctx, selected);
        const book = await priceBook(ctx, items);
        return {
          taxBps: await taxRate(ctx),
          counterCents: Object.fromEntries(items.map((x) => [x.id, book[x.id]!.selling.counter])),
          receipts,
          ...stock,
          items,
          retailer,
          retailers,
          locations,
          locationId: selected,
          member,
          members,
          activity,
        } satisfies Workspace;
      },
      false,
    );
  }
  @Post('retailers')
  async create(@Req() req: Request, @Body() body: unknown, @Res({ passthrough: true }) res: Response) {
    const raw = await this.db.asMember(cookie(req), 'settings', async (ctx) => {
      const { tx, identityId, member } = ctx;
      const input = newRetailer.parse(body),
        retailerId = randomUUID();
      await end(ctx);
      await scope(tx, retailerId);
      await tx.execute(
        sql`INSERT INTO retailers(name,timezone) VALUES(${input.name},${input.timezone})`,
      );
      const owner = await one<Member>(
        tx,
        sql`INSERT INTO members(identity_id,name,email,role) VALUES(${identityId},${member.name},${member.email},'owner') RETURNING id,name,email,role,status`,
      );
      await tx.execute(sql`INSERT INTO locations(name) VALUES(${input.location})`);
      await audit({ ...ctx, member: owner, retailerId }, 'Created retailer', input.name);
      return issue(this.db, tx, identityId);
    });
    return enter(res, raw);
  }
  @Patch('retailer')
  async settings(@Req() req: Request, @Body() body: unknown) {
    return this.db.asMember(cookie(req), 'settings', async (ctx) => {
      const input = settings.parse(body);
      await ctx.tx.execute(sql`UPDATE retailers SET name=${input.name},timezone=${input.timezone}`);
      await audit(ctx, 'Updated settings', input.name);
      return { ok: true };
    });
  }
  @Post('locations')
  addLocation(@Req() req: Request, @Body() body: unknown) {
    return this.db.asMember(cookie(req), 'locations', async (ctx) => {
      const { name } = locationInput.parse(body);
      const result = await one<Named>(
        ctx.tx,
        sql`INSERT INTO locations(name) VALUES(${name}) RETURNING id,name`,
      );
      await audit(ctx, 'Added location', name);
      return result;
    });
  }
  @Patch('locations/:id')
  rename(@Req() req: Request, @Param('id') key: string, @Body() body: unknown) {
    return this.db.asMember(cookie(req), 'locations', async (ctx) => {
      const { name } = locationInput.parse(body);
      const previous = await location(ctx, id.parse(key));
      await ctx.tx.execute(sql`UPDATE locations SET name=${name} WHERE id=${previous.id}`);
      await audit(ctx, 'Renamed location', previous.name + ' → ' + name);
      return { ok: true };
    });
  }
  @Post('invitations')
  invite(@Req() req: Request, @Body() body: unknown) {
    return this.db.asMember(cookie(req), 'team', async (ctx) => {
      const { name, email, role } = invitation.parse(body);
      const secret = token();
      await ctx.tx.execute(sql`INSERT INTO members(name,email,role,status,invite_hash,invite_until)
    VALUES(${name},${email},${role},'invited',${this.db.accessKey('staff', secret)},clock_timestamp()+interval '1 day')`);
      await audit(ctx, 'Invited ' + role, name);
      return this.db.preview?.login ? { ok: true } : { code: ctx.retailerId + '.' + secret };
    });
  }
  @Post('members/:id/reentry')
  reentry(@Req() req: Request, @Param('id') key: string, @Body() body: unknown) {
    if (this.db.preview?.login) fail(404, 'Unavailable.');
    return this.db.asMember(cookie(req), 'team', async (ctx) => {
      z.strictObject({}).parse(body);
      const secret = token();
      const target = await one<{ name: string }>(
        ctx.tx,
        sql`UPDATE members
       SET reentry_hash=${this.db.accessKey('staff', secret)},reentry_until=clock_timestamp()+interval '15 minutes'
       WHERE id=${id.parse(key)} AND status='active' AND role<>'owner'
       RETURNING name`,
      );
      await audit(
        ctx,
        this.db.preview ? 'Issued preview return code' : 'Issued local return code',
        target.name,
      );
      return this.db.preview?.login ? { ok: true } : { code: ctx.retailerId + '.' + secret };
    });
  }
  @Post('invitations/accept')
  async accept(@Body() body: unknown, @Res({ passthrough: true }) res: Response) {
    if (this.db.preview?.login) fail(404, 'Unavailable.');
    const input = z
      .strictObject({ code: z.string().regex(/^(?:owner\.)?[0-9a-f-]{36}\.[0-9a-f]{64}$/) })
      .parse(body);
    const owner = input.code.startsWith('owner.');
    if (owner && !this.db.preview) fail(404, 'Invitation unavailable or expired.');
    const code = owner ? input.code.slice(6) : input.code;
    const raw = await this.db.transaction(async (tx) => {
      const tenant = id.parse(code.slice(0, 36));
      await scope(tx, tenant);
      const secret = this.db.accessKey(owner ? 'owner' : 'staff', code.slice(37));
      if (owner) {
        const member = await one<Member & { identityId: string }>(
          tx,
          sql`
          WITH consumed AS (
            DELETE FROM preview.owner_entry
            WHERE digest=${secret} AND valid_until>clock_timestamp()
            RETURNING member_id
          )
          SELECT id, identity_id AS "identityId", name,email,role,status
          FROM members JOIN consumed ON members.id=consumed.member_id
          WHERE role='owner' AND status='active' AND NOT service_actor`,
          'Invitation unavailable or expired.',
        );
        await audit(
          { tx, member, identityId: member.identityId, retailerId: tenant, token: '' },
          'Opened private preview',
          member.name,
        );
        return issue(this.db, tx, member.identityId);
      }
      const member = await one<Member & { identityId: string; joining: boolean }>(
        tx,
        sql`WITH target AS (
         SELECT id,status='invited' AS joining FROM members
         WHERE (status='invited' AND invite_hash=${secret} AND invite_until>clock_timestamp())
            OR (status='active' AND role<>'owner' AND reentry_hash=${secret} AND reentry_until>clock_timestamp())
        )
        UPDATE members m SET status='active',invite_hash=NULL,invite_until=NULL,reentry_hash=NULL,reentry_until=NULL
        FROM target WHERE m.id=target.id
        RETURNING m.id,identity_id AS "identityId",name,email,role,status,target.joining`,
        'Invitation unavailable or expired.',
      );
      await audit(
        { tx, member, identityId: member.identityId, retailerId: tenant, token: '' },
        member.joining
          ? 'Joined team'
          : this.db.preview
            ? 'Resumed preview access'
            : 'Resumed local access',
        member.name,
      );
      return issue(this.db, tx, member.identityId);
    });
    return enter(res, raw);
  }
  @Patch('members/:id')
  change(@Req() req: Request, @Param('id') key: string, @Body() body: unknown) {
    return this.db.asMember(cookie(req), 'team', async (ctx) => {
      const input = changeMember.parse(body);
      const target = await one<Member>(
        ctx.tx,
        sql`SELECT id,name,status,role FROM members WHERE id=${id.parse(key)}`,
      );
      if (target.role === 'owner' || target.status === 'disabled')
        fail(409, 'This membership cannot be changed.');
      if ('role' in input) {
        await ctx.tx.execute(sql`UPDATE members SET role=${input.role} WHERE id=${target.id}`);
        await audit(ctx, 'Changed role to ' + input.role, target.name);
      } else {
        await ctx.tx.execute(
          sql`UPDATE members SET status='disabled',invite_hash=NULL,invite_until=NULL,reentry_hash=NULL,reentry_until=NULL WHERE id=${target.id}`,
        );
        await audit(ctx, 'Disabled access', target.name);
      }
      return { ok: true };
    });
  }
}
