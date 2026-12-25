import { test } from 'node:test';
import { randomUUID, randomBytes } from 'node:crypto';
import assert from 'node:assert/strict';
import { standardRule, type Preview, type OrderList, type InboxEntry } from '@card/contracts';
import { shopFixture, guest, guestOrder } from './shop-fixture.ts';
import { fixture, stockItem, race } from './support.ts';
import {
  purchase,
  balance,
  channelData,
  draft,
  proposal,
  target,
  decision,
  currentJob,
  activate,
} from './channel-fixture.ts';
const api = await fixture();
const path = '/channels/listings';
test('listing preview stays private and read-only, then a kit blocks both another marketplace and an offline allocation', async () => {
  const { owner, locationId } = await api.store();
  const pack = await stockItem(owner, locationId, 'PACK', 5);
  const { id: kit } = await owner.post('/bundles', {
    name: 'Pair',
    collection: 'Test',
    variant: 'Standard',
    art: 'Ocean',
    code: 'PAIR',
    barcode: null,
    priceCents: 850,
    components: [{ skuId: pack, quantity: 2 }],
  });
  const input = draft(locationId, kit);
  const preview: Preview = await owner.post('/channels/preview', input);
  assert.equal(preview.priceCents, 850);
  assert.equal(preview.available, 2);
  assert.equal(preview.held, 2);
  assert.deepEqual(preview.parts, [{ code: 'PACK', quantity: 4 }]);
  assert.deepEqual(await balance(owner, pack), { available: 5, onHand: 5, reserved: 0 });
  assert.equal((await channelData(owner, locationId)).jobs.length, 0);
  await owner.post('/pricing', {
    skuId: kit,
    version: 0,
    channel: 'ebay',
    rule: { ...standardRule, overrideCents: 799 },
  });
  await owner.post(path, { ...input, priceCents: 850 }, 409);
  const key = randomUUID(),
    body = { ...input, priceCents: 799 };
  const result = await owner.post(path, body, 201, key);
  assert.deepEqual(await owner.post(path, body, 201, key), result);
  await owner.post(path, { ...body, quantity: 1 }, 409, key);
  await owner.post(path, body, 409);
  const data = await channelData(owner, locationId);
  assert.equal(data.prices[kit]!.ebay, 799);
  assert.equal(data.jobs.length, 1);
  assert.equal(data.jobs[0]!.state, 'queued');
  assert.equal(data.jobs[0]!.history.length, 1);
  assert.equal(data.listings[0]!.pendingJobId, data.jobs[0]!.id);
  assert.equal(data.listings[0]!.priceCents, null);
  assert.doesNotMatch(JSON.stringify(data), /costCents|proposal|snapshot/);
  assert.deepEqual(await balance(owner, pack), { available: 1, onHand: 5, reserved: 4 });
  await owner.post(path, { ...proposal(locationId, kit, 1, 'amazon'), priceCents: 850 }, 409);
  await owner.post('/sales', { locationId, items: [{ skuId: pack, quantity: 2 }] }, 409);
  const res = await fetch(owner.url + '/register/open', {
    method: 'POST',
    headers: {
      cookie: owner.cookie,
      'x-card-action': '1',
      'idempotency-key': randomUUID(),
      'content-type': 'application/json',
      'x-card-device': randomBytes(32).toString('hex'),
    },
    body: JSON.stringify({
      name: 'Till',
      locationId,
      openingCents: 0,
      reader: null,
      units: [{ skuId: pack, quantity: 2 }],
    }),
  });
  assert.equal(res.status, 409);
  const replies = await race(owner, [
    [path, proposal(locationId, pack, 1, 'amazon')],
    ['/holds', { locationId, items: [{ skuId: pack, quantity: 1 }] }],
  ]);
  assert.deepEqual(replies.map((r) => r.status).sort(), [201, 409]);
  assert.deepEqual(await balance(owner, pack), { available: 0, onHand: 5, reserved: 5 });
});

