# Feature Specification · 003 Stock, reservations and movement history

Created 2026-12-24 · Local inventory milestone

Explain every physical quantity per retailer and location and stop two sales from reserving the same stock.

## User Scenarios & Testing

### User Story 1 — Receive and count (Priority P1)

An inventory worker scans and receives units or records a correction.

**Independent acceptance test**

Receive 12 packs, repeat the same submission, count 10 with a reason. History explains +12 and −2 exactly once.

### User Story 2 — Move stock (Priority P2)

Staff move units to another store.

**Independent acceptance test**

Transfer three of the ten packs and see seven and three. A request for eight more must fail at both ends.

### User Story 3 — Reserve and release (Priority P3)

A cashier holds stock for checkout and can release it.

**Independent acceptance test**

Hold two of three available units. Competing holds cannot overbook. Cancel or expire the hold and recover the two.

### Edge Cases

Reject negative or fractional movements, zero transfers, the same origin and destination, insufficient unreserved units and foreign references. Reusing an operation for different content must report a conflict.

## Requirements

### Functional Requirements

- **FR-001** Use a ledger per location and physical SKU. Authorized staff can receive a positive quantity or set a counted nonnegative balance with a reason. Preserve prior history and actor.
- **FR-002** Transfers between locations of the same retailer subtract and add the same quantity or change neither. Every stock action has a unique retry identity that must not repeat effects.
- **FR-003** Cashiers, managers and owners may reserve available stock for 15 minutes, release it, or let it expire. No negative availability, expired hold consumption or double release is permitted.
- **FR-004** All active staff can see on hand, reserved and available separately for the selected location, and dated history. A reconciliation check must detect a balance divergence.
- **FR-005** A counted adjustment, transfer or reservation that competes for the final unit must not undercut any active hold. Cross-business and unauthorized actions leave no side effects.

### Key Entities

A movement records a signed delta. A balance contains physical stock. A hold reserves one or more physical lines until released, sold or expired.

## Success Criteria

### Measurable Outcomes

After retries and concurrent holds, total physical stock equals the ledger sum at each location and reserved units never exceed on hand. A failed transfer changes zero rows of history. An expired hold restores availability without operator action.

## Assumptions

Immediate internal transfers. No live payments, shipping, provider publication or offline stock allocation. A count of the current balance does not warrant an entry.

## Clarifications

### Session 2026-12-24

Use the same inventory for the register and hosted channels. Location quantities remain separate. A 15-minute checkout hold is a local pilot default. No critical scope ambiguity remains for the local demonstration.
