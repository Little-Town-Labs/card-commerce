import { randomUUID } from 'node:crypto';
import { fixtureEdit } from './support.ts';
import type { Workspace } from '@card/contracts';

export async function previousReceipt(
  { retailer, member, locationId }: Workspace,
  skuId: string,
  day: string,
) {
  const socket = process.env.CARD_SOCKET;
  if (
    process.env.CARD_LOCAL !== 'synthetic' ||
    !socket ||
    !/^\/tmp\/card-pg-[A-Za-z0-9]{6}\/socket$/.test(socket)
  )
    throw Error('Isolated test socket required.');
  const prior = randomUUID();
  // Reproduce the original 004 receipt and stock rows. Migration 006 leaves
  // checkout NULL and creates no payment or order event for this transaction.
  await fixtureEdit(
    `INSERT INTO operations(retailer_id,id,member_id,request,result,created_at)
 VALUES($1,$2,$3,'{}','{}',($4::date + time '12:15') AT TIME ZONE $5)`,
    [retailer.id, prior, member.id, day, retailer.timezone],
  );
  await fixtureEdit(
    `INSERT INTO sales(retailer_id,id,member_id,location_id,actor,location,lines,total_cents,created_at)
 SELECT retailer_id,id,member_id,$2,'Test staff','Main',$3::jsonb,499,created_at FROM operations WHERE id=$1`,
    [
      prior,
      locationId,
      JSON.stringify([
        {
          skuId,
          code: 'PREVIOUS',
          variant: 'Standard',
          name: 'Prior item',
          quantity: 1,
          priceCents: 499,
        },
      ]),
    ],
  );
  await fixtureEdit(
    `INSERT INTO movements(retailer_id,operation_id,member_id,location_id,sku_id,code,name,action,delta,reason,created_at)
 SELECT retailer_id,id,member_id,location_id,$2,'PREVIOUS','Sample','sale',-1,'Test receipt',created_at FROM sales WHERE id=$1`,
    [prior, skuId],
  );
}
