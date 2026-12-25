import { amazonProfile } from '@card/contracts';
import type { Adapter } from './channel-adapters.js';

export const amazon: Adapter = {
  order: ({ orderRef, kind, lines, carrier, tracking, refundCents }) => {
    const orderItems = lines.map(({ lineRef, quantity }) => ({ orderItemId: lineRef, quantity }));
    return {
      amazonOrderId: orderRef,
      kind,
      ...(kind === 'shipment'
        ? { packageDetail: { carrierCode: carrier, trackingNumber: tracking, orderItems } }
        : { orderItems, refundCents }),
    };
  },
  note: (stage, quantity) => {
    if (stage === 'submitted')
      return 'Simulated Amazon offer accepted for processing. Verify the listing separately.';
    if (stage === 'blocked')
      return 'Simulated Amazon listing issue. Check the product match before retrying.';
    return 'Simulated Amazon seller offer verified with ' + quantity + ' units.';
  },
  offer: ({ profile, externalSku: sku, priceCents, quantity }) => {
    const { asin, productType } = amazonProfile.parse(profile);
    const marketplace_id = 'TEST_US';
    return {
      mode: 'VALIDATION_PREVIEW',
      sku,
      marketplaceIds: [marketplace_id],
      body: {
        productType,
        requirements: 'LISTING_OFFER_ONLY',
        attributes: {
          merchant_suggested_asin: [{ value: asin, marketplace_id }],
          condition_type: [{ value: 'new_new', marketplace_id }],
          purchasable_offer: [
            {
              currency: 'USD',
              marketplace_id,
              our_price: [{ schedule: [{ value_with_tax: priceCents / 100 }] }],
            },
          ],
          fulfillment_availability: [{ fulfillment_channel_code: 'DEFAULT', quantity }],
        },
      },
    };
  },
};
