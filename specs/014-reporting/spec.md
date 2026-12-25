# Feature Specification · 014 Retail reporting and data export

Created 2026-12-24 · Local adoption milestone

Let store leadership reconcile sales, tax, payments, costs and physical stock, then take a portable copy of one retailer’s records.

## User Scenarios & Testing

### User Story 1 — Review daily activity (Priority P1)

An owner or manager chooses a store location and date range. The report keeps earned sales, returns and collected payments distinct.

**Independent acceptance test**

Complete a taxed sale and reverse part of it the next day. Each date includes just its own events. Sales plus shipping and tax less refunds agree with settled tenders across the two days. Show unsettled card amounts and keep decline attempts out of receipts.

### User Story 2 — Understand margin and stock (Priority P2)

The report distinguishes cost recorded at sale from current inventory valuation, including unknown costs.

**Independent acceptance test**

Sell a kit, change component costs and return it. Use original cost and original selling price for the reversal. Count remaining packs only once for current value. Treat unknown cost separately from zero. A non-restocked return keeps its original cost.

### User Story 3 — Take a retailer export (Priority P3)

Only the owner can download a structured copy of the store’s business records across its locations.

**Independent acceptance test**

Export a store with orders, merchandise, test customer references, movements, payments and marketplace history. Confirm row counts against the store and exclude another retailer’s rows, staff access material, device keys and guest proofs. A manager can see reports but cannot download the full export.

### Edge Cases

Cover clock changes at the end of daylight saving time, a range without activity, a pending register payment, shipping fee reversal, multiple locations, unknown costs, a kit with several parts and a large valuation beyond ordinary display precision.

## Requirements

### Functional Requirements

- **FR-001** Allow only the owner and managers to view a report. Select one location belonging to the current retailer. Include dates by the retailer’s time zone, reject invalid or inverted ranges and label the time basis.
- **FR-002** Reconcile placed and reversed items, discounts, shipping, tax, captured payments and refunds by channel. Attribute activity to its own posting day. Report pending and declined outcomes distinctly. Do not count an unsuccessful authorization as revenue.
- **FR-003** Show net merchandise and gross margin using costs frozen at the original sale. Deduct restocked costs from cost of goods sold, and leave cost in place on a non-restocked return. Mark unknown values explicitly. Use exact USD amounts.
- **FR-004** Show current physical units, held and available quantities and value by SKU at current cost for the selected location. Exclude virtual bundle stock from asset value and distinguish an unknown cost from a zero cost.
- **FR-005** Provide a versioned, consistent, owner-only retailer export including catalog, recipes, physical stock, movements, customer references, orders, finance history, fulfillment and marketplace records. Preserve source identifiers where present. Omit access material, device proofs and unrelated tenants. Audit the export.

### Key Entities

Reports group dated financial events by their sale channel. A stock row belongs to one physical SKU and a location. A portable record includes the retailer, generation time, currency and related datasets.

## Success Criteria

### Measurable Outcomes

For the test cases, counts and money match the supporting records exactly. No value is reported as fully known when required costs are missing. Exported records belong only to the requesting retailer.

## Assumptions

Use the store’s configured time zone and test USD amounts. An inventory card shows the current position irrespective of the date filter. Customers are the synthetic guest references already in orders.

## Clarifications

### Session 2026-12-24

Use the date of the recorded event, including the server posting date of a replayed offline sale. Gross margin excludes taxes, shipping, overhead and channel fees. Use one structured full export and show separately what operator-only data was intentionally left out. No critical scope ambiguity remains for the local demonstration.