test('marketplace identities are unique within a retailer and scoped to a location, with owner or manager access', async () => {
  const a = await api.store(),
    b = await api.store();
  const item = await stockItem(a.owner, a.locationId, 'MY-PACK', 5);
  const other = await stockItem(a.owner, a.locationId, 'OTHER', 5);
  const match = await stockItem(b.owner, b.locationId, 'MY-PACK', 3);
  const body = proposal(a.locationId, item);
  await a.owner.post(path, { ...body, quantity: 0 }, 400);
  await a.owner.post(path, { ...body, profile: { secret: 'unsupported' } }, 400);
  await a.owner.post(path, { ...body, locationId: b.locationId }, 404);
  await b.owner.post(path, { ...body, locationId: b.locationId }, 404);
  await a.owner.post(path, body);
  const { id: otherLocation } = await a.owner.post('/locations', { name: 'Other' });
  await a.owner.post(path, { ...body, locationId: otherLocation }, 409);
  await a.owner.post(path, { ...body, skuId: other }, 409);
  await a.owner.post(path, { ...body, externalSku: 'CHANGED' }, 409);
  await b.owner.post(path, proposal(b.locationId, match));
  await b.owner.get('/channels?locationId=' + a.locationId, 404);
  assert.equal((await channelData(b.owner, b.locationId)).listings[0]!.skuId, match);
  const staff = api.client();
  await staff.get('/channels?locationId=' + a.locationId, 401);
  await staff.login('cashier');
  await staff.get('/channels?locationId=' + a.locationId, 403);
  await staff.post(path, body, 403);
  await staff.login('manager');
  const loc = (await staff.workspace()).locationId;
  await channelData(staff, loc);
});

test('an outage permits other sales, retries use one job, a submitted withdrawal releases nothing until verified', async () => {
  const { owner, locationId } = await api.store();
  const sku = await stockItem(owner, locationId, 'STAR', 5);
  const input = proposal(locationId, sku, 4);
  await owner.post(path, input);
  const queued = await currentJob(owner, locationId);
  await decision(owner, queued, 'verify', { observed: 4 }, 409);
  const down = await decision(owner, queued, 'outage');
  assert.equal(down.state, 'failed');
  await owner.post('/sales', { locationId, items: [{ skuId: sku, quantity: 1 }] });
  assert.deepEqual(await balance(owner, sku), { available: 0, onHand: 4, reserved: 4 });
  await decision(owner, down, 'submit', {}, 409);
  const retry = await decision(owner, down, 'retry');
  const key = randomUUID();
  const submitted = await decision(owner, retry, 'submit', {}, 201, key);
  assert.deepEqual(await decision(owner, retry, 'submit', {}, 201, key), submitted);
  await decision(owner, queued, 'outage', {}, 409);
  assert.equal(submitted.state, 'submitted');
  await decision(owner, submitted, 'verify', {}, 400);
  const seen = await decision(owner, submitted, 'verify', { observed: 3 });
  assert.equal(seen.state, 'submitted');
  assert.equal(seen.observed, 3);
  await decision(owner, seen, 'reject', {}, 409);
  const done = await decision(owner, seen, 'verify', { observed: 4 });
  assert.deepEqual(
    done.history.map((h) => h.state),
    ['queued', 'failed', 'queued', 'submitted', 'submitted', 'confirmed'],
  );
  const data = await channelData(owner, locationId);
  const listing = data.listings[0]!;
  assert.equal(listing.confirmed, 4);
  assert.equal(listing.verifiedRevision, 1);
  assert.equal(data.jobs.length, 1);
  await owner.post(path, { ...input, quantity: 0, version: listing.version });
  const lower = await currentJob(owner, locationId);
  const processing = await decision(owner, lower, 'submit');
  await decision(owner, submitted, 'verify', { observed: 4 }, 409);
  await decision(owner, processing, 'discard', {}, 409);
  const mismatch = await decision(owner, processing, 'verify', { observed: 2 });
  assert.equal((await balance(owner, sku)).available, 0);
  await decision(owner, processing, 'verify', { observed: 0 }, 409);
  const body = { action: 'verify', locationId, jobs: [target(mismatch)], observed: 0 };
  const concurrent = await race(owner, [
    ['/channels/decisions', body],
    ['/channels/decisions', body],
  ]);
  assert.deepEqual(concurrent.map((r) => r.status).sort(), [201, 409]);
  assert.deepEqual(await balance(owner, sku), { available: 4, onHand: 4, reserved: 0 });
});
test('only a rejected proposal may be dropped and cross-store or multi-marketplace batch actions fail atomically', async () => {
  const { owner, locationId } = await api.store(),
    b = await api.store();
  const skuId = await stockItem(owner, locationId, 'RIVER', 10);
  const input = proposal(locationId, skuId, 3);
  const listing = await activate(owner, input);
  await owner.post(path, { ...input, version: listing.version, quantity: 5 });
  const job = await currentJob(owner, locationId);
  await owner.post(path, proposal(locationId, skuId, 2, 'amazon'));
  const other = await currentJob(owner, locationId);
  const req = { action: 'submit', locationId, jobs: [target(job), target(other)] };
  await owner.post('/channels/decisions', req, 400);
  await b.owner.post(
    '/channels/decisions',
    { ...req, locationId: b.locationId, jobs: [target(job)] },
    404,
  );
  assert.equal((await currentJob(owner, locationId, job.id)).history.length, 1);
  const processing = await decision(owner, job, 'submit');
  const blocked = await decision(owner, processing, 'reject');
  assert.equal(blocked.state, 'blocked');
  assert.equal((await balance(owner, skuId)).reserved, 7);
  const discarded = await decision(owner, blocked, 'discard');
  assert.equal(discarded.state, 'discarded');
  assert.equal((await balance(owner, skuId)).reserved, 5);
  await decision(owner, blocked, 'retry', {}, 409);
  const restored = (await channelData(owner, locationId)).listings.find((l) => l.id === listing.id)!;
  assert.equal(restored.confirmed, 3);
  assert.equal(restored.verifiedRevision, listing.verifiedRevision);
  assert.equal(restored.pendingJobId, null);
});

