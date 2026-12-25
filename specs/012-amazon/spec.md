# Feature Specification · 012 Amazon seller fulfilled offers

Created 2026-12-24 · Local marketplace milestone

Test an offer mapped to a sample US catalog entry and retain issues until a separate verification establishes its state.

## User Scenarios & Testing

### User Story 1 — Match a catalog entry (Priority P1)

A manager can preview the proposed seller offer for an existing product identity.

**Independent acceptance test**

Use a US sample ASIN, product type and seller SKU. Verify the preview has the matching identity and channel price. Reject an invalid ASIN and an empty product type.

### User Story 2 — Review listing issues (Priority P2)

A manager can record a failed submission or an issue after processing and then retry.

**Independent acceptance test**

Simulate acceptance followed by a validation issue. Verify that the SKU is held and cannot be sold as a verified marketplace offer. Retry, verify, change the channel price and flag the old price until refreshed.

### User Story 3 — Handle seller fulfillment (Priority P3)

The store imports a test purchase at the confirmed offer price and sees its original seller and line references.

**Independent acceptance test**

Buy one unit twice under the same order ID and different event IDs. Check for one sale. Record shipment, verify the shipping reference and reject a conflicting duplicate.

### Edge Cases

Accepted submission with later failure, seller SKU conflicts, wrong product type, missing match, expired promotion, duplicate event, stale revision and quantity above the listing limit.

## Requirements

### Functional Requirements

- **FR-001** Use a distinct Amazon US seller-fulfilled adapter. Require a 10-character uppercase alphanumeric sample ASIN and a named product type. Do not infer product identity from a scan.
- **FR-002** Show an offer-only preview including the seller SKU, catalog match, product type, condition, USD offer amount and merchant-fulfilled quantity. Keep the preview local and side effect free.
- **FR-003** Separate accepted processing from verified listing outcome, expose later issues and provide retry. Flag differences between confirmed and current channel pricing.
- **FR-004** Apply marketplace orders at the confirmed listing price. Deduplicate by seller order independently of the event and retain order item references in shipment work.
- **FR-005** Reuse the shared tenant, inventory, revision, replay and role checks. Do not grant seller access or imply that an actual validation request passed.

### Key Entities

Seller SKU, ASIN, product type, proposed offer, processing result, verified quantity and seller order item identity.

## Success Criteria

### Measurable Outcomes

The manager can distinguish proposed, submitted, rejected and verified offers, trace a sale at its confirmed price and update an outdated price. Duplicate references do not create a second sale.

## Assumptions

A local seller-fulfilled offer for a synthetic existing US product. Brand approvals, new catalog contributions, bulk feeds, FBA and actual seller permissions remain unqualified.

## Clarifications

### Session 2026-12-24

A sample ASIN only exercises the mapping. Keep processing and later issues visible separately. Never infer live availability from request acceptance. No critical scope ambiguity remains for the local demonstration.
