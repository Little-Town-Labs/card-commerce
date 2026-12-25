import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ebayExample } from '@card/contracts';
import { fixture, stockItem } from './support.ts';
import {
  activate,
  purchase,
  shipOne,
  balance,
  draft,
  channelData,
  proposal,
  decision,
  currentJob,
} from './channel-fixture.ts';
const api = await fixture();
test('eBay previews a US fixed-price inventory item and separate offer, rejecting auctions and missing policies', async () => {
  const { owner, locationId } = await api.store();
  const sku = await stockItem(owner, locationId, 'RARE', 5, 1205);
  const body = draft(locationId, sku, 2, 'ebay', 'SELLER-1');
  const route = '/channels/preview';
  for (const change of [
    { format: 'AUCTION' },
    { categoryId: '22A' },
    { marketplaceId: 'EBAY_UK' },
    { paymentPolicyId: undefined },
    { returnPolicyId: undefined },
    { fulfillmentPolicyId: undefined },
    { merchantLocationKey: undefined },
  ])
    await owner.post(route, { ...body, profile: { ...body.profile, ...change } }, 400);
  const preview = await owner.post(route, body);
  const { inventoryItem, offer, simulation } = preview.message;
  assert.equal(simulation, true);
  assert.equal(inventoryItem.sku, 'SELLER-1');
  assert.equal(inventoryItem.condition, 'NEW');
  assert.equal(inventoryItem.product.title, 'Sample RARE');
  assert.match(inventoryItem.product.imageUrls[0], /^https:\/\/card.example.invalid\//);
  assert.equal(inventoryItem.availability.shipToLocationAvailability.quantity, 2);
  assert.equal(offer.format, 'FIXED_PRICE');
  assert.equal(offer.marketplaceId, 'EBAY_US');
  assert.equal(offer.sku, inventoryItem.sku);
  assert.equal(offer.availableQuantity, 2);
  assert.equal(offer.merchantLocationKey, ebayExample.merchantLocationKey);
  assert.equal(offer.categoryId, ebayExample.categoryId);
  assert.deepEqual(offer.pricingSummary.price, { currency: 'USD', value: '12.05' });
  assert.deepEqual(offer.listingPolicies, {
    paymentPolicyId: 'PAY-101',
    fulfillmentPolicyId: 'SHIP-102',
    returnPolicyId: 'RET-103',
  });
  assert.equal((await balance(owner, sku)).reserved, 0);
  assert.equal((await channelData(owner, locationId)).jobs.length, 0);
});

test('simulated eBay publication, rejection, retry and withdrawal require separate evidence', async () => {
  const { owner, locationId } = await api.store();
  const skuId = await stockItem(owner, locationId, 'BOOSTER', 2);
  const input = proposal(locationId, skuId);
  await owner.post('/channels/listings', input);
  const queued = await currentJob(owner, locationId);
  assert.equal(queued.message.intent, 'PUBLISH_OFFER');
  const sent = await decision(owner, queued, 'submit');
  assert.match(sent.history.at(-1)!.note, /publication pending/i);
  const get = async () => (await channelData(owner, locationId)).listings[0]!;
  assert.equal((await get()).confirmed, 0);
  const rejected = await decision(owner, sent, 'reject');
  assert.equal((await balance(owner, skuId)).available, 0);
  const retry = await decision(owner, rejected, 'retry');
  const accepted = await decision(owner, retry, 'submit');
  const verified = await decision(owner, accepted, 'verify', { observed: 2 });
  assert.match(verified.history.at(-1)!.note, /published/i);
  const version = (await get()).version;
  const withdraw = { ...input, quantity: 0, version };
  await owner.post(
    '/channels/listings',
    { ...withdraw, profile: { ...ebayExample, categoryId: '222' } },
    409,
  );
  await owner.post('/channels/listings', withdraw);
  const removing = await decision(owner, await currentJob(owner, locationId), 'submit');
  assert.equal(removing.message.intent, 'WITHDRAW_OFFER');
  assert.equal((await balance(owner, skuId)).available, 0);
  const gone = await decision(owner, removing, 'verify', { observed: 0 });
  assert.match(gone.history.at(-1)!.note, /withdrawn/i);
  assert.equal((await balance(owner, skuId)).available, 2);
});

test('an eBay kit sale consumes its recipe once and maps shipping to the original order and line item', async () => {
  const { owner, locationId } = await api.store();
  const pack = await stockItem(owner, locationId, 'SEALED', 9);
  const { id: kit } = await owner.post('/bundles', {
    name: 'Draft night',
    collection: 'Test',
    variant: 'Standard',
    art: 'Ocean',
    code: 'NIGHT',
    barcode: null,
    priceCents: 1399,
    components: [{ skuId: pack, quantity: 3 }],
  });
  const listing = await activate(owner, {
    ...proposal(locationId, kit, 2, 'ebay', 'E-KIT'),
    priceCents: 1399,
  });
  const sale = purchase(listing, 1, 'EBAY-001');
  const result = await owner.post('/channels/events', sale);
  assert.equal(result.state, 'applied');
  assert.equal(
    (await owner.post('/channels/events', { ...sale, eventId: 'ANOTHER' })).state,
    'duplicate',
  );
  assert.equal(
    (await owner.post('/channels/events', purchase(listing, 2, 'EBAY-001', 'CHANGED'))).state,
    'conflict',
  );
  assert.deepEqual(await balance(owner, pack), { onHand: 6, reserved: 3, available: 3 });
  const message = await shipOne(owner, result.orderId, listing);
  assert.equal(message.simulation, true);
  assert.equal(message.orderId, 'EBAY-001');
  assert.deepEqual(message.shippingFulfillment, {
    shippingCarrierCode: 'UPS',
    trackingNumber: 'TEST-123',
    lineItems: [{ lineItemId: 'LINE-1', quantity: 1 }],
  });
  assert.deepEqual(await balance(owner, pack), { onHand: 6, reserved: 3, available: 3 });
});
