import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID, createHash } from 'node:crypto';
import { activate, proposal, purchase } from './channel-fixture.ts';
import { quote, standardRule, type Report } from '@card/contracts';
import { fixture, fixtureEdit, stockItem, type Client } from './support.ts';
import { devicePost, proof, ticket } from './device-fixture.ts';
import { guest, guestOrder, shopFixture } from './shop-fixture.ts';

const api = await fixture();
const path = (locationId: string) => '/reports?locationId=' + locationId;
const read = (owner: Client, locationId: string, from?: string, to = from): Promise<Report> =>
  owner.get(path(locationId) + (from ? '&from=' + from + '&to=' + to : ''));
const dateOp = (id: string, at: string) =>
  fixtureEdit('UPDATE operations SET created_at=$1 WHERE id=$2', [at, id]);

test('report is location and role bound, rejects invalid dates and isolates retailers', async () => {
  const { owner, locationId } = await api.store();
  const worker = api.client();
  await worker.login('cashier');
  await worker.get(path((await worker.workspace()).locationId), 403);
  await worker.login('manager');
  await worker.get(path((await worker.workspace()).locationId));
  await worker.get(path(locationId), 404);
  await api.client().get(path(locationId), 401);
  for (const value of [
    'from=2026-02-29',
    'to=0000-04-07',
    'from=2026-02-09&to=2026-02-08',
    'timezone=UTC',
  ])
    await owner.get(path(locationId) + '&' + value, 400);
  const skuId = await stockItem(owner, locationId, 'TRAVEL', 2);
  await owner.post('/sales', { locationId, items: [{ skuId, quantity: 1 }] });
  const other = await owner.post('/locations', { name: 'Warehouse' });
  const empty = await read(owner, other.id);
  assert.equal(empty.totals.orders, 0);
  assert.equal(empty.totals.captured, '0');
  assert.equal(empty.timezone, 'America/Chicago');
  assert.equal(empty.from, empty.today);
  assert.equal(empty.to, empty.today);
});

test('posting calendar includes both fall-back hours, excludes next midnight and dates the refund separately', async () => {
  const { owner, locationId } = await api.store();
  const skuId = await stockItem(owner, locationId, 'TWILIGHT', 12, 500);
  await owner.post('/pricing', {
    skuId,
    channel: 'counter',
    version: 0,
    rule: { ...standardRule, discountBps: 1000 },
  });
  await owner.post('/checkout-settings', { taxBps: 800 });
  const sale = { locationId, items: [{ skuId, quantity: 2 }] };
  let orderId = '';
  for (const date of [
    '2026-11-01T04:59:59Z',
    '2026-11-01T06:10:00Z',
    '2026-11-01T07:10:00Z',
    '2026-11-02T05:59:59Z',
    '2026-11-02T06:00:00Z',
  ]) {
    const order = await owner.post('/sales', sale);
    if (date.includes('06:10:00')) orderId = order.id;
    await dateOp(order.id, date);
  }
  const returned = await owner.post('/orders/' + orderId + '/returns', {
    items: [{ skuId, quantity: 1 }],
    reason: 'Test',
    restock: true,
  });
  await dateOp(returned.id, '2026-11-03T08:00:00Z');
  const r = await read(owner, locationId, '2026-11-01');
  const t = r.totals;
  assert.deepEqual(
    [t.orders, t.gross, t.discount, t.merchandise, t.tax, t.sales, t.captured, t.refunded],
    [3, '3000', '300', '2700', '216', '2916', '2916', '0'],
  );
  const reversal = (await read(owner, locationId, '2026-11-03')).totals;
  assert.deepEqual(
    [
      reversal.orders,
      reversal.reversals,
      reversal.tax,
      reversal.reversed,
      reversal.merchandise,
      reversal.collected,
    ],
    [0, 1, '-36', '450', '-450', '-486'],
  );
  const both = await read(owner, locationId, '2026-11-01', '2026-11-03');
  assert.deepEqual(
    [both.totals.orders, both.totals.collected, both.totals.sales, both.activity.length],
    [4, '3402', '3402', 3],
  );
});

