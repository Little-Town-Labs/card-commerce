# Tasks · eBay fixed price offers

## Setup

- [x] T001 Add the fixed-price input schema, profile defaults and mapping fields in packages/contracts/src/ebay.ts.

## Foundation

- [x] T002 Introduce the eBay adapter in apps/api/src/ebay.ts and register its validation through apps/api/src/channel-adapters.ts.

## User story 1 · Map an inventory item

A manager supplies the category, merchant location and policy references and previews an item and offer. Choose a sealed pack and verify the preview shows the expected SKU, item condition, location, category, price and all three policies. Reject a missing policy and an auction.

- [x] T003 [US1] Add a focused positive and failure case in tests/ebay.test.ts for FR-001, FR-002, FR-005.
- [x] T004 [US1] Build eBay item and offer preview in apps/api/src/ebay.ts and the form in apps/web/app/channel-profiles.tsx (FR-001, FR-002, FR-005).

## User story 2 · Verify publication separately

A manager distinguishes offer submission from successful publication. Submit a two-unit offer and observe an unverified state. Simulate rejection, retry and confirm publication. Withdraw it. Two units remain held until withdrawal confirmation.

- [x] T005 [US2] Add a focused positive and failure case in tests/ebay.test.ts for FR-003, FR-005.
- [x] T006 [US2] Bind offer publication, rejection and withdrawal stages to apps/api/src/ebay.ts, apps/api/src/channel-jobs.ts and apps/web/app/channel-jobs.tsx (FR-003, FR-005).

## User story 3 · Import a fixed-price sale

A manager can reconcile a sample sale for one mapped item and see the shipment against the order. Import a purchased kit twice, verify one consumption of its components, prepare it and record a test carrier. Check that the outgoing event identifies the external order, line and tracking.

- [x] T007 [US3] Add a focused positive and failure case in tests/ebay.test.ts for FR-004, FR-005.
- [x] T008 [US3] Map order lines and tracking in apps/api/src/ebay.ts and display outgoing work through apps/web/app/channel-jobs.tsx (FR-004, FR-005).

## Integration

- [x] T009 Exercise the user flows in tests/browser/channels.spec.ts, record scope and recovery in README.md, and run pnpm verify.

## Dependencies and execution

Complete 010-channel-outbox first. T001 → T002 → T003/T004 → T005/T006 → T007/T008 → T009. Within each pair write the test before implementation. Deliver US1 first. For every story, design the API and UI test cases independently, then serialize edits to shared files. No parallel writes. Lead owns edits, integration and acceptance. R02 reviews readiness and R03 reviews final work under [delivery assignments](../010-channel-outbox/delivery.md).

## Completion checks

T001–T002 require pnpm install and a successful fresh schema boot on local PostgreSQL with Node 24, pnpm 11 and Docker. T003–T008 use pnpm test for the named file scenarios and pnpm typecheck with no diagnostics. Expect a failing new scenario before its implementation, followed by passing success and refusal paths. T009 runs pnpm verify including the Next build and Playwright desktop/mobile checks with Chromium. Only disposable local test databases may be changed by checks. No provider calls, credential handling, deployment, publication or checkout of legacy code.
