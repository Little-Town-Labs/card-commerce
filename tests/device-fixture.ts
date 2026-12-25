import { randomBytes, randomUUID } from 'node:crypto';
import assert from 'node:assert/strict';
import { deviceQuote, type Shift, type Ticket } from '@card/contracts';
import type { Client } from './support.ts';
export const proof = () => randomBytes(32).toString('hex');
export async function devicePost(
  user: Client,
  path: string,
  body: unknown,
  device: string,
  status = 201,
  key: string = randomUUID(),
) {
  const res = await fetch(user.url + '/register/' + path, {
    method: 'POST',
    headers: {
      cookie: user.cookie,
      'x-card-action': '1',
      'content-type': 'application/json',
      'idempotency-key': key,
      'x-card-device': device,
    },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  assert.equal(res.status, status, path + ' ' + (data.message || ''));
  return data;
}
export function ticket(shift: Shift, skuId: string, quantity = 1, sequence = 1, card = false): Ticket {
  const items = [{ skuId, quantity }];
  return {
    operationId: randomUUID(),
    shiftId: shift.id,
    sequence,
    items,
    soldAt: new Date().toISOString(),
    quote: deviceQuote(shift, items),
    tender: card
      ? { method: 'card', simulation: 'pending' }
      : { method: 'cash', cashCents: quantity * 5000 },
  };
}