const eventPath = '/channels/events';
const setup = async () => {
  const { owner, locationId } = await api.store();
  const skuId = await stockItem(owner, locationId, 'LANTERN', 6);
  const input = proposal(locationId, skuId, 5);
  const listing = await activate(owner, input);
  const read = (): Promise<OrderList> => owner.get('/orders?locationId=' + locationId);
  return { owner, locationId, skuId, input, listing, read };
};
test('a verified-version purchase during a reduction disputes it, then requires retention and reprocessing before another update', async () => {
  const { owner, locationId, skuId, input, listing, read } = await setup();
  const change = { ...input, quantity: 1, version: listing.version };
  await owner.post(path, change);
  const current = await decision(owner, await currentJob(owner, locationId), 'submit');
  const event = purchase(listing, 2);
  const entry: InboxEntry = await owner.post(eventPath, event);
  assert.equal(entry.state, 'waiting');
  assert.match(entry.note, /retained/);
  assert.equal((await read()).orders.length, 0);
  assert.deepEqual(await balance(owner, skuId), { onHand: 6, available: 1, reserved: 5 });
  await decision(owner, current, 'verify', { observed: 1 }, 409);
  const blocked = await currentJob(owner, locationId);
  assert.equal(blocked.state, 'disputed');
  await decision(owner, blocked, 'retain', { observed: 1 }, 409);
  await decision(owner, blocked, 'verify', { observed: 1 }, 409);
  await decision(owner, blocked, 'retain', { observed: 5 });
  const mapping = async () => (await channelData(owner, locationId)).listings[0]!;
  await owner.post(path, { ...change, version: (await mapping()).version }, 409);
  const retry = eventPath + '/' + entry.id + '/retry';
  const result = await owner.post(retry, { locationId });
  assert.equal(result.state, 'applied');
  assert.equal((await read()).orders.length, 1);
  assert.deepEqual(await balance(owner, skuId), { onHand: 4, available: 1, reserved: 3 });
  await owner.post(retry, { locationId }, 409);
  assert.equal((await owner.post(eventPath, event)).orderId, result.orderId);
  await activate(owner, { ...change, version: (await mapping()).version });
  assert.deepEqual(await balance(owner, skuId), { onHand: 4, available: 3, reserved: 1 });
});
test('early cancellation, duplicate deliveries and conflicting references cannot duplicate a sale or a refund', async () => {
  const { owner, locationId, skuId, listing, read } = await setup();
  const purchaseEvent = purchase(listing, 2);
  const cancel = {
    kind: 'cancel',
    locationId,
    marketplace: 'ebay',
    eventId: 'EARLY',
    orderRef: purchaseEvent.orderRef,
  };
  const waiting = await owner.post(eventPath, cancel);
  assert.equal(waiting.state, 'waiting');
  const replies = await race(owner, [
    [eventPath, purchaseEvent],
    [eventPath, purchaseEvent],
  ]);
  assert.deepEqual(
    replies.map((r) => r.status),
    [201, 201],
  );
  assert.equal(replies[0]!.data.id, replies[1]!.data.id);
  const sale = replies[0]!.data;
  assert.equal(sale.state, 'applied');
  assert.ok(sale.orderId);
  const duplicate = await owner.post(eventPath, { ...purchaseEvent, eventId: 'RESEND' });
  assert.equal(duplicate.state, 'duplicate');
  assert.equal(duplicate.orderId, sale.orderId);
  const changes = purchase(listing, 1);
  for (const eventId of [purchaseEvent.eventId, 'CHANGED']) {
    assert.equal((await owner.post(eventPath, { ...changes, eventId })).state, 'conflict');
  }
  const { orders } = await read();
  assert.equal(orders.length, 1);
  assert.equal(orders[0]!.totalCents, 1620);
  assert.equal(orders[0]!.payments[0]!.method, 'marketplace');
  const delivery = '/orders/' + sale.orderId + '/fulfillment';
  const units = { items: [{ skuId, quantity: 1 }], locationId };
  await owner.post(delivery, { ...units, action: 'prepare' });
  await owner.post(delivery, { ...units, action: 'ship', carrier: 'UPS', tracking: 'DEMO-99' }, 409);
  const second = await api.store();
  await second.owner.post(
    eventPath + '/' + waiting.id + '/retry',
    { locationId: second.locationId },
    404,
  );
  const reversal = await owner.post(eventPath + '/' + waiting.id + '/retry', { locationId });
  assert.equal(reversal.state, 'applied');
  assert.equal((await owner.post(eventPath, { ...cancel, eventId: 'LATE' })).state, 'duplicate');
  const updated = (await read()).orders[0]!;
  assert.deepEqual(
    updated.payments.map((e) => [e.kind, e.amountCents]),
    [
      ['capture', 1620],
      ['refund', 1620],
    ],
  );
  assert.deepEqual(await balance(owner, skuId), { onHand: 6, available: 3, reserved: 3 });
  const data = await channelData(owner, locationId);
  assert.deepEqual(data.jobs.map((j) => j.kind).sort(), ['acknowledge', 'cancellation', 'listing']);
  assert.equal(data.events.filter((e) => e.state === 'conflict').length, 2);
});
test('order jobs preserve original identifiers, require acknowledgment first, and never ship or refund twice', async () => {
  const { owner, locationId, skuId, listing, read } = await setup();
  const event = purchase(listing, 2);
  const { orderId } = await owner.post(eventPath, event);
  const delivery = '/orders/' + orderId + '/fulfillment';
  const items = [{ skuId, quantity: 1 }];
  await owner.post(delivery, { action: 'prepare', locationId, items });
  const input = { action: 'ship', locationId, items, tracking: 'DEMO-109', carrier: 'UPS' };
  const key = randomUUID();
  await owner.post(delivery, input, 201, key);
  await owner.post(delivery, input, 201, key);
  await owner.post(delivery, input, 409);
  const data = await channelData(owner, locationId);
  const [ship, ack] = data.jobs;
  assert.equal(ship!.kind, 'shipment');
  for (const value of ['UPS', 'DEMO-109', 'ORDER-1', 'LINE-1'])
    assert.ok(JSON.stringify(ship!.message).includes(value));
  assert.equal(ack!.kind, 'acknowledge');
  await decision(owner, ship!, 'submit', {}, 409);
  const ackSent = await decision(owner, ack!, 'submit');
  await decision(owner, ackSent, 'verify');
  const shipSent = await decision(owner, ship!, 'submit');
  assert.equal((await decision(owner, shipSent, 'verify')).state, 'confirmed');
  assert.equal(
    (
      await owner.post(eventPath, {
        kind: 'cancel',
        locationId,
        marketplace: 'ebay',
        eventId: 'LATE',
        orderRef: event.orderRef,
      })
    ).state,
    'conflict',
  );
  const request = { items, restock: true, reason: 'Test return' };
  await owner.post('/orders/' + orderId + '/returns', request);
  await owner.post('/orders/' + orderId + '/returns', request, 409);
  await owner.post(delivery, { action: 'cancel', locationId, items, reason: 'Unshipped' });
  const order = (await read()).orders[0]!;
  assert.equal(order.fulfillments.length, 2);
  assert.deepEqual(
    order.payments.map((p) => p.amountCents),
    [1620, 535, 535],
  );
  assert.deepEqual(
    (await channelData(owner, locationId)).jobs.map((j) => j.kind).sort(),
    ['acknowledge', 'shipment', 'listing', 'return', 'cancellation'].sort(),
  );
  assert.deepEqual(await balance(owner, skuId), { onHand: 6, available: 3, reserved: 3 });
});

