# Feature Specification · 007 Register shifts and disconnected sales

Created 2026-12-24 · Local selling milestone

Give cashiers a checkout register with controlled stock that keeps working during an outage and reconciles every receipt on return.

## User Scenarios & Testing

### User Story 1 — Balance a shift (Priority P1)

An authorized cashier opens the register with an opening float, scans items, prints a test receipt and closes with a counted amount.

**Independent acceptance test**

Start with 50.00, sell a 4.99 item for 5.00 with zero tax, print the receipt and count 54.00. Show 0.99 short and retain the reconciliation.

### User Story 2 — Sell within a disconnected allocation (Priority P2)

The cashier checks out cash sales against stock specifically issued to this register before losing connectivity.

**Independent acceptance test**

Allocate three packs, verify the main store cannot sell them, disconnect, sell two, reopen the device and see the receipt and one remaining pack. Reject a further two. Reconnect, replay and return the single unused unit exactly once.

### User Story 3 — Handle pending card exceptions (Priority P3)

A cashier exercises a supported-reader simulation and a manager resolves a later decline.

**Independent acceptance test**

Reject offline card acceptance unless enabled for the local simulation and within its limit. Issue a pending receipt when enabled. Replay to the server, simulate a decline, see the balance due without stock restoration, then record replacement cash once.

### Edge Cases

Overlapping tabs, browser restart, interrupted synchronization, missing sequence, duplicate replay, wrong employee, wrong retailer, invalid allocation and unresolved card must be evident. Do not silently recycle an allocation or erase unsynchronized work.

## Requirements

### Functional Requirements

- **FR-001** An active owner, manager or cashier may open a local register shift for the selected store. Track opening cash, net tender, counted close, variance and operator. Support exact SKU scans, touch selection, test receipts and browser printing.
- **FR-002** Grant an exclusive non-expiring quantity per physical SKU to a device and operator. Subtract it from all shared availability including bundles. Support device sales of individual items and bundles from frozen offers. Never reissue unaccounted units.
- **FR-003** Record offline cash sales and new remaining quantities durably as one action before acknowledging. Recover sales after a restart, serialize competing checkouts, synchronize in sequence once and release remaining units only on confirmed close.
- **FR-004** Block offline cards by default. A clearly labeled reader simulation may accept pending test transactions within configured count and amount limits. Managers can simulate settlement or decline and resolve an outstanding balance. Never store any card details or automatically return goods on decline.
- **FR-005** Reject unauthorized device, operator, location, ticket and tenant substitutions. Do not accept close with a missing ticket, stock discrepancy or outstanding card balance. Measure exact lookup p95 against 300 ms on a documented synthetic workload.

### Key Entities

A shift belongs to a retailer, location, cashier and device. It has a frozen allocation, sale sequence, durable local tickets, synchronization progress and one cash count. A pending tender has a separate settlement path.

## Success Criteria

### Measurable Outcomes

All receipts survive restart and lost responses without double deduction. The three-pack trial leaves one unsold pack. Declined deferred tenders remain due until reconciled. A second register cannot spend the same allocation. Record a repeatable lookup measurement.

## Assumptions

Local disconnected register qualification with synthetic inventory. A real reader, Android installation, drawer, printer driver, processing limit policy and production risk approval need hardware qualification. This exercise excludes real card acceptance.

## Clarifications

### Session 2026-12-24

The owner wants cash and supported cards during outages. Lightspeed is the current checkout system. Reader model and provider arrangement are unconfirmed. Test disconnected behavior locally and label every card outcome simulated. A lost device requires investigation before any release. No critical scope ambiguity remains for the local demonstration.
