import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Setup, Shift } from '@card/contracts';
import { fixture, race, stockItem, type Client } from './support.ts';
import { guest, guestOrder, shopFixture } from './shop-fixture.ts';
import { devicePost, proof, ticket } from './device-fixture.ts';

const api = await fixture();
const path = (id: string) => '/setup?locationId=' + id;
const read = (owner: Client, locationId: string): Promise<Setup> => owner.get(path(locationId));

test('setup reflects real store actions, including switching locations and retailers without leaking progress', async () => {
  const { owner, locationId } = await api.store();
  const workspace = await owner.workspace();
  const before = await read(owner, locationId);
  assert.equal(before.retailerId, workspace.retailer.id);
  assert.equal(before.locationId, locationId);
  assert.deepEqual(before.steps, { location: true, catalog: false, received: false, sale: false });
  assert.deepEqual(before.optional, {
    team: false,
    register: false,
    storefront: false,
    rehearsal: false,
  });
  assert.deepEqual(before.simulation, {
    version: 0,
    status: 'trial',
    monthlyCents: null,
    invoices: [],
    events: [],
  });
  await owner.get('/setup', 400);
  const skuId = await stockItem(owner, locationId, 'PINE');
  assert.equal((await read(owner, locationId)).steps.catalog, true);
  assert.equal((await read(owner, locationId)).steps.received, false);
  await owner.post('/stock', { locationId, skuId, action: 'receive', quantity: 1 });
  await owner.post('/sales', { locationId, items: [{ skuId, quantity: 1 }] });
  const completed = await read(owner, locationId);
  assert.ok(Object.values(completed.steps).every(Boolean));
  assert.equal((await owner.workspace()).items[0]!.available, 0);
  const { id: other } = await owner.post('/locations', { name: 'Warehouse' });
  const separate = await read(owner, other);
  assert.deepEqual(separate.steps, { location: true, catalog: true, received: false, sale: false });
  await owner.post('/retailers', { name: 'Second cards', timezone: 'America/Denver', location: 'Shop' });
  const next = await owner.workspace();
  assert.equal(next.items.length, 0);
  assert.equal(next.members.length, 1);
  assert.deepEqual((await read(owner, next.locationId)).steps, before.steps);
  await owner.get(path(locationId), 404);
  await owner.post('/session/switch', { retailerId: workspace.retailer.id });
  assert.deepEqual(await read(owner, locationId), completed);
  await owner.get(path(next.locationId), 404);
});
test('active staff count separately from invitations and system actors, owner scope is mandatory', async () => {
  const { owner, locationId } = await shopFixture(api);
  const view = () => read(owner, locationId);
  assert.equal((await view()).optional.team, false);
  assert.equal((await view()).optional.storefront, true);
  const { code } = await owner.post('/invitations', {
    name: 'Jamie',
    role: 'manager',
    email: 'jamie@example.test',
  });
  assert.equal((await view()).optional.team, false);
  const staff = api.client();
  await staff.post('/invitations/accept', { code });
  await staff.get(path(locationId), 403);
  await api.client().get(path(locationId), 401);
  assert.equal((await view()).optional.team, true);
  const { id: checkpointId } = await owner.post('/pilot/checkpoints', { locationId });
  assert.equal((await view()).optional.rehearsal, false);
  await owner.post('/pilot/rehearsals', { locationId, checkpointId });
  assert.equal((await view()).optional.rehearsal, true);
});
test('first sale requires actual handover, including pickup, and ignores a complete cancellation', async () => {
  const { owner, locationId, site, buyer, shop, skuId } = await shopFixture(api);
  const items = [{ skuId, quantity: 2 }];
  const sale = async () => (await read(owner, locationId)).steps.sale;
  const place = async () => {
    const response = await guest(api.url, site + '/checkout', buyer, guestOrder(shop, items));
    assert.equal(response.status, 201);
    return '/orders/' + response.data.id + '/fulfillment';
  };
  await owner.post(await place(), { action: 'cancel', locationId, items, reason: 'Order changed' });
  assert.equal(await sale(), false);
  const collect = await place();
  await owner.post(collect, { action: 'prepare', locationId, items });
  await owner.post(collect, { action: 'collect', locationId, items: [{ skuId, quantity: 1 }] });
  assert.equal(await sale(), false);
  await owner.post(collect, { action: 'collect', locationId, items: [{ skuId, quantity: 1 }] });
  assert.equal(await sale(), true);
});
test('a register shift counts separately from a pending or declined card and from the resolved sale', async () => {
  const { owner, locationId } = await api.store();
  const skuId = await stockItem(owner, locationId, 'BLUE', 2);
  const reader = { count: 1, perTicketCents: 500, totalCents: 500 };
  const device = proof();
  const input = { locationId, name: 'Front', openingCents: 0, units: [{ skuId, quantity: 1 }], reader };
  const shift: Shift = await devicePost(owner, 'open', input, device);
  const purchase = ticket(shift, skuId, 1, 1, true);
  await devicePost(owner, shift.id + '/tickets', purchase, device, 201, purchase.operationId);
  const progress = await read(owner, locationId);
  assert.equal(progress.optional.register, true);
  assert.equal(progress.steps.sale, false);
  const decide = (decision: string) =>
    owner.post('/register/' + shift.id + '/settle', { orderId: purchase.operationId, decision });
  await decide('decline');
  assert.equal((await read(owner, locationId)).steps.sale, false);
  await decide('replace-cash');
  assert.equal((await read(owner, locationId)).steps.sale, true);
});