test('incomplete, stale, oversold and mixed orders are quarantined atomically and missing listings can be recovered', async () => {
  const { owner, locationId, skuId, listing, read } = await setup();
  const first = purchase(listing);
  const extra = { ...first.items[0]!, lineRef: 'LINE-2', externalSku: 'SECOND' };
  const event = { ...first, items: [...first.items, extra] };
  const waiting: InboxEntry = await owner.post(eventPath, event);
  assert.equal(waiting.state, 'waiting');
  await owner.post(eventPath, { ...first, items: [extra, extra] }, 400);
  await owner.post(eventPath, { ...first, buyer: 'No extra fields' }, 400);
  const { id: other } = await owner.post('/locations', { name: 'Other' });
  let n = 0;
  for (const change of [{ priceCents: 77 }, { revision: 9 }, { quantity: 8 }]) {
    const unique = String(++n);
    const entry = await owner.post(eventPath, {
      ...first,
      orderRef: unique,
      eventId: unique,
      items: [{ ...first.items[0], ...change }],
    });
    assert.equal(entry.state, 'waiting');
  }
  assert.equal(
    (await owner.post(eventPath, { ...first, orderRef: 'OTHER', eventId: 'OTHER', locationId: other }))
      .state,
    'waiting',
  );
  assert.equal((await read()).orders.length, 0);
  assert.equal((await balance(owner, skuId)).reserved, 5);
  const second = await stockItem(owner, locationId, 'SECOND', 1);
  await activate(owner, proposal(locationId, second, 1, 'ebay', 'SECOND'));
  const retry = eventPath + '/' + waiting.id + '/retry';
  await owner.post(retry, { locationId: other }, 404);
  assert.equal((await owner.post(retry, { locationId })).state, 'applied');
  assert.equal((await read()).orders[0]!.lines.length, 2);
  assert.deepEqual(await balance(owner, second), { onHand: 0, reserved: 0, available: 0 });
  assert.deepEqual(await balance(owner, skuId), { onHand: 5, reserved: 4, available: 1 });
  assert.deepEqual((await owner.get('/reconciliation')).differences, []);
});

