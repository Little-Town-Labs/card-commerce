# Tasks · Walmart item and inventory feeds

## Setup

- [x] T001 Add GTIN checking, sample node and seller item profile in packages/contracts/src/walmart.ts.

## Foundation

- [x] T002 Introduce the Walmart adapter in apps/api/src/walmart.ts and register validation through apps/api/src/channel-adapters.ts.

## User story 1 · Prepare a seller-fulfilled item

A manager maps a sample GTIN, item type and fulfillment node to an external SKU. Preview a sealed item using a test GTIN and node. Confirm the setup feed and node quantity match the selected SKU. Reject a bad check digit and missing ship node.

- [x] T003 [US1] Add a focused positive and failure case in tests/walmart.test.ts for FR-001, FR-002, FR-005.
- [x] T004 [US1] Generate item and node examples in apps/api/src/walmart.ts and expose the mapping in apps/web/app/channel-profiles.tsx (FR-001, FR-002, FR-005).

## User story 2 · Reconcile a partially successful feed

A manager can see separate results for items submitted in the same batch and retry only a failed item. Submit two sample items as one feed. Report one verified item and another with an item-level issue. Verify that success of the first does not release or confirm the other. Retry only the second and compare node stock.

- [x] T005 [US2] Add a focused positive and failure case in tests/walmart.test.ts for FR-003, FR-005.
- [x] T006 [US2] Implement grouped submission and independent outcomes in apps/api/src/channel-jobs.ts with controls in apps/web/app/channel-jobs.tsx (FR-003, FR-005).

## User story 3 · Acknowledge a purchase order

A manager can process a purchase, see its acknowledgment and link the subsequent shipment. Accept the same purchase order twice. Verify one sale and one acknowledgment. Ship the line and verify the node, order line and tracking on the pending shipment work.

- [x] T007 [US3] Add a focused positive and failure case in tests/walmart.test.ts for FR-004, FR-005.
- [x] T008 [US3] Bind node, purchase order and line references to acknowledgment and shipment in apps/api/src/walmart.ts and apps/api/src/channel-events.ts (FR-004, FR-005).

## Integration

- [x] T009 Exercise the user flows in tests/browser/channels.spec.ts, record scope and recovery in README.md, and run pnpm verify.

## Dependencies and execution

Complete 012-amazon first. T001 → T002 → T003/T004 → T005/T006 → T007/T008 → T009. Within each pair write the test before implementation. Deliver US1 first. For every story, design the API and UI test cases independently, then serialize edits to shared files. No parallel writes. Lead owns edits, integration and acceptance. R02 reviews readiness and R03 reviews final work under [delivery assignments](../010-channel-outbox/delivery.md).

## Completion checks

T001–T002 require pnpm install and a successful fresh schema boot on local PostgreSQL with Node 24, pnpm 11 and Docker. T003–T008 use pnpm test for the named file scenarios and pnpm typecheck with no diagnostics. Expect a failing new scenario before its implementation, followed by passing success and refusal paths. T009 runs pnpm verify including the Next build and Playwright desktop/mobile checks with Chromium. Only disposable local test databases may be changed by checks. No provider calls, credential handling, deployment, publication or checkout of legacy code.
