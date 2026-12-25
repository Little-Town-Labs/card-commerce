# Tasks · Order, tender and return history

## Setup

- [x] T001 Define charge, tax, order, refund and event contracts in packages/contracts/src/orders.ts.

## Foundation

- [x] T002 Add db/006-orders.sql with isolated order records, event streams, movement constraints and grants.

## User story 1 · Confirm a basket

The cashier checks a quote, tax estimate and final amount and chooses test cash or a simulated card. Sell two items priced at 4.99 at an illustrative 8% tax with 12.00 in test cash. Check 10.78 due, 1.22 change and one receipt. Reject short cash and enforce the accepted quote.

- [x] T003 [US1] Add a focused positive and failure case in tests/orders.test.ts for FR-001, FR-002.
- [x] T004 [US1] Unify quote validation and sale posting in apps/api/src/orders.ts and apps/api/src/offers.ts with tender confirmation in apps/web/app/register.tsx (FR-001, FR-002).

## User story 2 · Review payments

Staff distinguish successful tender from a decline or a retry and can inspect order history. Simulate a card refusal, verify a declined attempt and unchanged stock. Complete with a new attempt and replay the successful request. Check one stock deduction and one successful tender.

- [x] T005 [US2] Add a focused positive and failure case in tests/orders.test.ts for FR-002, FR-003, FR-005.
- [x] T006 [US2] Expose payments, declines and scoped history in apps/api/src/orders.ts and apps/web/app/orders.tsx with owner settings in apps/web/app/administration.tsx (FR-002, FR-003, FR-005).

## User story 3 · Record a partial return

Owners or managers refund only outstanding units, with a reason and an explicit choice to return items to stock. Sell two kits. Return one for its recorded inclusive amount, restock its original components, then refund the other as damaged without replenishment. Reject a further return or cross-store refund.

- [x] T007 [US3] Add a focused positive and failure case in tests/orders.test.ts for FR-004, FR-005.
- [x] T008 [US3] Enforce original amount, restock and quantity limits on returns in apps/api/src/orders.ts and apps/web/app/orders.tsx (FR-004, FR-005).

## Integration

- [x] T009 Exercise the user flows in tests/browser/selling.spec.ts, record scope and recovery in README.md, and run pnpm verify.

## Dependencies and execution

Complete 005-pricing first. T001 → T002 → T003/T004 → T005/T006 → T007/T008 → T009. Within each pair write the test before implementation. Deliver US1 first. For every story, design the API and UI test cases independently, then serialize edits to shared files. No parallel writes. Lead owns edits, integration and acceptance. R02 reviews readiness and R03 reviews final work under [delivery assignments](../005-pricing/delivery.md).

## Completion checks

T001–T002 require pnpm install and a successful fresh schema boot on local PostgreSQL with Node 24, pnpm 11 and Docker. T003–T008 use pnpm test for the named file scenarios and pnpm typecheck with no diagnostics. Expect a failing new scenario before its implementation, followed by passing success and refusal paths. T009 runs pnpm verify including the Next build and Playwright desktop/mobile checks with Chromium. Only disposable local test databases may be changed by checks. No provider calls, credential handling, deployment, publication or checkout of legacy code.

## Phase 1: Convergence

- [x] T010 Keep displayed price and saved tender bound to the same checkout after concurrent tab updates in apps/web/app/tender.tsx. Cover two unequal baskets and a lost confirmation in tests/browser/channels.spec.ts per FR-001 and FR-002 (partial). Split to 010 T002 for multi-writer ordering.