test('an unmapped line cannot hide a simultaneous withdrawal of another purchased item, in either line order', async () => {
  for (const missingFirst of [true, false]) {
    const { owner, locationId, skuId, listing, input, read } = await setup();
    const withdrawal = { ...input, version: listing.version, quantity: 0 };
    await owner.post(path, withdrawal);
    const processing = await decision(owner, await currentJob(owner, locationId), 'submit');
    const order = purchase(listing, 2);
    const missing = { ...order.items[0]!, lineRef: 'OTHER', externalSku: 'LATE', quantity: 1 };
    if (missingFirst) order.items.unshift(missing);
    else order.items.push(missing);
    const delayed = await owner.post(eventPath, order);
    assert.equal(delayed.state, 'waiting');
    const disputed = await currentJob(owner, locationId, processing.id);
    assert.equal(disputed.state, 'disputed');
    await decision(owner, processing, 'verify', { observed: 0 }, 409);
    await decision(owner, disputed, 'retain', { observed: 5 });
    const retry = eventPath + '/' + delayed.id + '/retry';
    const unresolved = await owner.post(retry, { locationId });
    assert.equal(unresolved.state, 'waiting');
    assert.match(unresolved.note, /LATE/);
    const previous = (await channelData(owner, locationId)).listings[0]!;
    await owner.post(path, { ...withdrawal, version: previous.version }, 409);
    assert.equal((await read()).orders.length, 0);
    assert.equal((await balance(owner, skuId)).reserved, 5);
    const late = await stockItem(owner, locationId, 'LATE', 1);
    await activate(owner, proposal(locationId, late, 1, 'ebay', 'LATE'));
    assert.equal((await owner.post(retry, { locationId })).state, 'applied');
    assert.equal((await read()).orders.length, 1);
    assert.deepEqual(await balance(owner, skuId), { onHand: 4, reserved: 3, available: 1 });
    assert.deepEqual(await balance(owner, late), { onHand: 0, reserved: 0, available: 0 });
  }
});

