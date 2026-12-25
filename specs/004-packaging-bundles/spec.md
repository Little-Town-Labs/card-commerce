# Feature Specification · 004 Opening sealed stock and selling shared components

Created 2026-12-24 · Local inventory milestone

Sell intact packaging, loose units, multipacks and mixed bundles without creating phantom inventory.

## User Scenarios & Testing

### User Story 1 — Open sealed packages (Priority P1)

Staff turn intact cases into boxes or boxes into loose units.

**Independent acceptance test**

Define a case of six boxes and a box of 36 packs. Open a case and one box. Expect zero cases, five boxes and 36 packs.

### User Story 2 — Create a virtual bundle (Priority P2)

Staff combine quantities into multipacks or mixed offers.

**Independent acceptance test**

With 36 packs and five sleeves, create an offer of three packs plus one sleeve. It advertises five at this store and owns no physical stock.

### User Story 3 — Exercise shared checkout (Priority P3)

Cashiers test the basket against competing stock needs.

**Independent acceptance test**

Sell two mixed offers and a loose pack together. Check for 29 packs, three sleeves and an unchanged sealed balance. Replay the sale and confirm no second deduction.

### Edge Cases

Reject empty, cyclic, repeated, nested virtual, foreign and nonpositive components. Reject insufficient stock across the combined basket. Opening can consume only intact, unreserved units. Retry and simultaneous sale attempts cannot double consume.

## Requirements

### Functional Requirements

- **FR-001** Catalog staff can define a single immediate child SKU and yield per sealed parent. Prevent cycles. Inventory staff opening N intact parents must debit N and credit N times the yield atomically.
- **FR-002** Catalog staff can create a priced virtual offer with one or more distinct physical components, each requiring a positive integer. Support multipacks and mixed offers. No direct stock posting to an offer.
- **FR-003** Calculate offer availability per store as the smallest whole number of builds across available component quantities. Show components and update every affected quantity after holds, openings, transfers and sales.
- **FR-004** Allow a cashier, manager or owner to simulate a mixed basket using the same reservation and stock rules as a single item. Combine duplicate component demand before checking availability. Commit all lines once or none, record prices and show a test receipt.
- **FR-005** Enforce retailer isolation and permissions in every operation. Provide history and reconciliation for physical effects and never send an actual charge, order or publication.

### Key Entities

An opening definition transforms stock one way. A virtual SKU references physical quantities. A test sale retains offer lines and physical debits.

## Success Criteria

### Measurable Outcomes

Case opening, split packaging, three-pack offers and mixed bundles give the expected quantities above. In repeated simultaneous single-versus-bundle sales for the same last component exactly one succeeds with no partial deductions. An identical retry returns the same receipt.

## Assumptions

Definitions are stable in this milestone. No assembly of sealed packages, nested virtual offers, real tender or live fulfillment.

## Clarifications

### Session 2026-12-24

The store sells real sealed boxes and can break boxes into packs. An unopened package must remain a separate physical SKU until opened. A calculated multipack never owns stock. No critical scope ambiguity remains for the local demonstration.
