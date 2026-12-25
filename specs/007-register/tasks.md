# Tasks · Register shifts and disconnected sales

## Setup

- [x] T001 Define shift contracts and portable ticket transitions in packages/contracts/src/register.ts and the local SQLite device harness in scripts/register-device.mjs.

## Foundation

- [x] T002 Create db/007-register.sql with restricted shifts and allocations, then include outstanding allocations in apps/api/src/catalog.ts.

## User story 1 · Balance a shift

An authorized cashier opens the register with an opening float, scans items, prints a test receipt and closes with a counted amount. Start with 50.00, sell a 4.99 item for 5.00 with zero tax, print the receipt and count 54.00. Show 0.99 short and retain the reconciliation.

- [x] T003 [US1] Add a focused positive and failure case in tests/register.test.ts for FR-001, FR-005.
- [x] T004 [US1] Implement shift creation, count, close, scanning and printable receipts in apps/api/src/register.ts and apps/web/app/register.tsx with measured lookup in tests/register.test.ts (FR-001, FR-005).

## User story 2 · Sell within a disconnected allocation

The cashier checks out cash sales against stock specifically issued to this register before losing connectivity. Allocate three packs, verify the main store cannot sell them, disconnect, sell two, reopen the device and see the receipt and one remaining pack. Reject a further two. Reconnect, replay and return the single unused unit exactly once.

- [x] T005 [US2] Add a focused positive and failure case in tests/register.test.ts for FR-002, FR-003, FR-005.
- [x] T006 [US2] Implement durable quota checkout, offline reload and sequenced replay in apps/web/app/till, apps/web/public/till-worker.js, scripts/register-device.mjs and apps/api/src/register.ts (FR-002, FR-003, FR-005).

## User story 3 · Handle pending card exceptions

A cashier exercises a supported-reader simulation and a manager resolves a later decline. Reject offline card acceptance unless enabled for the local simulation and within its limit. Issue a pending receipt when enabled. Replay to the server, simulate a decline, see the balance due without stock restoration, then record replacement cash once.

- [x] T007 [US3] Add a focused positive and failure case in tests/register.test.ts for FR-004, FR-005.
- [x] T008 [US3] Implement pending, declined and replacement tender handling in apps/api/src/register.ts and apps/web/app/orders.tsx with explicit simulation limits (FR-004, FR-005).

## Integration

- [x] T009 Exercise the user flows in tests/browser/selling.spec.ts, record scope and recovery in README.md, and run pnpm verify.

## Dependencies and execution

Complete 006-orders first. T001 → T002 → T003/T004 → T005/T006 → T007/T008 → T009. Within each pair write the test before implementation. Deliver US1 first. For every story, design the API and UI test cases independently, then serialize edits to shared files. No parallel writes. Lead owns edits, integration and acceptance. R02 reviews readiness and R03 reviews final work under [delivery assignments](../005-pricing/delivery.md).

## Completion checks

T001–T002 require pnpm install and a successful fresh schema boot on local PostgreSQL with Node 24, pnpm 11 and Docker. T003–T008 use pnpm test for the named file scenarios and pnpm typecheck with no diagnostics. Expect a failing new scenario before its implementation, followed by passing success and refusal paths. T009 runs pnpm verify including the Next build and Playwright desktop/mobile checks with Chromium. Only disposable local test databases may be changed by checks. No provider calls, credential handling, deployment, publication or checkout of legacy code.

## Phase 1: Convergence

- [x] T010 Reject an earlier success that races a newer operator denial in apps/web/app/till/store.ts and apps/web/app/till/page.tsx. Cover the delayed response and a subsequent disconnected restart in tests/browser/channels.spec.ts per FR-005 (partial). Split to 010 T002 for multi-writer ordering.
