import { devicePost, proof, ticket } from './device-fixture.ts';
import { test } from 'node:test';
import { execFileSync } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { mkdtempSync, rmdirSync, unlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import {
  appendTicket,
  findSku,
  paidState,
  startDevice,
  type OpenShift,
  type Shift,
  type Ticket,
  type OrderList,
} from '@card/contracts';
import { openDevice } from '../scripts/register-device.mjs';
import { fixture, fixtureEdit, stockItem } from './support.ts';
const api = await fixture();
async function setup(quantity = 3, reader: OpenShift['reader'] = null) {
  const { owner, locationId } = await api.store();
  const skuId = await stockItem(owner, locationId, 'TILL-PACK', quantity);
  const device = proof();
  const input = { locationId, name: 'Front', openingCents: 5000, units: [{ skuId, quantity }], reader };
  const shift: Shift = await devicePost(owner, 'open', input, device);
  return { owner, locationId, skuId, shift, device, input };
}
test('exclusive quotas survive device restart, a second process, lost acknowledgment and duplicate sync', async () => {
  const { owner, locationId, skuId, device, shift, input } = await setup();
  assert.equal(JSON.stringify(shift).includes('costCents'), false);
  await devicePost(owner, 'open', input, proof(), 409);
  await owner.post('/sales', { locationId, items: [{ skuId, quantity: 1 }] }, 409);
  await owner.post(
    '/stock',
    { locationId, skuId, action: 'count', quantity: 1, reason: 'Allocation test' },
    409,
  );
  const local = mkdtempSync(join(tmpdir(), 'card-device-')),
    file = join(local, 'register.sqlite');
  const a = openDevice(file);
  a.initialize(shift);
  const b = openDevice(file);
  const first = ticket(shift, skuId, 2);
  a.sell(first);
  assert.throws(() => b.sell(ticket(shift, skuId, 1)), /earlier/);
  assert.throws(() => b.sell(ticket(shift, skuId, 2, 2)), /Insufficient/);
  a.close();
  b.close();
  // Start an independent Node process with no reference to either SQLite handle.
  const child = JSON.parse(
    execFileSync(
      process.execPath,
      [
        '--input-type=module',
        '-e',
        "import {openDevice} from './scripts/register-device.mjs';const d=openDevice(process.argv[1]); console.log(JSON.stringify(d.read()));d.close()",
        file,
      ],
      { encoding: 'utf8' },
    ),
  );
  assert.deepEqual(child.tickets, [first]);
  assert.equal(child.progress.remaining[0].quantity, 1);
  const restarted = openDevice(file);
  try {
    assert.equal(restarted.read().progress.remaining[0].quantity, 1);
    assert.deepEqual(restarted.read().tickets[0], first);
    const route = shift.id + '/tickets';
    await devicePost(owner, route, first, proof(), 403, first.operationId);
    const other = await api.store();
    await devicePost(other.owner, route, first, device, 404, first.operationId);
    const wrongSeq = ticket(shift, skuId, 1, 2);
    await devicePost(owner, route, wrongSeq, device, 409, wrongSeq.operationId);
    const stale = { ...first, quote: { ...first.quote, totalCents: 9980 } };
    await devicePost(owner, route, stale, device, 409, first.operationId);
    await owner.post('/pricing', {
      skuId,
      channel: 'counter',
      version: 0,
      rule: { overrideCents: 100, discountBps: 0, startsAt: null, endsAt: null },
    });
    const sent = await devicePost(owner, route, first, device, 201, first.operationId);
    assert.equal(sent.totalCents, 998);
    assert.deepEqual(await devicePost(owner, route, first, device, 201, first.operationId), sent);
    restarted.acknowledge(first.operationId);
    assert.equal(restarted.read().ack, 1);
    const item = (await owner.workspace()).items[0]!;
    assert.deepEqual([item.onHand, item.reserved, item.available], [1, 1, 0]);
    await devicePost(
      owner,
      shift.id + '/close',
      { sequence: 1, remaining: [], countedCents: 6000 },
      device,
      409,
    );
    const { sealed } = restarted.seal(randomUUID(), 6000);
    assert.throws(() => restarted.sell(ticket(shift, skuId, 1, 2)), /sealed/);
    const { operationId, ...close } = sealed;
    const closed = await devicePost(owner, shift.id + '/close', close, device, 201, operationId);
    assert.equal(closed.varianceCents, 2);
    assert.deepEqual(
      await devicePost(owner, shift.id + '/close', close, device, 201, operationId),
      closed,
    );
    assert.equal((await owner.workspace()).items[0]!.available, 1);
    await devicePost(owner, route, wrongSeq, device, 409, wrongSeq.operationId);
    assert.equal((await owner.workspace()).receipts.length, 1);
  } finally {
    restarted.close();
    unlinkSync(file);
    rmdirSync(local);
  }
});
test('one cash sale and physical count determine the exact drawer variance', async () => {
  const { owner, shift, device, skuId, locationId } = await setup(1);
  const t = ticket(shift, skuId);
  t.tender = { method: 'cash', cashCents: 500 };
  const receipt = await devicePost(owner, shift.id + '/tickets', t, device, 201, t.operationId);
  assert.equal(receipt.checkout.changeCents, 1);
  const r = await devicePost(
    owner,
    shift.id + '/close',
    { sequence: 1, remaining: [{ skuId, quantity: 0 }], countedCents: 5400 },
    device,
  );
  assert.deepEqual([r.expectedCents, r.countedCents, r.varianceCents], [5499, 5400, -99]);
  assert.equal((await owner.get('/register?locationId=' + locationId))[0].varianceCents, -99);
});
test('deferred card must be supported and within limits, then settle or reconcile replacement tender', async () => {
  const off = await setup();
  const blocked = ticket(off.shift, off.skuId, 1, 1, true);
  assert.throws(() => appendTicket(startDevice(off.shift), blocked), /disabled/);
  await devicePost(off.owner, off.shift.id + '/tickets', blocked, off.device, 409, blocked.operationId);
  const { shift, owner, locationId, skuId, device } = await setup(4, {
    count: 2,
    perTicketCents: 500,
    totalCents: 1000,
  });
  const send = (t: Ticket, status = 201) =>
    devicePost(owner, shift.id + '/tickets', t, device, status, t.operationId);
  await send(ticket(shift, skuId, 2, 1, true), 409);
  const first = ticket(shift, skuId, 1, 1, true);
  const last = ticket(shift, skuId, 1, 2, true);
  await send(first);
  await send(last);
  await send(ticket(shift, skuId, 1, 3, true), 409);
  const close = { sequence: 2, remaining: [{ skuId, quantity: 2 }], countedCents: 5499 };
  await devicePost(owner, shift.id + '/close', close, device, 409);
  const path = '/register/' + shift.id + '/settle';
  const orderId = first.operationId;
  const inspect = async () =>
    ((await owner.get('/orders?locationId=' + locationId)) as OrderList).orders.find(
      (o) => o.id === orderId,
    )!;
  assert.equal(paidState(await inspect()).state, 'pending');
  const refund = () =>
    owner.post(
      '/orders/' + orderId + '/returns',
      { items: [{ skuId, quantity: 1 }], reason: 'Not paid', restock: true },
      409,
    );
  await refund();
  await owner.post(path, { orderId: last.operationId, decision: 'approve' });
  await owner.post(path, { orderId, decision: 'decline' });
  await owner.post(path, { orderId, decision: 'approve' }, 409);
  await refund();
  assert.equal(paidState(await inspect()).dueCents, 499);
  assert.equal((await owner.workspace()).items[0]!.onHand, 2);
  await devicePost(owner, shift.id + '/close', close, device, 409);
  const change = { orderId, decision: 'replace-cash' },
    key = randomUUID();
  await owner.post(path, change, 201, key);
  await owner.post(path, change, 201, key);
  await owner.post(path, change, 409);
  assert.equal(paidState(await inspect()).netCents, 499);
  assert.equal((await devicePost(owner, shift.id + '/close', close, device)).varianceCents, 0);
});
test('lookup latency on a synthetic register catalog', async (t) => {
  const c = api.client();
  await c.login();
  const sample = (await c.workspace()).items[0]!;
  const items = Array.from({ length: 10000 }, (_, i) => ({
    ...sample,
    barcode: '00' + i,
    code: 'LARGE-' + i,
  }));
  const values = [];
  for (let i = 0; i < 500; i++) {
    const code = '00' + (9999 - i);
    const start = performance.now();
    const item = findSku(items, code);
    values.push(performance.now() - start);
    assert.equal(item!.barcode, code);
  }
  const p95 = values.sort((a, b) => a - b)[Math.ceil(0.95 * values.length) - 1]!;
  t.diagnostic(
    '10,000 synthetic offers, 500 exact barcode lookups, JS findSku p95 ' + p95.toFixed(3) + ' ms',
  );
  assert.ok(p95 < 300);
});

test('owner restores the same invited cashier after session expiration but never bypasses device or revocation', async () => {
  const { owner, locationId } = await api.store();
  const cashier = api.client();
  const invite = await owner.post('/invitations', {
    name: 'Pat Test',
    email: 'cashier@example.test',
    role: 'cashier',
  });
  await cashier.post('/invitations/accept', invite);
  const { member } = await cashier.workspace();
  const path = '/members/' + member.id + '/reentry';
  const skuId = await stockItem(owner, locationId, 'CASH-1', 1);
  const device = proof();
  const shift = await devicePost(
    cashier,
    'open',
    { locationId, name: 'One', openingCents: 0, units: [{ skuId, quantity: 1 }], reader: null },
    device,
  );
  const sale = ticket(shift, skuId);
  const url = shift.id + '/tickets';
  await cashier.post(path, {}, 403);
  await (await api.store()).owner.post(path, {}, 404);
  const hash = createHash('sha256').update(cashier.cookie.split('=')[1]!).digest('hex');
  await fixtureEdit("UPDATE sessions SET valid_until=now()-interval '1 second' WHERE digest=$1", [hash]);
  await devicePost(cashier, url, sale, device, 401, sale.operationId);
  const discarded = await owner.post(path, {});
  const replacement = await owner.post(path, {});
  await cashier.post('/invitations/accept', discarded, 404);
  await cashier.post('/invitations/accept', replacement);
  assert.equal((await cashier.workspace()).member.id, member.id);
  await api.client().post('/invitations/accept', replacement, 404);
  await devicePost(cashier, url, sale, proof(), 403, sale.operationId);
  const receipt = await devicePost(cashier, url, sale, device, 201, sale.operationId);
  assert.deepEqual(await devicePost(cashier, url, sale, device, 201, sale.operationId), receipt);
  const close = await devicePost(
    cashier,
    shift.id + '/close',
    { sequence: 1, remaining: [{ skuId, quantity: 0 }], countedCents: 499 },
    device,
  );
  assert.equal(close.varianceCents, 0);
  const expired = await owner.post(path, {});
  await fixtureEdit("UPDATE members SET reentry_until=now()-interval '1 minute' WHERE id=$1", [
    member.id,
  ]);
  await api.client().post('/invitations/accept', expired, 404);
  const revoked = await owner.post(path, {});
  await owner.patch('/members/' + member.id, { disable: true });
  await api.client().post('/invitations/accept', revoked, 404);
  await owner.post(path, {}, 404);
  await cashier.get('/register?locationId=' + locationId, 401);
  assert.equal((await owner.workspace()).receipts.length, 1);
});
