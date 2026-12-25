# Feature Specification · 006 Order, tender and return history

Created 2026-12-24 · Local selling milestone

Keep what the customer paid, what the store handed over and how much can be refunded consistent with the physical inventory.

## User Scenarios & Testing

### User Story 1 — Confirm a basket (Priority P1)

The cashier checks a quote, tax estimate and final amount and chooses test cash or a simulated card.

**Independent acceptance test**

Sell two items priced at 4.99 at an illustrative 8% tax with 12.00 in test cash. Check 10.78 due, 1.22 change and one receipt. Reject short cash and enforce the accepted quote.

### User Story 2 — Review payments (Priority P2)

Staff distinguish successful tender from a decline or a retry and can inspect order history.

**Independent acceptance test**

Simulate a card refusal, verify a declined attempt and unchanged stock. Complete with a new attempt and replay the successful request. Check one stock deduction and one successful tender.

### User Story 3 — Record a partial return (Priority P3)

Owners or managers refund only outstanding units, with a reason and an explicit choice to return items to stock.

**Independent acceptance test**

Sell two kits. Return one for its recorded inclusive amount, restock its original components, then refund the other as damaged without replenishment. Reject a further return or cross-store refund.

### Edge Cases

A malformed or stale quote, price change, expired hold, duplicate retry, over-refund, invalid actor or unavailable unit cannot partially apply. A tax setting of zero must work. Changed catalog price does not change a refund.

## Requirements

### Functional Requirements

- **FR-001** Calculate server-authoritative USD totals for a mixed basket, one synthetic retailer tax rate on merchandise, and the stated shipping fee when applicable. Round tax per unit to the nearest cent, halves upward. Check every confirmed line, quantity and fee.
- **FR-002** Honor permissions, current holds, shared inventory and stable retry identities. Record immutable sale lines, original physical components and time. Separate order, payment and fulfillment events. Never accept payment card details.
- **FR-003** Support cash with change and a local card outcome. A declined attempt must be visible to authorized staff and have no sale or stock effect. Preserve receipts across reload.
- **FR-004** Enable owner and manager refunds for part or all of the handed-over quantities. Require reason and restock decision. Refund the actual unit amount including tax once, never over the remaining tender. Retain a related event for every outcome.
- **FR-005** Only authorized staff may view orders for their retailer. Show total, channel, payment, lines and fulfillment status and explain refusal paths. Counters complete immediate handover. Store shipping and pickup proceed in 009.

### Key Entities

A sale has immutable lines. One order has one payment history, fulfillment events and possible reversals. A tender records the amount, disposition and method. A return records accepted quantities and inventory disposition.

## Success Criteria

### Measurable Outcomes

The 10.78 sale and 1.22 change reconcile exactly. Replayed, rejected and competing refunds never exceed original paid amounts. Correctly restored units match the physical recipe. Authorization and isolation tests pass.

## Assumptions

Synthetic payments, tax examples and USD only. No actual tax determination, money movement, regulated transaction, customer message or legal receipt. Real payments require a separately qualified processor.

## Clarifications

### Session 2026-12-24

Test cash and simulated card flows use a single tender per purchase. Use one merchant-defined example rate and a separate shipping fee. Default tax is zero until configured. Refund only returned merchandise after handover. Cancellation before handover is distinct. No critical scope ambiguity remains for the local demonstration.