test('a decline without a sale and a pending ticket do not inflate collections or double count cash replacement', async () => {
  const { owner, locationId } = await api.store();
  const skuId = await stockItem(owner, locationId, 'DEFER', 4);
  const items = [{ skuId, quantity: 1 }];
  const dropped = await owner.post('/sales', {
    locationId,
    items,
    tender: { method: 'card', simulation: 'decline' },
    quote: quote([{ ...items[0]!, priceCents: 499 }], 0),
  });
  assert.equal(dropped.declined, true);
  const device = proof();
  const shift = await devicePost(
    owner,
    'open',
    {
      locationId,
      name: 'Main',
      openingCents: 0,
      units: items,
      reader: { count: 2, perTicketCents: 500, totalCents: 1000 },
    },
    device,
  );
  const offline = ticket(shift, skuId, 1, 1, true);
  const orderId = offline.operationId;
  await devicePost(owner, shift.id + '/tickets', offline, device, 201, orderId);
  const before = (await read(owner, locationId)).totals;
  assert.deepEqual(
    [before.orders, before.sales, before.pending, before.declined, before.collected],
    [1, '499', '499', '499', '0'],
  );
  const settle = '/register/' + shift.id + '/settle';
  await owner.post(settle, { orderId, decision: 'decline' });
  await owner.post(settle, { orderId, decision: 'replace-cash' });
  const after = (await read(owner, locationId)).totals;
  assert.deepEqual(
    [after.orders, after.declines, after.declined, after.collected],
    [1, 2, '998', '499'],
  );
});

test('web cancellation reverses shipping separately and cash counts only the merchandise handed out', async () => {
  const { owner, locationId, skuId, site, shop, buyer } = await shopFixture(api);
  const items = [{ skuId, quantity: 2 }];
  const sale = await guest(
    api.url,
    site + '/checkout',
    buyer,
    guestOrder(shop, items, 'shipping'),
    randomUUID(),
  );
  assert.equal(sale.status, 201);
  await owner.post('/sales', { locationId, items });
  const r = await read(owner, locationId);
  const web = r.channels.find((c) => c.channel === 'web')!;
  assert.deepEqual([web.shipping, web.collected, r.totals.collected], ['550', '1548', '2546']);
  await owner.post('/orders/' + sale.data.id + '/fulfillment', {
    locationId,
    items,
    action: 'cancel',
    reason: 'Test cancellation',
  });
  const result = await read(owner, locationId);
  const closed = result.channels.find((c) => c.channel === 'web')!;
  assert.deepEqual(
    [closed.shipping, closed.refunded, closed.collected, result.totals.collected],
    ['0', '1548', '0', '998'],
  );
});

const setCost = (client: Client, skuId: string, costCents: number, version = 0) =>
  client.post('/pricing', { skuId, costCents, version, channel: 'counter', rule: standardRule });
