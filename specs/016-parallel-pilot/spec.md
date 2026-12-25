# Feature Specification · 016 Parallel operation and rollback rehearsal

Created 2026-12-24 · Local adoption milestone

Give the pilot owner evidence for a coordinated decision about all three incumbents while preventing the demo from switching any real system.

## User Scenarios & Testing

### User Story 1 — Compare daily operations (Priority P1)

An owner records one completed store day of synthetic evidence from Cart.com, Shopify and Lightspeed. The app calculates the corresponding local figures and highlights mismatches.

**Independent acceptance test**

Compare an order count, tax, payment total and physical balances. Change one SKU while preserving total units. The discrepancy must be specific to the day, source and SKU. Keep corrections alongside earlier observations.

### User Story 2 — Check the full pilot period (Priority P2)

An owner can tell which days are missing or still disagree and which operational checks remain open.

**Independent acceptance test**

Provide 29 matching days and a gap, then supply a mismatched day. Both periods remain incomplete. Correct the day, verify a continuous 30-day window and change the underlying evidence. The owner can inspect what changed. No real cutover control appears.

### User Story 3 — Rehearse rollback (Priority P3)

A store owner can record a boundary, make further test sales and verify a reconstruction that accounts for subsequent commitments and cash flow.

**Independent acceptance test**

Take a checkpoint, record a purchase and refund, and show an operation list with exact quantities and money after the boundary. Confirm the reconstruction against current records. Change the ledger and verify older rehearsal evidence is now stale. Never write a sale back to an incumbent.

### Edge Cases

Cover missing and duplicated days, no activity, changes of store time zone, wrong location, a partial refund, a canceled shipment, a hold or register still open, stale rollback evidence, an unresolved marketplace exception and rejected roles.

## Requirements

### Functional Requirements

- **FR-001** Only an owner can record or view the rehearsal for one tenant location. Compare complete local calendar days with normalized observations for Cart.com marketplace sales and inventory, Shopify web sales and Lightspeed counter sales. Include per-SKU closing quantities, order counts, net payments and net tax. Identify source-specific differences.
- **FR-002** Require a dated source reference, preserve prior observations on correction, deduplicate retries and use only the latest evidence for each day and source. Re-evaluate local evidence for the most recent 30 completed consecutive days. Never treat missing evidence as a successful comparison.
- **FR-003** Capture an attributable checkpoint and reconstruct stock, sales, payments and fulfillment after that boundary. Provide the list of affected operations, verify against current records, invalidate stale rehearsals and preserve the original ledger. Never transmit records.
- **FR-004** Show blockers for a short or mismatched period, stale evidence, unreconciled work, unqualified devices, migration, staff readiness, rollback and the owner’s independent authorization. No empty demo can establish production readiness.
- **FR-005** Keep all three incumbents authoritative together. Report simulation status only. Provide a practical coordinated freeze, verification, switch and rollback runbook covering transactions received after the boundary. Exclude live switches, writes and automatic approvals.

### Key Entities

A dated comparison belongs to a retailer, a location, a source and the operating time zone. Checkpoints and rehearsals record immutable boundaries. An operator verifies new activity against a reconstructed position.

## Success Criteria

### Measurable Outcomes

No missing date or wrong source value passes the 30-day comparison. A changed SKU is detected even when total quantity matches. A valid synthetic rehearsal includes every recorded post-boundary movement and payment once. No result can change an incumbent system.

## Assumptions

Use normalized fictional comparisons from the workstation only. No real 30-day activity, staff acceptance, production readiness, credentials, publication or switch is claimed.

## Clarifications

### Session 2026-12-24

Count the most recent 30 complete days ending yesterday in the store’s time zone. Use dated references for all three systems, including expressly supplied zero-activity days. Keep the owner’s real go or no-go decision outside this software. No critical scope ambiguity remains for the local demonstration.
