import { createHash, randomBytes } from 'node:crypto';
import { lstatSync } from 'node:fs';
import { HttpException, OnModuleDestroy } from '@nestjs/common';
import pg from 'pg';
import { previewRevision, type PreviewConfig } from './preview-config.js';
import { sql, type SQL } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import { can, type Member, type Permission } from '@card/contracts';

type Database = ReturnType<typeof drizzle>;
export type Tx = Parameters<Parameters<Database['transaction']>[0]>[0];
export type Context = { tx: Tx; member: Member; identityId: string; retailerId: string; token: string };
export function fail(status: number, message: string): never {
  throw new HttpException(message, status);
}
export const token = () => randomBytes(32).toString('hex');
export const digest = (value: string) => createHash('sha256').update(value).digest('hex');
export async function rows<T>(tx: Tx, query: SQL): Promise<T[]> {
  return (await tx.execute(query)).rows as T[];
}
export async function one<T>(tx: Tx, query: SQL, message = 'Record not found.'): Promise<T> {
  const row = (await rows<T>(tx, query))[0];
  if (!row) fail(404, message);
  return row;
}
export async function scope(tx: Tx, retailerId: string, write = true) {
  if (write)
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtextextended(${retailerId}::uuid::text,0))`);
  await tx.execute(
    sql`SELECT set_config('card.retailer',${retailerId}::uuid::text,true),set_config('card.decision_time',clock_timestamp()::text,true)`,
  );
}
export function requirePermission(ctx: Context, permission: Permission) {
  if (!can(ctx.member.role, permission)) fail(403, 'Your role cannot perform this action.');
}
export async function audit(ctx: Context, action: string, subject: string) {
  await ctx.tx.execute(
    sql`INSERT INTO activity(member_id,action,subject) VALUES(${ctx.member.id},${action},${subject})`,
  );
}
function localPool(): pg.PoolConfig {
  const socket = process.env.CARD_SOCKET;
  if (
    ((process.env.VERCEL !== undefined || process.env.VERCEL_ENV !== undefined) &&
      process.env.VERCEL_ENV !== 'development') ||
    process.env.VERCEL_DEPLOYMENT_ID !== undefined ||
    process.env.CARD_PREVIEW_DATABASE_URL !== undefined ||
    process.env.CARD_LOCAL !== 'synthetic' ||
    !socket ||
    !/^\/tmp\/card-pg-[A-Za-z0-9]{6}\/socket$/.test(socket)
  )
    throw Error('A private local demo socket is required.');
  const stat = lstatSync(socket);
  if (!stat.isDirectory() || stat.uid !== process.getuid!() || (stat.mode & 0o077) !== 0)
    throw Error('Database socket is not private.');
  return {
    host: socket,
    port: 5432,
    user: 'card_app',
    database: 'postgres',
    ssl: false,
    max: 12,
    statement_timeout: 8000,
    connectionTimeoutMillis: 4000,
  };
}

export class Db implements OnModuleDestroy {
  private readonly pool: pg.Pool;
  private readonly db: Database;
  readonly preview?: Omit<PreviewConfig, 'pool'>;

  constructor(config?: PreviewConfig) {
    if (config) {
      const { host, project, installation, login } = config;
      this.preview = { host, project, installation, login };
    }
    this.pool = new pg.Pool(config?.pool ?? localPool());
    this.pool.on('error', () => console.error('Database connection interrupted.'));
    this.db = drizzle(this.pool);
  }
  async onModuleDestroy() {
    if (!this.pool.ending) await this.pool.end();
  }

  accessKey(kind: 'owner' | 'staff' | 'session', secret: string) {
    return digest(this.preview ? kind + ':' + this.preview.host + ':' + secret : secret);
  }

  // Every identity, shop and mutation path checks the transaction's actual
  // database before tenant lookup, including after a pool reconnect.
  async transaction<T>(run: (tx: Tx) => Promise<T>, options?: Parameters<Database['transaction']>[1]) {
    const target = this.preview;
    if (!target) return this.db.transaction(run, options);
    let ready = false;
    try {
      return await this.db.transaction(async (tx) => {
        await tx.execute(sql`SELECT set_config('statement_timeout','8000',true),
          set_config('search_path','pg_catalog, public',true)`);
        const [match] = await rows(
          tx,
          sql`
          SELECT 1 FROM preview.installation i, pg_roles r
          WHERE current_database()='card_preview' AND current_user='card_app'
            AND session_user=current_user AND r.rolname=current_user AND r.rolcanlogin
            AND NOT (r.rolsuper OR r.rolbypassrls OR r.rolcreatedb OR r.rolcreaterole
              OR r.rolreplication OR r.rolinherit)
            AND NOT EXISTS (SELECT FROM pg_auth_members WHERE member=r.oid)
            AND NOT has_schema_privilege('public','CREATE')
            AND NOT has_schema_privilege('preview','CREATE')
            AND NOT has_database_privilege(current_database(),'CREATE')
            AND NOT has_table_privilege('preview.installation','INSERT,UPDATE,DELETE,TRUNCATE')
            AND NOT has_table_privilege('preview.owner_entry','INSERT,UPDATE,TRUNCATE')
            AND NOT EXISTS (
              SELECT FROM pg_class t WHERE t.relnamespace='public'::regnamespace
              AND t.relkind IN ('r','p') AND NOT (t.relrowsecurity AND t.relforcerowsecurity)
            )
            AND row_security_active('preview.owner_entry')
            AND i.installation=${target.installation} AND i.project=${target.project}
            AND i.revision=${previewRevision}`,
        );
        if (!match) fail(503, 'Private preview unavailable.');
        ready = true;
        return run(tx);
      }, options);
    } catch (error) {
      if (!ready) fail(503, 'Private preview unavailable.');
      throw error;
    }
  }
  async check() {
    if (this.preview) await this.transaction(async () => undefined, { accessMode: 'read only' });
  }
  async asMember<T>(
    { raw: cookie, expected }: { raw: string; expected?: string },
    permission: Permission | null,
    run: (ctx: Context) => Promise<T>,
    write = true,
  ) {
    if (!/^[a-f0-9]{64}$/.test(cookie)) fail(401, 'Sign in to continue.');
    const key = this.accessKey('session', cookie);
    return this.transaction(
      async (tx) => {
        const session = (
          await rows<{ retailer_id: string; identity_id: string }>(
            tx,
            sql`SELECT * FROM resolve_session(${key})`,
          )
        )[0];
        if (!session) fail(401, 'Your session ended. Sign in again.');
        await scope(tx, session.retailer_id, write);
        const member = (
          await rows<Member>(
            tx,
            sql`SELECT id,name,email,role,status FROM members
      WHERE identity_id=${session.identity_id} AND status='active'
       AND EXISTS(SELECT FROM sessions WHERE digest=${key} AND valid_until>clock_timestamp())`,
          )
        )[0];
        if (!member) fail(401, 'Access has ended. Sign in again.');
        if (expected !== undefined && expected !== session.retailer_id + ':' + member.id)
          fail(409, 'The active workspace changed. Please refresh.');
        const ctx = {
          tx,
          member,
          identityId: session.identity_id,
          retailerId: session.retailer_id,
          token: key,
        };
        if (permission) requirePermission(ctx, permission);
        return run(ctx);
      },
      write
        ? { isolationLevel: 'read committed' }
        : { isolationLevel: 'repeatable read', accessMode: 'read only' },
    );
  }
}
