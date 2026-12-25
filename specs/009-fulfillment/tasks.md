# Tasks · Shipping and local pickup

## Setup

- [x] T001 Define fulfillment actions, method checks and status projection in packages/contracts/src/fulfillment.ts.

## Foundation

- [x] T002 Extend the event model from db/006-orders.sql and shared access checks in apps/api/src/orders.ts with shipment metadata and role-limited projections.

## User story 1 · Ship part of an order

A fulfillment worker can prepare and ship one or more outstanding units and record tracking. Buy three items for shipping, prepare and ship two with fictional tracking. Confirm that one remains and that neither preparation nor shipping reduces stock again.

- [x] T003 [US1] Add a focused positive and failure case in tests/fulfillment.test.ts for FR-001, FR-002, FR-004.
- [x] T004 [US1] Implement prepare, pack, ship and status in apps/api/src/fulfillment.ts and apps/web/app/orders.tsx (FR-001, FR-002, FR-004).

## User story 2 · Hand over local pickup

A fulfillment worker stages the order for pickup before handing it over. Create a pickup order. Reject shipping and early collection. Mark it ready, collect it once, and reject repeated collection. Check the buyer's status.

- [x] T005 [US2] Add a focused positive and failure case in tests/fulfillment.test.ts for FR-001, FR-002, FR-005.
- [x] T006 [US2] Handle ready and pickup transitions in apps/api/src/fulfillment.ts and apps/web/app/orders.tsx with guest status in apps/web/app/shop/[slug]/page.tsx (FR-001, FR-002, FR-005).

## User story 3 · Cancel remaining quantities

A manager cancels unfulfilled units and reconciles stock and tender. Cancel the remaining item in the partially shipped order. Refund its original taxable amount and return its components. In a fully canceled unshipped order also refund the delivery fee. Check the quantity and payment histories.

- [x] T007 [US3] Add a focused positive and failure case in tests/fulfillment.test.ts for FR-003, FR-004, FR-005.
- [x] T008 [US3] Connect cancellation, stock restoration, full fee reversal and reconciliation in apps/api/src/fulfillment.ts, apps/api/src/orders.ts and apps/web/app/orders.tsx (FR-003, FR-004, FR-005).

## Integration

- [x] T009 Exercise the user flows in tests/browser/selling.spec.ts, record scope and recovery in README.md, and run pnpm verify.

## Dependencies and execution

Complete 008-storefront first. T001 → T002 → T003/T004 → T005/T006 → T007/T008 → T009. Within each pair write the test before implementation. Deliver US1 first. For every story, design the API and UI test cases independently, then serialize edits to shared files. No parallel writes. Lead owns edits, integration and acceptance. R02 reviews readiness and R03 reviews final work under [delivery assignments](../005-pricing/delivery.md).

## Completion checks

T001–T002 require pnpm install and a successful fresh schema boot on local PostgreSQL with Node 24, pnpm 11 and Docker. T003–T008 use pnpm test for the named file scenarios and pnpm typecheck with no diagnostics. Expect a failing new scenario before its implementation, followed by passing success and refusal paths. T009 runs pnpm verify including the Next build and Playwright desktop/mobile checks with Chromium. Only disposable local test databases may be changed by checks. No provider calls, credential handling, deployment, publication or checkout of legacy code.
