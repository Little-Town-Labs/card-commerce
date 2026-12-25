# Feature Specification · 011 eBay fixed price offers

Created 2026-12-24 · Local marketplace milestone

Let the pilot rehearse one fixed-price eBay offer per variant or bundle and trace it from inventory through a sample order.

## User Scenarios & Testing

### User Story 1 — Map an inventory item (Priority P1)

A manager supplies the category, merchant location and policy references and previews an item and offer.

**Independent acceptance test**

Choose a sealed pack and verify the preview shows the expected SKU, item condition, location, category, price and all three policies. Reject a missing policy and an auction.

### User Story 2 — Verify publication separately (Priority P2)

A manager distinguishes offer submission from successful publication.

**Independent acceptance test**

Submit a two-unit offer and observe an unverified state. Simulate rejection, retry and confirm publication. Withdraw it. Two units remain held until withdrawal confirmation.

### User Story 3 — Import a fixed-price sale (Priority P3)

A manager can reconcile a sample sale for one mapped item and see the shipment against the order.

**Independent acceptance test**

Import a purchased kit twice, verify one consumption of its components, prepare it and record a test carrier. Check that the outgoing event identifies the external order, line and tracking.

### Edge Cases

Unsupported auction type, missing policy reference, duplicate external SKU, inactive mapping, offer quantity mismatch, repeated order and stale withdrawal.

## Requirements

### Functional Requirements

- **FR-001** Use a distinct US fixed-price adapter. Reject auctions. Require a category number, merchant location and payment, fulfillment and return policy references for the test offer.
- **FR-002** Generate a preview of the inventory item and corresponding fixed-price offer, including the synthetic product image, SKU, title, condition, chosen quantity and price in USD. A preview must not reserve stock.
- **FR-003** Separate submission from verification of a simulated published listing. A rejected update keeps prior commitments until resolved. A confirmed withdrawal frees only unsold units.
- **FR-004** Match external order and line references to the selected SKU and consume any underlying components once. Carry the original external identifiers to tracking updates.
- **FR-005** Apply shared permissions, revisions, stock and duplicate controls. Mark every provider result local and never send the example.

### Key Entities

External SKU, inventory item, category, location, business policies, offer revision, external order and item reference.

## Success Criteria

### Measurable Outcomes

The positive fixed-price trial yields one verified local listing and one test order. Invalid or repeated trials produce no duplicate order or stock effect. The merchant can inspect the offer and see remaining stock and unverified work.

## Assumptions

Each variant is a separate fixed-price listing. Auction migration, multi-variation group publishing, real images and use of a seller account need separate qualification.

## Clarifications

### Session 2026-12-24

Use synthetic policy references with an explicit marketplace label. Existing eBay listings remain owned by the incumbent system. No critical scope ambiguity remains for the local demonstration.
