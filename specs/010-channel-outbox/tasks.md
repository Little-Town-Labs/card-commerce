# Tasks · Shared marketplace controls

## Setup

- [x] T001 Define scoped listing, job, revision, event and decision contracts in packages/contracts/src/channels.ts.

## Foundation

- [x] T002 Create db/010-channels.sql with tenant policies, constraints, grants, immutable event history and an extension of stock_reservations. Add stores and reservation logic in apps/api/src/channel-data.ts. Enforce the two linked revision requirements from 006 and 007 T010 in apps/web/app/tender.tsx and apps/web/app/till. First reproduce both stale tab outcomes in tests/browser/channels.spec.ts per FR-003, then rerun the checks with the fixes.

## User story 1 · Reserve stock for an offer

A manager assigns explicit quantities from one location to a channel. A queued update prevents other channels, bundles and registers from promising the same items. Start with five packs. Queue a listing of two two-pack kits. Confirm one pack is free for other channels. Reject a second two-pack listing and a second register allocation of two packs. Only one of two racing allocations of the last pack succeeds.

- [x] T003 [US1] Add a focused positive and failure case in tests/channels.test.ts for FR-001, FR-002.
- [x] T004 [US1] Implement listing preview, mapping and reservation in apps/api/src/channels.ts, apps/api/src/channel-data.ts and apps/web/app/channels.tsx. Use provider profiles in packages/contracts/src and adapter boundaries in apps/api/src/channel-adapters.ts (FR-001, FR-002).

## User story 2 · Recover a failed or delayed update

A manager can distinguish queued, failed, submitted and verified changes. The store keeps selling unaffected stock. A reduction releases units only on verified success. Simulate a transport outage then retry and submit the same offer. Verify no duplicate listing appears. Lower the allocation to zero and reject a stale confirmation. Confirm the current revision, then verify the units are free. Repeat with a rejected increase and explicitly discard that change. With two register tabs, delay a successful reply until after a denial. Confirm no new offline sale. Recover a different pending basket only at its own total.

- [x] T005 [US2] Add a focused positive and failure case in tests/channels.test.ts for FR-002, FR-003.
- [x] T006 [US2] Implement job transition and reconciliation controls in apps/api/src/channel-jobs.ts and apps/web/app/channel-jobs.tsx. Test a sale during reduction, requiring retention of the prior revision and reprocessing before a fresh proposal (FR-002, FR-003).

## User story 3 · Process orders once and reconcile exceptions

Staff can import a paid test order, identify duplicates, reconcile a cancellation that arrived first and track the order through shipping or refund. Receive cancellation before the sale, then the sale twice. Reprocess the waiting cancellation. Confirm a single order, refund and stock restoration. Ship a second order and check the tracking update is queued. Flag oversold or mismatched events without any negative stock.

- [x] T007 [US3] Add a focused positive and failure case in tests/channels.test.ts for FR-001, FR-004, FR-005.
- [x] T008 [US3] Post normalized orders and reversals through apps/api/src/channel-events.ts, apps/api/src/checkout.ts, apps/api/src/orders.ts and apps/api/src/fulfillment.ts. Expose inbox recovery in apps/web/app/channel-events.tsx (FR-001, FR-004, FR-005).

## Integration

- [x] T009 Exercise the user flows in tests/browser/channels.spec.ts, record scope and recovery in README.md, and run pnpm verify.

## Dependencies and execution

Complete 009-fulfillment first. T001 → T002 → T003/T004 → T005/T006 → T007/T008 → T009. Within each pair write the test before implementation. Deliver US1 first. For every story, design the API and UI test cases independently, then serialize edits to shared files. No parallel writes. Lead owns edits, integration and acceptance. R02 reviews readiness and R03 reviews final work under [delivery assignments](../010-channel-outbox/delivery.md).

## Completion checks

T001–T002 require pnpm install and a successful fresh schema boot on local PostgreSQL with Node 24, pnpm 11 and Docker. T003–T008 use pnpm test for the named file scenarios and pnpm typecheck with no diagnostics. Expect a failing new scenario before its implementation, followed by passing success and refusal paths. T009 runs pnpm verify including the Next build and Playwright desktop/mobile checks with Chromium. Only disposable local test databases may be changed by checks. No provider calls, credential handling, deployment, publication or checkout of legacy code.
