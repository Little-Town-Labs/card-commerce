# Feature Specification · 013 Walmart item and inventory feeds

Created 2026-12-24 · Local marketplace milestone

Let a manager rehearse a US seller-fulfilled item, inventory by fulfillment node and partial processing outcomes before any seller integration.

## User Scenarios & Testing

### User Story 1 — Prepare a seller-fulfilled item (Priority P1)

A manager maps a sample GTIN, item type and fulfillment node to an external SKU.

**Independent acceptance test**

Preview a sealed item using a test GTIN and node. Confirm the setup feed and node quantity match the selected SKU. Reject a bad check digit and missing ship node.

### User Story 2 — Reconcile a partially successful feed (Priority P2)

A manager can see separate results for items submitted in the same batch and retry only a failed item.

**Independent acceptance test**

Submit two sample items as one feed. Report one verified item and another with an item-level issue. Verify that success of the first does not release or confirm the other. Retry only the second and compare node stock.

### User Story 3 — Acknowledge a purchase order (Priority P3)

A manager can process a purchase, see its acknowledgment and link the subsequent shipment.

**Independent acceptance test**

Accept the same purchase order twice. Verify one sale and one acknowledgment. Ship the line and verify the node, order line and tracking on the pending shipment work.

### Edge Cases

Invalid identifier, feed processed while one item is pending, mismatched node quantity, duplicated purchase order, stale retry, wrong retailer and conflicting item ID.

## Requirements

### Functional Requirements

- **FR-001** Use a distinct US seller-fulfilled Walmart adapter requiring a valid 14-digit sample GTIN with check digit, named product type and fulfillment node. Exemptions are outside the trial.
- **FR-002** Show a local item setup feed and separate node inventory projection with the selected USD price and quantity. A preview makes no reservation.
- **FR-003** Group pending submissions into a feed. Track processing per SKU and expose the feed reference. A failed or pending item must not inherit another item's success. Retry single items and check the observed node quantity.
- **FR-004** Link a seller purchase order and line references to a single local order. Preserve the node, order and line on acknowledgment and shipment work. Reject conflicting repeats.
- **FR-005** Enforce shared tenant, inventory, role and revision checks. Use only fictional feed, order and shipping data with no live communication.

### Key Entities

Product identifier, product type, ship node, setup feed, per-item status, purchase order, line and acknowledgment.

## Success Criteria

### Measurable Outcomes

One feed can carry both verified and blocked items, and retry changes only the failed item. Repeated purchases do not duplicate acknowledgment or inventory effects. A node discrepancy remains visible until reconciled.

## Assumptions

One synthetic US node per mapping and local seller fulfillment. WFS, exemption requests, real feed schema certification, credentials and live feeds are excluded.

## Clarifications

### Session 2026-12-24

Require a sample GTIN rather than assuming an exemption. Feed acceptance and item status remain distinct. Use simulated node counts for verification. No critical scope ambiguity remains for the local demonstration.
