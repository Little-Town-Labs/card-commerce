# Tasks · Amazon seller fulfilled offers

## Setup

- [x] T001 Add the existing-product input schema and sample seller profile in packages/contracts/src/amazon.ts.

## Foundation

- [x] T002 Introduce the Amazon adapter in apps/api/src/amazon.ts and register validation through apps/api/src/channel-adapters.ts.

## User story 1 · Match a catalog entry

A manager can preview the proposed seller offer for an existing product identity. Use a US sample ASIN, product type and seller SKU. Verify the preview has the matching identity and channel price. Reject an invalid ASIN and an empty product type.

- [x] T003 [US1] Add a focused positive and failure case in tests/amazon.test.ts for FR-001, FR-002, FR-005.
- [x] T004 [US1] Generate merchant offer examples in apps/api/src/amazon.ts and add seller fields to apps/web/app/channel-profiles.tsx (FR-001, FR-002, FR-005).

## User story 2 · Review listing issues

A manager can record a failed submission or an issue after processing and then retry. Simulate acceptance followed by a validation issue. Verify that the SKU is held and cannot be sold as a verified marketplace offer. Retry, verify, change the channel price and flag the old price until refreshed.

- [x] T005 [US2] Add a focused positive and failure case in tests/amazon.test.ts for FR-003, FR-005.
- [x] T006 [US2] Support processing outcomes, listing issues and price refresh in apps/api/src/amazon.ts and apps/web/app/channels.tsx (FR-003, FR-005).

## User story 3 · Handle seller fulfillment

The store imports a test purchase at the confirmed offer price and sees its original seller and line references. Buy one unit twice under the same order ID and different event IDs. Check for one sale. Record shipment, verify the shipping reference and reject a conflicting duplicate.

- [x] T007 [US3] Add a focused positive and failure case in tests/amazon.test.ts for FR-004, FR-005.
- [x] T008 [US3] Map original seller order and item references to shipment payloads in apps/api/src/amazon.ts and integrate through apps/api/src/channel-events.ts (FR-004, FR-005).

## Integration

- [x] T009 Exercise the user flows in tests/browser/channels.spec.ts, record scope and recovery in README.md, and run pnpm verify.

## Dependencies and execution

Complete 011-ebay first. T001 → T002 → T003/T004 → T005/T006 → T007/T008 → T009. Within each pair write the test before implementation. Deliver US1 first. For every story, design the API and UI test cases independently, then serialize edits to shared files. No parallel writes. Lead owns edits, integration and acceptance. R02 reviews readiness and R03 reviews final work under [delivery assignments](../010-channel-outbox/delivery.md).

## Completion checks

T001–T002 require pnpm install and a successful fresh schema boot on local PostgreSQL with Node 24, pnpm 11 and Docker. T003–T008 use pnpm test for the named file scenarios and pnpm typecheck with no diagnostics. Expect a failing new scenario before its implementation, followed by passing success and refusal paths. T009 runs pnpm verify including the Next build and Playwright desktop/mobile checks with Chromium. Only disposable local test databases may be changed by checks. No provider calls, credential handling, deployment, publication or checkout of legacy code.