const plan = '/setup/subscription';
const activation = (retailerId: string) => ({
  retailerId,
  version: 0,
  action: 'activate',
  monthlyCents: 3210,
  confirmed: true,
});
async function account() {
  const { owner, locationId } = await api.store();
  const { retailer, member } = await owner.workspace();
  const retailerId = retailer.id;
  return {
    owner,
    locationId,
    retailerId,
    member,
    activate: activation(retailerId),
    history: async () => (await read(owner, locationId)).simulation,
    renew: (version: number, outcome = 'paid') => ({ retailerId, version, action: 'renew', outcome }),
  };
}

test('only the matching owner can consent to a strictly simulated amount and repeat an action', async () => {
  const { owner, locationId, retailerId, activate, member, history, renew } = await account();
  const other = await account();
  await other.owner.post(plan, activate, 409);
  await owner.post(plan, renew(0), 409);
  await api.client().post(plan, activate, 401);
  const { code } = await owner.post('/invitations', {
    name: 'Manager',
    role: 'manager',
    email: 'manager@example.test',
  });
  const manager = api.client();
  await manager.post('/invitations/accept', { code });
  await manager.post(plan, activate, 403);
  for (const invalid of [
    { confirmed: false },
    { monthlyCents: 0 },
    { monthlyCents: -1 },
    { monthlyCents: 100000000 },
    { monthlyCents: 1.1 },
    { monthlyCents: '9900' },
    { paymentMethod: 'forbidden' },
    { version: 0.9 },
    { action: 'bill' },
  ]) {
    await owner.post(plan, { ...activate, ...invalid }, 400);
  }
  await owner.post(plan, { ...activate, confirmed: undefined }, 400);
  await owner.post(plan, activate, 400, 'invalid');
  assert.equal((await history()).version, 0);
  const key = randomUUID();
  const result = await owner.post(plan, activate, 201, key);
  assert.deepEqual(await owner.post(plan, activate, 201, key), result);
  await owner.post(plan, { ...activate, monthlyCents: 250 }, 409, key);
  await owner.post(plan, { ...activate, version: 1 }, 409);
  const live = await history();
  assert.equal(live.version, 1);
  assert.equal(live.status, 'active');
  assert.equal(live.monthlyCents, 3210);
  assert.equal(live.events[0]!.memberId, member.id);
  assert.deepEqual(live.invoices, [{ id: key, status: 'paid', amountCents: 3210, period: 1 }]);
  const { id } = await owner.post('/locations', { name: 'Second location' });
  assert.deepEqual((await read(owner, id)).simulation, live);
  assert.equal((await other.history()).version, 0);
  const report = await owner.get('/reports?locationId=' + locationId);
  assert.equal(report.totals.orders, 0);
  assert.equal(report.totals.captured, '0');
  await other.owner.post('/session/switch', { retailerId });
  assert.deepEqual((await read(other.owner, locationId)).simulation, live);
});
test('concurrent renewals create only one invoice per term and retries never duplicate an effect', async () => {
  const { owner, activate, history, renew } = await account();
  const outcomes = await race(owner, [
    [plan, activate],
    [plan, { ...activate, monthlyCents: 1 }],
  ]);
  assert.deepEqual(outcomes.map((x) => x.status).sort(), [201, 409]);
  const first = await history();
  const key = randomUUID();
  const receipts = await race(
    owner,
    [
      [plan, renew(1)],
      [plan, renew(1)],
    ],
    key,
  );
  assert.deepEqual(
    receipts.map((x) => x.status),
    [201, 201],
  );
  assert.deepEqual(receipts[0]!.data, receipts[1]!.data);
  const decisions = await race(owner, [
    [plan, renew(2)],
    [plan, renew(2, 'decline')],
  ]);
  assert.deepEqual(decisions.map((x) => x.status).sort(), [201, 409]);
  const after = await history();
  assert.equal(after.version, 3);
  assert.equal(after.events.length, 3);
  assert.deepEqual(
    after.invoices.map((i) => i.period),
    [1, 2, 3],
  );
  assert.equal(after.invoices[1]!.id, key);
  assert.ok(after.invoices.every((i) => i.amountCents === first.monthlyCents));
  assert.deepEqual(await owner.post(plan, renew(1), 201, key), receipts[0]!.data);
  assert.deepEqual(await history(), after);
});
test('past due blocks renewal, retries bind to the original failed invoice, successful resolution is recorded once', async () => {
  const { owner, retailerId, activate, history, renew } = await account();
  await owner.post(plan, activate);
  const key = randomUUID();
  await owner.post(plan, renew(1, 'decline'), 201, key);
  const due = await history();
  assert.equal(due.status, 'past_due');
  assert.equal(due.invoices[1]!.status, 'unpaid');
  assert.equal(due.events[1]!.invoiceId, key);
  await owner.post(plan, renew(2), 409);
  const fix = { retailerId, action: 'retry', version: 2, invoiceId: key };
  await owner.post(plan, { ...fix, invoiceId: due.invoices[0]!.id }, 409);
  await owner.post(plan, { ...fix, version: 1 }, 409);
  await owner.post(plan, { ...fix, monthlyCents: 5 }, 400);
  const raced = await race(owner, [
    [plan, fix],
    [plan, fix],
  ]);
  assert.deepEqual(raced.map((r) => r.status).sort(), [201, 409]);
  const paid = await history();
  assert.equal(paid.invoices.length, 2);
  assert.equal(paid.invoices[1]!.status, 'paid');
  assert.equal(paid.events[2]!.invoiceId, key);
  assert.equal(paid.status, 'active');
  assert.deepEqual(
    paid.events.map((e) => e.kind),
    ['activated', 'declined', 'recovered'],
  );
  await owner.post(plan, { ...fix, version: 3 }, 409);
  await owner.post(plan, renew(3));
  assert.deepEqual(
    (await history()).invoices.map((i) => i.period),
    [1, 2, 3],
  );
});

