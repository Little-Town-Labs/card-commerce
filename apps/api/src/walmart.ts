import { walmartProfile } from '@card/contracts';
import type { Adapter } from './channel-adapters.js';

export const walmart: Adapter = {
  order: ({ orderRef, lines, kind, node, carrier, tracking, refundCents }) => {
    const orderLines = lines.map(({ lineRef, quantity, externalSku }) => ({
      lineNumber: lineRef,
      sku: externalSku,
      quantity,
    }));
    return {
      purchaseOrderId: orderRef,
      shipNode: node,
      orderLines,
      kind,
      refundCents,
      ...(kind === 'shipment'
        ? { trackingInfo: { carrierName: carrier, trackingNumber: tracking } }
        : {}),
    };
  },
  note: (stage, quantity) => {
    if (stage === 'submitted') return 'Simulated Walmart feed in processing. Verify each item and node.';
    if (stage === 'blocked') return 'Simulated Walmart item issue. Other feed items are unaffected.';
    return 'Simulated Walmart item verified with ' + quantity + ' units at its shipping node.';
  },
  offer: ({ profile, externalSku: sku, priceCents, quantity, title }) => {
    const { productType, shipNode, gtin } = walmartProfile.parse(profile);
    const Orderable = {
      sku,
      productIdentifiers: { productIdType: 'GTIN', productId: gtin },
      price: priceCents / 100,
    };
    const Visible = {
      [productType]: {
        productName: title,
        mainImageUrl: 'https://card.example.invalid/items/' + encodeURIComponent(sku) + '.jpg',
      },
    };
    return {
      feedType: 'MP_ITEM',
      currency: 'USD',
      itemSetup: { MPItem: [{ Orderable, Visible }] },
      nodeInventory: { sku, shipNode, quantity: { unit: 'EACH', amount: quantity } },
    };
  },
};