test('kit margin reverses original costs only on restock and only physical units contribute to current value', async () => {
  const { owner, locationId } = await api.store();
  const a = await stockItem(owner, locationId, 'A', 10),
    b = await stockItem(owner, locationId, 'B', 5);
  await setCost(owner, a, 100);
  await setCost(owner, b, 0);
  const { id: kit } = await owner.post('/bundles', {
    name: 'A and B',
    collection: 'Test',
    code: 'KIT',
    art: 'Violet',
    barcode: null,
    priceCents: 550,
    variant: 'Pair',
    components: [
      { skuId: a, quantity: 2 },
      { skuId: b, quantity: 1 },
    ],
  });
  const sale = await owner.post('/sales', { locationId, items: [{ skuId: kit, quantity: 3 }] });
  await setCost(owner, a, 425, 1);
  await owner.post('/holds', { locationId, items: [{ skuId: a, quantity: 2 }] });
  const initial = await read(owner, locationId);
  assert.deepEqual([initial.totals.cost, initial.totals.margin], ['600', '1050']);
  const refund = (restock: boolean) =>
    owner.post('/orders/' + sale.id + '/returns', {
      items: [{ skuId: kit, quantity: 1 }],
      restock,
      reason: 'Unwanted',
    });
  await refund(true);
  const { totals, stock } = await read(owner, locationId);
  assert.deepEqual([totals.cost, totals.margin], ['400', '700']);
  assert.deepEqual(
    [
      stock.items.length,
      stock.onHand,
      stock.reserved,
      stock.available,
      stock.knownValue,
      stock.unpricedUnits,
    ],
    [2, 9, 2, 7, '2550', 0],
  );
  assert.equal(stock.items.find((i) => i.skuId === b)?.value, '0');
  await refund(false);
  const after = (await read(owner, locationId)).totals;
  assert.deepEqual([after.cost, after.margin], ['400', '150']);
  const past = await read(owner, locationId, '2015-01-01');
  assert.equal(past.stock.knownValue, '2550');
  assert.equal(past.totals.margin, '0');
  const skuId = await stockItem(owner, locationId, 'NEW', 4);
  await owner.post('/sales', { locationId, items: [{ skuId, quantity: 1 }] });
  const missing = await read(owner, locationId);
  assert.deepEqual(
    [missing.totals.margin, missing.totals.cost, missing.stock.unpricedUnits, missing.stock.knownValue],
    [null, null, 3, '2550'],
  );
  await setCost(owner, skuId, 99);
  assert.equal((await read(owner, locationId)).totals.margin, null);
});
test('stock worth more than the safe integer range keeps its final cent', async () => {
  const { owner, locationId } = await api.store();
  const amount = 99_999_999;
  for (let i = 0; i < 91; i++) {
    const skuId = await stockItem(owner, locationId, 'MAX-' + i);
    await setCost(owner, skuId, amount);
    await owner.post('/stock', {
      locationId,
      skuId,
      action: 'count',
      quantity: i === 0 ? 999999 : 1000000,
      reason: 'Large numbers',
    });
  }
  const r = await read(owner, locationId);
  assert.equal(r.stock.knownValue, String(90_999_999n * 99_999_999n));
});