test('only an owner may cancel, preserves unpaid invoices and blocks further simulation without changing commerce', async () => {
  const { owner, retailerId, activate, history, renew, member } = await account();
  const cancel = { retailerId, action: 'cancel', version: 2 };
  await owner.post(plan, { ...cancel, version: 0 }, 409);
  await owner.post(plan, activate);
  const { code } = await owner.post('/invitations', {
    name: 'Rowan',
    email: 'rowan@example.test',
    role: 'manager',
  });
  const manager = api.client();
  await manager.post('/invitations/accept', { code });
  await manager.post(plan, { ...cancel, version: 1 }, 403);
  const invoiceId = randomUUID();
  await owner.post(plan, renew(1, 'decline'), 201, invoiceId);
  await owner.post(plan, { ...cancel, version: 1 }, 409);
  const before = await history();
  const key = randomUUID();
  const outcome = await owner.post(plan, cancel, 201, key);
  assert.deepEqual(await owner.post(plan, cancel, 201, key), outcome);
  await owner.post(plan, renew(2), 409);
  await owner.post(plan, renew(3), 409);
  await owner.post(plan, { ...cancel, version: 3 }, 409);
  await owner.post(plan, { ...activate, version: 3 }, 409);
  await owner.post(plan, { action: 'retry', retailerId, version: 3, invoiceId }, 409);
  const after = await history();
  assert.equal(after.status, 'canceled');
  assert.deepEqual(after.invoices, before.invoices);
  assert.equal(after.invoices.at(-1)?.status, 'unpaid');
  assert.deepEqual(after.events.slice(0, -1), before.events);
  assert.equal(after.events.at(-1)?.memberId, member.id);
  assert.equal(after.events.at(-1)?.invoiceId, null);
  await manager.post('/reports/export', {}, 403);
  const external = await account();
  await external.owner.post(plan, external.activate);
  const { datasets } = await owner.post('/reports/export', {});
  assert.deepEqual(
    datasets.subscription_events.map((e: { kind: string }) => e.kind),
    ['activated', 'declined', 'canceled'],
  );
  assert.equal(datasets.subscription_events[2].id, key);
  assert.equal(datasets.subscription_events[1].invoice_id, invoiceId);
  assert.equal(datasets.subscription_invoices.length, 2);
  assert.equal(datasets.subscription_invoices[1].id, invoiceId);
  assert.equal(datasets.subscription_invoices[1].status, 'unpaid');
  assert.equal(datasets.payment_events.length, 0);
  assert.equal(datasets.sales.length, 0);
});
test('a pending offline ticket syncs once after cancellation, returns and new receipts stay available', async () => {
  const { owner, locationId, retailerId, activate, history } = await account();
  await owner.post(plan, activate);
  const skuId = await stockItem(owner, locationId, 'WEST', 3);
  const items = [{ skuId, quantity: 1 }];
  const device = proof();
  const shift: Shift = await devicePost(
    owner,
    'open',
    { locationId, name: 'First', openingCents: 0, units: items, reader: null },
    device,
  );
  const t = ticket(shift, skuId);
  const sync = () => devicePost(owner, shift.id + '/tickets', t, device, 201, t.operationId);
  await owner.post(plan, { retailerId, version: 1, action: 'cancel' });
  const result = await sync();
  assert.deepEqual(await sync(), result);
  assert.equal((await owner.workspace()).items[0]!.onHand, 2);
  await owner.post('/orders/' + t.operationId + '/returns', {
    items,
    restock: true,
    reason: 'Test return',
  });
  const close = await devicePost(
    owner,
    shift.id + '/close',
    { sequence: 1, remaining: [{ skuId, quantity: 0 }], countedCents: 0 },
    device,
  );
  assert.equal(close.varianceCents, 0);
  assert.equal((await owner.workspace()).items[0]!.available, 3);
  await owner.post('/sales', { locationId, items });
  const { totals } = await owner.get('/reports?locationId=' + locationId);
  assert.deepEqual([totals.orders, totals.captured, totals.refunded], [2, '998', '499']);
  const { datasets } = await owner.post('/reports/export', {});
  assert.equal(datasets.register_tickets.length, 1);
  assert.equal(datasets.subscription_invoices.length, 1);
  assert.equal(datasets.subscription_events.length, 2);
  assert.equal(datasets.payment_events.length, 3);
  assert.equal((await history()).status, 'canceled');
  assert.deepEqual((await owner.get('/reconciliation')).differences, []);
});
test('renewal racing cancellation advances the version once with an unambiguous result', async () => {
  const { owner, retailerId, activate, history, renew } = await account();
  await owner.post(plan, activate);
  const [canceled, renewed] = await race(owner, [
    [plan, { retailerId, action: 'cancel', version: 1 }],
    [plan, renew(1)],
  ]);
  assert.deepEqual([canceled!.status, renewed!.status].sort(), [201, 409]);
  const result = await history();
  assert.equal(result.version, 2);
  assert.equal(result.status, canceled!.status === 201 ? 'canceled' : 'active');
  assert.equal(result.invoices.length, canceled!.status === 201 ? 1 : 2);
});
