import { ebayProfile } from '@card/contracts';
import type { Adapter } from './channel-adapters.js';

export const ebay: Adapter = {
  order: ({ kind, orderRef, lines, carrier, tracking, refundCents }) => {
    const lineItems = lines.map(({ lineRef, quantity }) => ({ lineItemId: lineRef, quantity }));
    return {
      orderId: orderRef,
      kind,
      ...(kind === 'shipment'
        ? {
            shippingFulfillment: {
              shippingCarrierCode: carrier,
              trackingNumber: tracking,
              lineItems,
            },
          }
        : { lineItems, refundCents }),
    };
  },
  note: (stage, quantity) => {
    if (stage === 'blocked')
      return 'Simulated eBay offer rejected. Retry the same request or discard the change.';
    if (stage === 'submitted')
      return quantity
        ? 'Submitted in simulation. Publication pending.'
        : 'Withdrawal pending in simulation.';
    return quantity
      ? 'Simulated eBay offer published with ' + quantity + ' units.'
      : 'Simulated eBay offer withdrawn.';
  },
  offer: ({ profile, externalSku: sku, quantity, title, priceCents, collection }) => {
    const { categoryId, merchantLocationKey, marketplaceId, format, ...listingPolicies } =
      ebayProfile.parse(profile);
    const inventoryItem = {
      sku,
      condition: 'NEW',
      availability: { shipToLocationAvailability: { quantity } },
      product: {
        title: Array.from(title).slice(0, 80).join(''),
        aspects: { Set: [collection] },
        imageUrls: ['https://card.example.invalid/items/' + encodeURIComponent(sku) + '.jpg'],
      },
    };
    const offer = {
      sku,
      marketplaceId,
      format,
      categoryId,
      merchantLocationKey,
      listingPolicies,
      listingDuration: 'GTC',
      pricingSummary: { price: { currency: 'USD', value: (priceCents / 100).toFixed(2) } },
      availableQuantity: quantity,
    };
    return { intent: quantity ? 'PUBLISH_OFFER' : 'WITHDRAW_OFFER', inventoryItem, offer };
  },
};