test('the hosted shop sees pending marketplace exposure and the last unit cannot be allocated by both paths', async () => {
  const shop = await shopFixture(api, 2);
  const { owner, locationId, skuId, site, buyer } = shop;
  await owner.post(path, proposal(locationId, skuId, 1));
  const checkout = (n: number) =>
    guest(api.url, site + '/checkout', buyer, guestOrder(shop.shop, [{ skuId, quantity: n }]));
  assert.equal((await checkout(2)).status, 409);
  const [web, pending] = await Promise.all([
    checkout(1),
    race(owner, [[path, proposal(locationId, skuId, 1, 'walmart')]]),
  ]);
  assert.deepEqual([web.status, pending[0]!.status].sort(), [201, 409]);
  assert.equal((await owner.get(site)).items[0].inStock, false);
  assert.equal((await balance(owner, skuId)).available, 0);
  assert.deepEqual((await owner.get('/reconciliation')).differences, []);
});
test('seller identities can repeat across retailers while a different operator in one retailer gets the original event', async () => {
  const [a, b] = await Promise.all([setup(), setup()]);
  const { code } = await a.owner.post('/invitations', {
    name: 'Mira',
    role: 'manager',
    email: 'mira@example.test',
  });
  const manager = api.client();
  await manager.post('/invitations/accept', { code });
  const event = purchase(a.listing);
  const first = await a.owner.post(eventPath, event);
  const other = await b.owner.post(eventPath, purchase(b.listing));
  assert.notEqual(first.orderId, other.orderId);
  assert.equal((await manager.post(eventPath, event)).orderId, first.orderId);
  assert.equal((await a.read()).orders.length, 1);
  assert.equal((await b.read()).orders.length, 1);
  const history = await channelData(manager, a.locationId);
  assert.equal(history.events.length, 1);
  assert.ok(!JSON.stringify(history).includes(other.orderId));
  const job = history.jobs[0]!;
  await b.owner.post(
    '/channels/decisions',
    { locationId: b.locationId, jobs: [target(job)], action: 'submit' },
    404,
  );
  await a.owner.patch('/members/' + (await manager.workspace()).member.id, { disable: true });
  await manager.post(eventPath, { ...event, eventId: 'NEW' }, 401);
});
test('two parcels and a failed outbound shipment leave one capture, ordered notifications and no second debit', async () => {
  const { owner, skuId, locationId, listing, read } = await setup();
  const event = purchase(listing, 3);
  const { orderId } = await owner.post(eventPath, event);
  const ack = await currentJob(owner, locationId);
  await decision(owner, await decision(owner, ack, 'submit'), 'verify');
  const delivery = '/orders/' + orderId + '/fulfillment';
  await owner.post(delivery, { locationId, action: 'prepare', items: [{ skuId, quantity: 3 }] });
  for (const [number, quantity] of [1, 2].entries()) {
    const body = {
      locationId,
      action: 'ship',
      items: [{ skuId, quantity }],
      carrier: 'Test carrier',
      tracking: 'BOX-' + number,
    };
    const key = randomUUID();
    await owner.post(delivery, body, 201, key);
    await owner.post(delivery, body, 201, key);
  }
  const [second, first] = (await channelData(owner, locationId)).jobs;
  assert.deepEqual([first!.revision, second!.revision], [2, 3]);
  const down = await decision(owner, first!, 'outage');
  await decision(owner, second!, 'submit', {}, 409);
  const retry = await decision(owner, down, 'retry');
  const done = await decision(owner, await decision(owner, retry, 'submit'), 'verify');
  assert.deepEqual(done.message, first!.message);
  await decision(owner, await decision(owner, second!, 'submit'), 'verify');
  const result = (await read()).orders[0]!;
  assert.equal(result.payments.length, 1);
  assert.equal(result.fulfillments.filter((e) => e.kind === 'ship').length, 2);
  assert.deepEqual(await balance(owner, skuId), { onHand: 3, reserved: 2, available: 1 });
  assert.deepEqual((await owner.get('/reconciliation')).differences, []);
});

