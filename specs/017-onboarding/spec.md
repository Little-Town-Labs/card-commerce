# Feature Specification · 017 Retailer onboarding and subscription simulation

Created 2026-12-24 · Local adoption milestone

Help an independent retailer set up its first store and test a subscription lifecycle without storing a payment method, charging anyone or disrupting sales.

## User Scenarios & Testing

### User Story 1 — Open an independent business (Priority P1)

A new demo retailer owner can create a store and see progress toward a first sale.

**Independent acceptance test**

Create a second retailer, check it has no inherited products, stock, team or billing records, visit its setup steps, receive a product and complete a test sale. Switch back and verify the original retailer is unchanged.

### User Story 2 — Try a plan and renewal (Priority P2)

An owner supplies a fictional monthly test amount and can rehearse plan activation, renewal and a declined payment.

**Independent acceptance test**

Inspect the amount before activating the sample subscription. Replaying the same test renewal cannot issue two invoices. A failed renewal stays unpaid until a separate test retry. Never request bank or card details.

### User Story 3 — Cancel safely (Priority P3)

An owner can cancel the sample subscription while keeping records, local sales and export available.

**Independent acceptance test**

Try cancellation as a manager, then as the owner. Keep old invoices and the audit trail visible. Reject stale renewal requests. Replay an outstanding register ticket and export business records after cancellation.

### Edge Cases

Cover empty retailers, named time zones, an owner with several stores, stale tabs, wrong membership, overlapping renewal attempts, cancellation with unresolved device work and accidental live payment fields.

## Requirements

### Functional Requirements

- **FR-001** Provide an owner-only setup checklist linked to existing location, team, merchandise, register, storefront and pilot settings. Calculate actual progress for the selected retailer, identify an empty catalog and a first completed sale, and distinguish optional work.
- **FR-002** New retailers must retain isolated ownership, locations and records across account switches. Reuse existing synthetic invitations, guards and owner permissions. Prevent managers or unrelated tenants from reading or changing subscription data.
- **FR-003** Use a test-only monthly plan with an owner-selected fictional USD amount. Show the amount and require an explicit activation. Separate simulated subscription activity from merchandise sales and payments. Never collect payment credentials or call a billing service.
- **FR-004** Record activation, renewal, failure, recovery and cancellation with an immutable, attributable history. Use expected versions and operation keys. A retry resolves the original failed invoice exactly once. Retain unpaid invoices on cancellation.
- **FR-005** Keep inventory, register synchronization, returns, reporting and owner export available regardless of demo subscription status. Include subscription history in that retailer’s export. Clarify the untouched production approvals for terms and billing.

### Key Entities

Setup progress derives from the retailer’s existing records. Each retailer owns one independent test subscription. Dated events identify its amount, version, invoice reference, actor and payment outcome.

## Success Criteria

### Measurable Outcomes

New retailer setup reflects actual local actions. Stale, repeated, unauthorized or cross-tenant actions create no extra billing effects. All demo records remain exportable after cancellation and no demo event results in a charge.

## Assumptions

Use one rehearsal plan with a fictional amount chosen by the owner. All renewals are manual simulations. Subscription status has no enforcement effect on business operations.

## Clarifications

### Session 2026-12-24

A new retailer starts in a local trial. Demonstrate one monthly term per explicit simulated renewal. No pricing policy, automatic billing, real entitlement decision, payment credential or live account is implied. No critical scope ambiguity remains for the local demonstration.
