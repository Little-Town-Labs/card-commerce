# Feature Specification · 010 Shared marketplace controls

Created 2026-12-24 · Local marketplace milestone

Reserve physical stock for external offers and let a manager rehearse listing, failure, order and reconciliation workflows without contacting a marketplace.

## User Scenarios & Testing

### User Story 1 — Reserve stock for an offer (Priority P1)

A manager assigns explicit quantities from one location to a channel. A queued update prevents other channels, bundles and registers from promising the same items.

**Independent acceptance test**

Start with five packs. Queue a listing of two two-pack kits. Confirm one pack is free for other channels. Reject a second two-pack listing and a second register allocation of two packs. Only one of two racing allocations of the last pack succeeds.

### User Story 2 — Recover a failed or delayed update (Priority P2)

A manager can distinguish queued, failed, submitted and verified changes. The store keeps selling unaffected stock. A reduction releases units only on verified success.

**Independent acceptance test**

Simulate a transport outage then retry and submit the same offer. Verify no duplicate listing appears. Lower the allocation to zero and reject a stale confirmation. Confirm the current revision, then verify the units are free. Repeat with a rejected increase and explicitly discard that change. With two register tabs, delay a successful reply until after a denial. Confirm no new offline sale. Recover a different pending basket only at its own total.

### User Story 3 — Process orders once and reconcile exceptions (Priority P3)

Staff can import a paid test order, identify duplicates, reconcile a cancellation that arrived first and track the order through shipping or refund.

**Independent acceptance test**

Receive cancellation before the sale, then the sale twice. Reprocess the waiting cancellation. Confirm a single order, refund and stock restoration. Ship a second order and check the tracking update is queued. Flag oversold or mismatched events without any negative stock.

### Edge Cases

Cover shared kit components, stale prices, wrong retailer, reused order identifiers with changed line details, wrong location, missing authorization, an unacknowledged shipment and price changes during listing preparation. Include the two multi-writer orderings split from 006 and 007.

## Requirements

### Functional Requirements

- **FR-001** Restrict marketplace controls to owners and managers. Bind a mapping to one retailer, marketplace, store location, sellable SKU and unique external SKU. Allow the same external identities at other retailers. Reject invalid amounts, mappings and cross-tenant references.
- **FR-002** Reserve the greater exposure of a current listing and a pending allocation in physical units in the inventory transaction. Count bundle components and all other commitments. No sales channel may use those units while reserved. A listing reduction releases units only after verified confirmation.
- **FR-003** Persist an outgoing request with its revision and result history. Support replay, a failed delivery and retry, accepted processing, verified success, explicit rejection and resolution. Ignore no conflicts silently. Reject older or competing decisions and expose unresolved differences to the operator. Delayed channel or register decisions must not override newer denials or show one amount while recovering another.
- **FR-004** Deduplicate incoming event and marketplace order references independently. In one operation consume the confirmed allocation, record one test marketplace tender and one existing order with its confirmed price, cost, components, tax and shipping. Route missing, stale, oversold, conflicting or out-of-order events to a visible reconciliation path.
- **FR-005** Make an early full cancellation retryable. Reverse only unfulfilled orders once through the original order rules. Queue acknowledgment, shipment with tracking, cancellation and return updates atomically with their local effects and support repeat-safe decisions. Keep simulation explicit.

### Key Entities

A listing binds a store offer to a seller reference. Its allocation has a confirmed quantity and an outstanding request. Outbound work records an attempt history. Inbound operations reconcile an event identity and a separate order identity. Each imported order links to the original shipment and settlement records.

## Success Criteria

### Measurable Outcomes

No test sequence produces negative or duplicated stock, order, shipment or reversal. Verified allocation, held stock, physical movements and tender history reconcile for all three channels. A channel outage does not prevent an unrelated counter sale.

## Assumptions

Local US seller-fulfilled simulations for eBay, Amazon and Walmart. Start with one location per mapping and one synthetic seller per channel per retailer. No API credentials, callbacks, live orders, listings or buyer data.

## Clarifications

### Session 2026-12-24

Use exclusive quantities to avoid overselling during a connection loss. Treat a submitted update as unverified. A manual test runner supplies external decisions. Use internal simulated order events with complete line items, synthetic tax and shipping. A late request with a disputed price or a changed offer is for review. The current anonymous seller profile uses the local retailer as the only channel account. No authentication outside local test identities. No critical scope ambiguity remains for the local demonstration.
