# Feature Specification · 008 Branded local shop and guest shopping

Created 2026-12-24 · Local selling milestone

Give a retailer a direct shopping site with its own identity, a curated catalog and the same available inventory as the store.

## User Scenarios & Testing

### User Story 1 — Prepare the shop (Priority P1)

An owner chooses a shop address, theme, order location and sellable offers, then enables a local preview.

**Independent acceptance test**

Publish a local preview with two of three products and a bundle. Open the shop without a staff login. Verify only selected offers are visible. Turn it off and verify browsing and checkout stop.

### User Story 2 — Buy directly (Priority P2)

A visitor searches the storefront and purchases a mixed basket using test checkout.

**Independent acceptance test**

Use the phone layout to buy a pack and kit from the same stock, choose pickup or US shipping, inspect the total, confirm and view the test receipt. Try buying the last unit simultaneously at the counter.

### User Story 3 — Find an order again (Priority P3)

A returning guest can inspect just the order from their local checkout.

**Independent acceptance test**

Reload the same browser and see the recent confirmation and fulfillment state. In a new browser the order number alone grants no access. Verify another retailer and a different shopper cannot read it.

### Edge Cases

Do not trust a caller's price, stock, publication status, retailer, delivery fee or order reference. Handle sold-out offers, hidden items, conflicting shop addresses, duplicate checkout, unavailable sites, and stale prices without a partial purchase.

## Requirements

### Functional Requirements

- **FR-001** Only an owner can configure a unique local shop address, displayed name, color, message, location, shipping amount, enabled state and offer list. The storefront must reflect those choices. Keep the administrative interface separate.
- **FR-002** Allow anonymous browsing of the selected storefront with search, distinct variants, prices, available offers and sold-out handling. Do not expose staff data, cost, private stock counts, identifiers of other tenants or internal history.
- **FR-003** Support an editable basket on phone and desktop. At checkout select pickup or US shipping with fictional details, show total and payment simulation, and reserve consumption through the same sale rules as the register.
- **FR-004** Revalidate publication, price, quantity and availability on confirmation. Enforce exactly-once order effects, no double sale across channels, and guest access limited to the originating shopper and shop.
- **FR-005** Show an order receipt with its own current status on return. The synthetic shop must work with or without a staff session. Offer keyboard and touch controls, readable errors and no live provider writes.

### Key Entities

A storefront has a unique address, brand, selected location, delivery fee, visibility and chosen offers. The guest sees a scoped confirmation for their order. Ownership of inventory remains with the retailer.

## Success Criteria

### Measurable Outcomes

Only the curated products are available. One of two competing buyers gets the last component. No order detail can be obtained from an order ID alone. Hidden, disabled and cross-store submissions have no effect.

## Assumptions

Pilot local web address and synthetic guest details only. No production domain or DNS changes, real address, live account, token handling for a provider, card details, email or carrier calls.

## Clarifications

### Session 2026-12-24

The direct hosted store is a replacement for Shopify. This phase implements the guest experience in local preview, with a tenant-specific path. Domain binding, managed identity and production payments remain deployment work. No critical scope ambiguity remains for the local demonstration.