test('a waiting purchase binds the exact order even before applying it and ignores collision records', async () => {
  const { owner, locationId, skuId, input, listing, read } = await setup();
  const { id: other } = await owner.post('/locations', { name: 'Other' });
  await owner.post(path, { ...input, version: listing.version, quantity: 0 });
  const pending = await decision(owner, await currentJob(owner, locationId), 'submit');
  const first = purchase(listing, 2);
  await owner.post(eventPath, {
    kind: 'cancel',
    marketplace: 'ebay',
    locationId,
    orderRef: 'UNRELATED',
    eventId: 'COLLISION',
  });
  const conflict = await owner.post(eventPath, purchase(listing, 1, first.orderRef, 'COLLISION'));
  assert.equal(conflict.state, 'conflict');
  const received = await owner.post(eventPath, first);
  assert.equal(received.state, 'waiting');
  const blocked = await currentJob(owner, locationId, pending.id);
  await decision(owner, blocked, 'retain', { observed: 5 });
  assert.equal(
    (await owner.post(eventPath, purchase(listing, 1, first.orderRef, 'BODY-CHANGED'))).state,
    'conflict',
  );
  const repeat = await owner.post(eventPath, { ...first, eventId: 'SAME' });
  assert.equal(repeat.state, 'duplicate');
  assert.equal(repeat.orderId, null);
  for (const [i, patch] of [
    { items: purchase(listing).items },
    { taxBps: 500 },
    { shippingCents: 2 },
    { locationId: other },
    { items: [{ ...first.items[0], lineRef: 'OTHER' }] },
  ].entries()) {
    const changed = await owner.post(eventPath, { ...first, ...patch, eventId: 'REV-' + i });
    assert.equal(changed.state, 'conflict');
  }
  assert.equal((await read()).orders.length, 0);
  assert.equal((await balance(owner, skuId)).reserved, 5);
  const retried = await owner.post(eventPath + '/' + received.id + '/retry', { locationId });
  assert.equal(retried.state, 'applied');
  assert.equal((await read()).orders[0]!.lines[0]!.quantity, 2);
  assert.equal((await balance(owner, skuId)).onHand, 4);
});