test('owner snapshot spans the entire store, preserves test commerce, omits access data and audits the download', async () => {
  const { owner, locationId, skuId, site, shop, buyer } = await shopFixture(api);
  const { retailer } = await owner.workspace();
  const outsider = await api.store();
  await stockItem(outsider.owner, outsider.locationId, 'NEVER-EXPORT-ME', 5);
  const manager = api.client();
  const address = '/reports/export';
  await manager.login('manager');
  await manager.post(address, {}, 403);
  await api.client().post(address, {}, 401);
  await owner.post(address, { retailerId: retailer.id }, 400);
  const device = proof();
  const items = [{ skuId, quantity: 1 }];
  await devicePost(
    owner,
    'open',
    { locationId, name: 'Shop', openingCents: 0, units: items, reader: null },
    device,
  );
  const guestBody = guestOrder(shop, items, 'shipping');
  const web = await guest(api.url, site + '/checkout', buyer, guestBody);
  assert.equal(web.status, 201);
  const listing = await activate(owner, proposal(locationId, skuId, 3));
  const channelSale = await owner.post('/channels/events', purchase(listing));
  assert.equal(channelSale.state, 'applied');
  const warehouse = await owner.post('/locations', { name: 'Other location' });
  for (let i = 0; i < 101; i++)
    await owner.post('/stock', { locationId: warehouse.id, skuId, quantity: 1, action: 'receive' });
  const result = await owner.post(address, {});
  assert.equal(result.format, 'card-commerce/v1');
  assert.equal(result.retailerId, retailer.id);
  const d = result.datasets;
  for (const [key, rows] of Object.entries(d) as [string, unknown[]][])
    assert.equal(result.counts[key], rows.length, key);
  assert.equal(d.locations.length, 2);
  assert.equal(d.movements.length, 104);
  assert.equal(d.register_shifts.length, 1);
  assert.equal(d.payment_events.length, 2);
  assert.equal(d.sales.length, 2);
  assert.equal(d.order_records.find((r: { id: string }) => r.id === web.data.id).buyer, guestBody.buyer);
  assert.equal(d.channel_orders[0].order_ref, 'ORDER-1');
  assert.equal(d.channel_inbox[0].event_id, 'EVENT-1');
  const data = JSON.stringify(result);
  for (const secret of [device, buyer, owner.cookie.split('=')[1]!]) {
    assert.ok(!data.includes(secret));
    assert.ok(!data.includes(createHash('sha256').update(secret).digest('hex')));
  }
  assert.doesNotMatch(
    data,
    /NEVER-EXPORT-ME|invite_hash|reentry_hash|token|identity_id|verifier|digest|fingerprint|"(request|result|sessions|issued|frozen_prices)"/i,
  );
  assert.ok((await owner.workspace()).activity.some((e) => e.action === 'Exported retailer records'));
  assert.equal((await outsider.owner.post(address, {})).datasets.sales.length, 0);
  const channel = (await read(owner, locationId)).channels.find((c) => c.channel === 'ebay')!;
  assert.deepEqual([channel.orders, channel.collected, channel.tax], [1, '1085', '36']);
});
test('a simultaneous sale appears entirely before or after the owner snapshot', async () => {
  const { owner, locationId } = await api.store();
  const skuId = await stockItem(owner, locationId, 'LAST', 1);
  const [{ datasets: d }] = await Promise.all([
    owner.post('/reports/export', {}),
    owner.post('/sales', { locationId, items: [{ skuId, quantity: 1 }] }),
  ]);
  const count = d.sales.length;
  assert.ok(count === 0 || count === 1);
  for (const key of ['order_records', 'order_events', 'payment_events', 'fulfillment_events'])
    assert.equal(d[key].length, count);
  assert.equal(d.stock[0].on_hand, 1 - count);
  assert.equal(d.movements.length, 1 + count);
});

test('owner export retains the starting cash during a shift and after close, omitting the device grant', async () => {
  const { owner, locationId } = await api.store();
  const skuId = await stockItem(owner, locationId, 'DRAWER', 3);
  const device = proof();
  const shift = await devicePost(
    owner,
    'open',
    {
      locationId,
      name: 'Opening drawer',
      openingCents: 5000,
      units: [{ skuId, quantity: 2 }],
      reader: null,
    },
    device,
  );
  const t = ticket(shift, skuId);
  await devicePost(owner, shift.id + '/tickets', t, device, 201, t.operationId);
  const opened = await owner.post('/reports/export', {});
  const closed = await devicePost(
    owner,
    shift.id + '/close',
    { sequence: 1, remaining: [{ skuId, quantity: 1 }], countedCents: 5500 },
    device,
  );
  assert.equal(closed.varianceCents, 1);
  const final = await owner.post('/reports/export', {});
  for (const snapshot of [opened, final]) {
    const exported = snapshot.datasets.register_shifts[0];
    assert.equal(exported.id, shift.id);
    assert.equal(exported.opening_cents, '5000');
    assert.equal(snapshot.datasets.payment_events[0].amount_cents, '499');
    assert.deepEqual(Object.keys(exported).sort(), [
      'closed_at',
      'counted_cents',
      'expected_cents',
      'id',
      'location_id',
      'member_id',
      'name',
      'opened_at',
      'opening_cents',
    ]);
    assert.ok(!JSON.stringify(snapshot).includes(device));
  }
  const current = opened.datasets.register_shifts[0];
  assert.deepEqual(
    [current.closed_at, current.counted_cents, current.expected_cents],
    [null, null, null],
  );
  const settled = final.datasets.register_shifts[0];
  assert.ok(settled.closed_at);
  assert.deepEqual([settled.counted_cents, settled.expected_cents], ['5500', '5499']);
});
