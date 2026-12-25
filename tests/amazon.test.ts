import { test } from 'node:test';
import assert from 'node:assert/strict';
import { standardRule } from '@card/contracts';
import { fixture, stockItem } from './support.ts';
import {
  draft,
  balance,
  activate,
  purchase,
  proposal,
  channelData,
  decision,
  currentJob,
  shipOne,
} from './channel-fixture.ts';
const api = await fixture();
test('Amazon existing-product example uses the seller channel price and merchant stock, rejecting invalid identities', async () => {
  const { owner, locationId } = await api.store();
  const sku = await stockItem(owner, locationId, 'PACK', 3);
  await owner.post('/pricing', {
    skuId: sku,
    version: 0,
    channel: 'amazon',
    rule: { ...standardRule, overrideCents: 650 },
    costCents: 299,
  });
  const body = draft(locationId, sku, 2, 'amazon', 'MY-PACK');
  for (const change of [
    { asin: '12345' },
    { asin: 'TEST00000x' },
    { asin: 'TEST0000010' },
    { productType: '' },
    { productType: '_BAD' },
    { fulfillment: 'FBA' },
  ])
    await owner.post('/channels/preview', { ...body, profile: { ...body.profile, ...change } }, 400);
  const { message } = await owner.post('/channels/preview', body);
  assert.equal(message.simulation, true);
  assert.equal(message.mode, 'VALIDATION_PREVIEW');
  assert.equal(message.sku, 'MY-PACK');
  assert.equal(message.body.productType, 'COLLECTIBLE_CARD');
  assert.equal(message.body.requirements, 'LISTING_OFFER_ONLY');
  const attrs = message.body.attributes;
  assert.equal(attrs.merchant_suggested_asin[0].value, body.profile.asin);
  assert.equal(attrs.condition_type[0].value, 'new_new');
  const price = attrs.purchasable_offer[0];
  assert.equal(price.currency, 'USD');
  assert.equal(price.our_price[0].schedule[0].value_with_tax, 6.5);
  assert.deepEqual(attrs.fulfillment_availability, [
    { fulfillment_channel_code: 'DEFAULT', quantity: 2 },
  ]);
  assert.doesNotMatch(JSON.stringify(message), /costCents|299/);
  assert.equal((await balance(owner, sku)).reserved, 0);
});

test('processing can fail later and only a fresh verification updates a previously published price', async () => {
  const { owner, locationId } = await api.store();
  const skuId = await stockItem(owner, locationId, 'STARS', 4);
  const body = proposal(locationId, skuId, 2, 'amazon');
  await owner.post('/channels/listings', body);
  const sent = await decision(owner, await currentJob(owner, locationId), 'submit');
  assert.match(sent.history.at(-1)!.note, /accepted for processing/i);
  const blocked = await decision(owner, sent, 'reject');
  assert.match(blocked.history.at(-1)!.note, /listing issue/i);
  assert.equal((await balance(owner, skuId)).reserved, 2);
  const get = async () => (await channelData(owner, locationId)).listings[0]!;
  const earlier = purchase({ ...(await get()), verifiedRevision: 1, priceCents: 499 });
  const waiting = await owner.post('/channels/events', earlier);
  assert.equal(waiting.state, 'waiting');
  const retryPath = '/channels/events/' + waiting.id + '/retry';
  assert.equal((await owner.post(retryPath, { locationId })).reviewable, true);
  assert.equal((await owner.get('/orders?locationId=' + locationId)).orders.length, 0);
  const verified = await decision(
    owner,
    await decision(owner, await decision(owner, blocked, 'retry'), 'submit'),
    'verify',
    { observed: 2 },
  );
  assert.equal(verified.state, 'confirmed');
  await owner.post(retryPath, { locationId, confirmNoSale: earlier.orderRef }, 409);
  const retried = await owner.post(retryPath, { locationId });
  await owner.post(retryPath, { locationId }, 409);
  assert.equal(retried.state, 'applied');
  await owner.post('/pricing', {
    skuId,
    version: 0,
    channel: 'amazon',
    rule: { ...standardRule, overrideCents: 625 },
  });
  const initial = await get();
  assert.deepEqual([initial.confirmed, initial.currentPriceCents, initial.priceCents], [1, 625, 499]);
  await owner.post('/channels/listings', { ...body, version: initial.version, quantity: 1 }, 409);
  const next = await activate(owner, {
    ...body,
    version: initial.version,
    quantity: 1,
    priceCents: 625,
  });
  assert.equal(next.priceCents, 625);
  assert.ok(next.verifiedRevision > initial.verifiedRevision);
});

test('Amazon order item and package references stay linked and the imported price remains the verified one', async () => {
  const { owner, locationId } = await api.store();
  const skuId = await stockItem(owner, locationId, 'GALAXY', 4);
  const offer = await activate(owner, proposal(locationId, skuId, 3, 'amazon'));
  await owner.post('/pricing', {
    skuId,
    version: 0,
    channel: 'amazon',
    rule: { ...standardRule, overrideCents: 725 },
  });
  const event = purchase(offer, 1, 'AMZ-10');
  const applied = await owner.post('/channels/events', event);
  assert.equal(applied.state, 'applied');
  assert.equal(
    (await owner.post('/channels/events', { ...event, eventId: 'RESEND' })).state,
    'duplicate',
  );
  assert.equal(
    (await owner.post('/channels/events', purchase(offer, 2, 'AMZ-10', 'DIFFERENT'))).state,
    'conflict',
  );
  const { orders } = await owner.get('/orders?locationId=' + locationId);
  assert.equal(orders.length, 1);
  assert.equal(orders[0].lines[0].priceCents, 499);
  const draft = await shipOne(owner, applied.orderId, offer);
  assert.equal(draft.amazonOrderId, 'AMZ-10');
  assert.deepEqual(draft.packageDetail, {
    carrierCode: 'UPS',
    trackingNumber: 'TEST-123',
    orderItems: [{ orderItemId: 'LINE-1', quantity: 1 }],
  });
  assert.deepEqual(await balance(owner, skuId), { onHand: 3, reserved: 2, available: 1 });
});