test('mismatched price or excess units on the active revision still stop withdrawal until explicitly reconciled', async () => {
  for (const problem of [{ priceCents: 498 }, { quantity: 6 }]) {
    const { owner, locationId, skuId, input, listing, read } = await setup();
    const body = { ...input, version: listing.version, quantity: 0 };
    await owner.post(path, body);
    const pending = await decision(owner, await currentJob(owner, locationId), 'submit');
    const sale = purchase(listing);
    const disputed = await owner.post(eventPath, { ...sale, items: [{ ...sale.items[0], ...problem }] });
    assert.equal(disputed.state, 'waiting');
    const job = await currentJob(owner, locationId, pending.id);
    assert.equal(job.state, 'disputed');
    await decision(owner, pending, 'verify', { observed: 0 }, 409);
    const retry = eventPath + '/' + disputed.id + '/retry';
    const denial = { locationId, confirmNoSale: sale.orderRef };
    await owner.post(retry, denial, 409);
    await decision(owner, job, 'retain', { observed: 5 });
    const version = (await channelData(owner, locationId)).listings[0]!.version;
    await owner.post(path, { ...body, version }, 409);
    await owner.post(retry, denial, 409);
    const checked = await owner.post(retry, { locationId });
    assert.equal(checked.state, 'waiting');
    assert.equal(checked.reviewable, true);
    await owner.post(path, { ...body, version }, 409);
    assert.deepEqual(await balance(owner, skuId), { onHand: 6, available: 1, reserved: 5 });
    assert.equal((await read()).orders.length, 0);
    await owner.post(retry, { locationId, confirmNoSale: 'WRONG' }, 409);
    const resolved = await owner.post(retry, denial);
    assert.equal(resolved.state, 'excluded');
    assert.equal((await owner.post(eventPath, { ...sale, eventId: 'MODIFIED' })).state, 'conflict');
    assert.equal((await balance(owner, skuId)).reserved, 5);
    await activate(owner, { ...body, version });
    assert.equal((await balance(owner, skuId)).available, 6);
  }
});
test('a full bin parks a marketplace cancellation and blocks shipping until the entire recipe fits again', async () => {
  const { owner, locationId } = await api.store();
  const a = await stockItem(owner, locationId, 'FULL-A', 6),
    b = await stockItem(owner, locationId, 'FULL-B', 3);
  const { id: kit } = await owner.post('/bundles', {
    name: 'Twin kit',
    collection: 'Test',
    variant: 'Standard',
    art: 'Forest',
    code: 'TWINS',
    barcode: null,
    priceCents: 799,
    components: [
      { skuId: a, quantity: 2 },
      { skuId: b, quantity: 1 },
    ],
  });
  const listing = await activate(owner, { ...proposal(locationId, kit, 2), priceCents: 799 });
  const sale = purchase(listing);
  const { orderId } = await owner.post(eventPath, sale);
  const fulfillment = '/orders/' + orderId + '/fulfillment';
  const selection = { locationId, items: [{ skuId: kit, quantity: 1 }] };
  await owner.post(fulfillment, { ...selection, action: 'prepare' });
  const correct = (quantity: number) =>
    owner.post('/stock', { locationId, skuId: a, action: 'count', quantity, reason: 'Capacity check' });
  await correct(999999);
  const cancel = {
    marketplace: 'ebay',
    locationId,
    orderRef: sale.orderRef,
    eventId: 'OVERFLOW',
    kind: 'cancel',
  };
  const event = await owner.post(eventPath, cancel);
  assert.equal(event.state, 'waiting');
  assert.match(event.note, /capacity|space/i);
  const retry = eventPath + '/' + event.id + '/retry';
  await owner.post(retry, { locationId, confirmNoSale: sale.orderRef }, 409);
  assert.equal((await owner.post(retry, { locationId })).state, 'waiting');
  await owner.post(
    fulfillment,
    { ...selection, action: 'ship', carrier: 'Test carrier', tracking: 'BLOCK-THIS' },
    409,
  );
  const read = async () =>
    ((await owner.get('/orders?locationId=' + locationId)) as OrderList).orders[0]!;
  assert.equal((await read()).payments.length, 1);
  assert.equal((await read()).fulfillments.length, 1);
  assert.equal((await balance(owner, b)).onHand, 2);
  assert.equal(
    (await channelData(owner, locationId)).jobs.filter((j) => j.kind === 'cancellation').length,
    0,
  );
  await correct(999998);
  const key = randomUUID();
  const result = await owner.post(retry, { locationId }, 201, key);
  assert.equal(result.state, 'applied');
  assert.deepEqual(await owner.post(retry, { locationId }, 201, key), result);
  assert.equal((await owner.post(eventPath, cancel)).state, 'applied');
  assert.equal((await balance(owner, b)).onHand, 3);
  assert.equal((await balance(owner, a)).onHand, 1000000);
  assert.equal((await read()).payments.length, 2);
  assert.equal(
    (await channelData(owner, locationId)).jobs.filter((j) => j.kind === 'cancellation').length,
    1,
  );
});
