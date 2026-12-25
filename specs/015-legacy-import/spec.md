# Feature Specification · 015 Source reconciliation and opening stock

Created 2026-12-24 · Local adoption milestone

Rehearse a single opening inventory from synthetic Cart.com, Shopify and Lightspeed extracts. Preserve where every imported record came from.

## User Scenarios & Testing

### User Story 1 — Preview source records (Priority P1)

The owner supplies a small sample file using the published template and can inspect differences before accepting anything.

**Independent acceptance test**

Read three rows for the same physical SKU. Show one proposed item with three source identities. Highlight mismatched prices or counts, missing sources, duplicate source IDs, conflicting product details and existing store codes without writing merchandise.

### User Story 2 — Decide which count to accept (Priority P2)

The owner can explicitly select one source for each resolvable discrepancy and attach a reason.

**Independent acceptance test**

Compare two rows with different prices and an absent third source. Refuse a silent choice and refuse a source without a matching row. Show which source, unit price and count will be used. Require a new preview after editing the file or resolving a blocking duplicate.

### User Story 3 — Apply the reviewed opening (Priority P3)

The owner records new physical items and opening stock exactly once in one location.

**Independent acceptance test**

Apply an approved sample with a sealed product and two accessory variants. Check the stock ledger and export for every source ID and decision. Repeating the request or the input must not duplicate quantities. A competing change must leave the entire batch unapplied.

### Edge Cases

Cover empty files, bad quantities, duplicate barcodes, disagreements about product identity, virtual bundle rows, changed products after preview, simultaneous requests, wrong location, stale review and tenant reuse of the same source identifiers.

## Requirements

### Functional Requirements

- **FR-001** Only an owner can preview, review and apply a normalized synthetic batch for one location. Name Cart.com, Shopify and Lightspeed explicitly. Provide a sample and describe the required fields and local limits. Reject unknown fields including credentials and customer information.
- **FR-002** Group by canonical SKU across the three feeds. Preserve each source ID. Distinguish duplicates, missing sources, price and quantity mismatches, collisions, identity conflicts and unsupported items. Refuse irreconcilable batches. Preview must not change stock or the catalog.
- **FR-003** Require an explicit source and reason for every discrepancy that can be resolved. Select a single stock quantity and unit price per SKU. Never sum mirrors. Bind review to the exact input, location and current collision checks.
- **FR-004** Apply the reviewed new items, variants, source links, provenance and opening movements in one operation. Refuse stale or changed content, never replace existing balances and prevent later replay under another key or location.
- **FR-005** Show committed batch history and source decisions. Include original references and decisions in the retailer export. Enforce isolation and make failures recoverable without a partial application.

### Key Entities

One batch groups source rows and a reviewed plan. A decision selects a source per product. Each imported SKU has a link to every participating original identifier, and any opening count has an attributable stock movement.

## Success Criteria

### Measurable Outcomes

All sample source rows are accounted for. Every accepted SKU creates at most one opening balance. All deliberately inconsistent or duplicate inputs surface a named problem. A replay or failed operation creates no extra merchandise.

## Assumptions

Only fictional normalized US merchandise observations are accepted. Native file formats, real listings, historic sales, customer migration, the Lightspeed edition and provider access are unverified. Import new physical catalog items first. Recreate packaging and virtual offers using existing catalog tools after the import.

## Clarifications

### Session 2026-12-24

Use small additive batches for a local rehearsal. Group variants by identical name, collection and kind within a batch. Resolve divergent quantities and prices by selecting one complete source observation. Correct hard conflicts in the sample and preview again. No contact with incumbent systems. No critical scope ambiguity remains for the local demonstration.
