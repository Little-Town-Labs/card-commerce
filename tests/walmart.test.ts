import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gtin14 } from '@card/contracts';
import { fixture, stockItem } from './support.ts';
import { randomUUID } from 'node:crypto';
import {
  draft,
  balance,
  channelData,
  proposal,
  target,
  currentJob,
  decision,
  activate,
  purchase,
  shipOne,
} from './channel-fixture.ts';
const api = await fixture();
test('Walmart sample item and inventory by ship node share a seller SKU and require a structurally valid GTIN', async () => {
  const { owner, locationId } = await api.store();
  const sku = await stockItem(owner, locationId, 'SLEEVES', 4, 450, 'sleeves');
  const body = draft(locationId, sku, 2, 'walmart', 'SELL-123');
  assert.equal(gtin14.safeParse('00000000000017').success, true);
  for (const change of [
    { gtin: '1234' },
    { gtin: '00000000000000' },
    { gtin: '99900000000015' },
    { gtin: '9990000000001A' },
    { productType: '' },
    { shipNode: undefined },
    { shipNode: 'Space in node' },
  ])
    await owner.post('/channels/preview', { ...body, profile: { ...body.profile, ...change } }, 400);
  const { message } = await owner.post('/channels/preview', body);
  assert.equal(message.simulation, true);
  assert.equal(message.feedType, 'MP_ITEM');
  const item = message.itemSetup.MPItem[0].Orderable;
  assert.equal(item.sku, 'SELL-123');
  assert.deepEqual(item.productIdentifiers, { productIdType: 'GTIN', productId: '99900000000014' });
  assert.equal(item.price, 4.5);
  assert.equal(message.currency, 'USD');
  assert.equal(message.itemSetup.MPItem[0].Visible['Trading Cards'].productName, 'Sample SLEEVES');
  assert.deepEqual(message.nodeInventory, {
    sku: item.sku,
    shipNode: 'TEST-NODE',
    quantity: { unit: 'EACH', amount: 2 },
  });
  assert.equal((await balance(owner, sku)).reserved, 0);
  assert.equal((await channelData(owner, locationId)).jobs.length, 0);
});

test('a mixed-result Walmart feed holds the unresolved SKU, refuses stale batches and verifies the node per item', async () => {
  const { owner, locationId } = await api.store();
  const [a, b] = [
    await stockItem(owner, locationId, 'BLUE', 4),
    await stockItem(owner, locationId, 'WHITE', 3),
  ];
  const first = proposal(locationId, a, 3, 'walmart', 'ITEM-A');
  const second = proposal(locationId, b, 2, 'walmart', 'ITEM-B');
  second.profile = { ...second.profile, gtin: '99900000000021', shipNode: 'SECOND' };
  for (const input of [first, second]) await owner.post('/channels/listings', input);
  const [jobB, jobA] = (await channelData(owner, locationId)).jobs;
  const batch = { locationId, jobs: [target(jobA!), target(jobB!)], action: 'submit' };
  const path = '/channels/decisions',
    key = randomUUID();
  await owner.post(path, { ...batch, jobs: [target(jobA!), { id: jobB!.id, version: 7 }] }, 409);
  assert.equal((await currentJob(owner, locationId, jobA!.id)).state, 'queued');
  const sent = await owner.post(path, batch, 201, key);
  assert.equal(sent.feed.id, key);
  assert.equal(sent.feed.itemSetup.MPItem.length, 2);
  assert.equal(sent.feed.itemSetup.MPItem[0].Orderable.sku, 'ITEM-A');
  assert.equal(sent.feed.itemSetup.MPItem[1].Orderable.sku, 'ITEM-B');
  assert.equal(sent.feed.inventory[1].shipNode, 'SECOND');
  assert.deepEqual(await owner.post(path, batch, 201, key), sent);
  const sentA = await currentJob(owner, locationId, jobA!.id),
    sentB = await currentJob(owner, locationId, jobB!.id);
  assert.equal(sentA.batch, key);
  assert.equal(sentB.batch, key);
  assert.match(sentA.history.at(-1)!.note, /feed.*processing/i);
  await decision(owner, sentA, 'verify', { observed: 3 }, 409);
  await decision(owner, sentA, 'verify', { observed: 3, node: 'SECOND' }, 409);
  await decision(owner, sentA, 'verify', { observed: 3, node: 'TEST-NODE' });
  const blocked = await decision(owner, sentB, 'reject');
  assert.match(blocked.history.at(-1)!.note, /item issue/i);
  const check = async () => (await channelData(owner, locationId)).listings.map((l) => l.confirmed);
  assert.deepEqual(await check(), [3, 0]);
  assert.equal((await balance(owner, b)).reserved, 2);
  const retry = await decision(owner, blocked, 'retry');
  const one = await decision(owner, retry, 'submit');
  assert.notEqual(one.batch, key);
  assert.equal(one.history[1]!.batch, key);
  const wrong = await decision(owner, one, 'verify', { observed: 1, node: 'SECOND' });
  assert.deepEqual(await check(), [3, 0]);
  await decision(owner, wrong, 'verify', { observed: 2, node: 'SECOND' });
  assert.deepEqual(await check(), [3, 2]);
  assert.equal((await currentJob(owner, locationId, jobA!.id)).history.length, 3);
});

test('Walmart order and line references are node-specific in acknowledgment and tracking updates', async () => {
  const { owner, locationId } = await api.store();
  const sku = await stockItem(owner, locationId, 'NODE', 5);
  const input = proposal(locationId, sku, 2, 'walmart');
  const listing = await activate(owner, input);
  const second = await stockItem(owner, locationId, 'NODE2', 1);
  const listing2 = await activate(owner, {
    ...proposal(locationId, second, 1, 'walmart', 'SKU-2'),
    profile: { ...input.profile, shipNode: 'OTHER', gtin: '99900000000021' },
  });
  const event = purchase(listing, 1, 'PO-001');
  const extra = { ...purchase(listing2).items[0]!, lineRef: 'L2' };
  const mixed = await owner.post('/channels/events', {
    ...event,
    eventId: 'MIXED',
    orderRef: 'PO-002',
    items: [...event.items, extra],
  });
  assert.equal(mixed.state, 'waiting');
  assert.equal((await balance(owner, sku)).onHand, 5);
  assert.equal((await balance(owner, second)).onHand, 1);
  const result = await owner.post('/channels/events', event);
  assert.equal(result.state, 'applied');
  const duplicate = await owner.post('/channels/events', { ...event, eventId: 'RESEND' });
  assert.equal(duplicate.state, 'duplicate');
  const conflict = await owner.post('/channels/events', { ...event, eventId: 'CHANGED', node: 'OTHER' });
  assert.equal(conflict.state, 'conflict');
  const ack = await currentJob(owner, locationId);
  assert.equal(ack.kind, 'acknowledge');
  const shipment = await shipOne(owner, result.orderId, listing);
  for (const sample of [ack.message, shipment]) {
    assert.equal(sample.purchaseOrderId, 'PO-001');
    assert.equal(sample.shipNode, 'TEST-NODE');
    assert.deepEqual(sample.orderLines, [{ lineNumber: 'LINE-1', sku: 'DEMO-1', quantity: 1 }]);
  }
  assert.deepEqual(shipment.trackingInfo, { carrierName: 'UPS', trackingNumber: 'TEST-123' });
  assert.equal(
    (await channelData(owner, locationId)).jobs.filter((j) => j.kind === 'acknowledge').length,
    1,
  );
  assert.deepEqual(await balance(owner, sku), { onHand: 4, available: 3, reserved: 1 });
});
