# Feature Specification · 005 Channel prices, promotions and cost

Created 2026-12-24 · Local selling milestone

Let managers price the same stock differently at the counter, on the store website and on each marketplace. Staff need a reliable price without disclosing costs to shoppers.

## User Scenarios & Testing

### User Story 1 — Price an offer per channel (Priority P1)

An owner or manager sets a channel price for a product or bundle while keeping a common fallback.

**Independent acceptance test**

Price a 5.00 pack at 4.75 on the website and 5.50 on eBay. Check the counter stays at 5.00. Remove the website override and confirm it follows the base price.

### User Story 2 — Apply a single promotion (Priority P2)

An owner or manager sets one percentage offer on a channel, optionally within a time window.

**Independent acceptance test**

Apply 10% to a 4.99 counter offer. Confirm 4.49 during the promotion, 4.99 outside it and no second discount at checkout. Changing the price while the basket is open requires a new confirmation.

### User Story 3 — Understand cost (Priority P3)

A manager records the standard unit cost of physical products to see the cost of virtual offers.

**Independent acceptance test**

Set one component to 2.00 and another to 1.25. A two-plus-one kit costs 5.25. Remove the second cost and confirm the kit has unknown cost. Cashiers must never see cost.

### Edge Cases

Reject malformed amounts, reversed date ranges, discounts over 100%, unauthorized requests and conflicting edits based on a stale version. A zero cost is known. A missing cost is unknown.

## Requirements

### Functional Requirements

- **FR-001** Only active owners and managers may maintain and view costs, overrides and promotion rules for their retailer. An edit must leave an attributable record. Repeating a request cannot apply it twice.
- **FR-002** Support counter, website, eBay, Amazon and Walmart prices for each SKU. Use the catalog amount if no channel price is set. No publication is implied.
- **FR-003** Apply at most one discount to the channel price. The start is inclusive and end exclusive. Round the final USD price to the nearest cent per unit, halves upward. Refuse a stale price at confirmation without changing stock or tender.
- **FR-004** Calculate the standard cost of a bundle from its physical recipe. An unknown component makes the total unknown. Each channel uses the same physical costs.
- **FR-005** Cashiers see the effective counter price. Preserve the price paid on receipts and require no marketplace or payment connection.

### Key Entities

One price rule per SKU and channel. One optional standard cost per physical SKU. Promotion windows use absolute times. Orders preserve sale-time amounts separately.

## Success Criteria

### Measurable Outcomes

The three example calculations hold exactly. Two editors using the same starting version cannot overwrite each other. No cost appears in an ordinary cashier response. A stale price conflict has zero inventory effects.

## Assumptions

These are retailer-defined USD prices for sealed items, accessories and bundles. No automatic marketplace price sourcing, stacking, loyalty or accounting inventory valuation method.

## Clarifications

### Session 2026-12-24

The common catalog price remains editable under existing catalog permissions. Pricing rules and costs require management. The pilot assumes one percentage promotion per SKU per channel and simple standard cost for comparison. No critical scope ambiguity remains for the local demonstration.
