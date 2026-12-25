# Tasks · Parallel operation and rollback rehearsal

## Setup

- [x] T001 Define typed observations, checkpoint, discrepancy and rehearsal outputs in packages/contracts/src/pilot.ts.

## Foundation

- [x] T002 Add append-only scoped evidence tables in db/016-pilot.sql and register local actions in apps/api/src/pilot.ts and apps/api/src/main.ts.

## User story 1 · Compare daily operations

An owner records one completed store day of synthetic evidence from Cart.com, Shopify and Lightspeed. The app calculates the corresponding local figures and highlights mismatches. Compare an order count, tax, payment total and physical balances. Change one SKU while preserving total units. The discrepancy must be specific to the day, source and SKU. Keep corrections alongside earlier observations.

- [x] T003 [US1] Add a focused positive and failure case in tests/pilot.test.ts for FR-001, FR-002.
- [x] T004 [US1] Implement source comparisons and dates in apps/api/src/comparisons.ts and apps/web/app/pilot.tsx (FR-001, FR-002).

## User story 2 · Check the full pilot period

An owner can tell which days are missing or still disagree and which operational checks remain open. Provide 29 matching days and a gap, then supply a mismatched day. Both periods remain incomplete. Correct the day, verify a continuous 30-day window and change the underlying evidence. The owner can inspect what changed. No real cutover control appears.

- [x] T005 [US2] Add a focused positive and failure case in tests/pilot.test.ts for FR-002, FR-004, FR-005.
- [x] T006 [US2] Evaluate the rolling window and surface open work and external checks in apps/api/src/pilot.ts and apps/web/app/pilot.tsx (FR-002, FR-004, FR-005).

## User story 3 · Rehearse rollback

A store owner can record a boundary, make further test sales and verify a reconstruction that accounts for subsequent commitments and cash flow. Take a checkpoint, record a purchase and refund, and show an operation list with exact quantities and money after the boundary. Confirm the reconstruction against current records. Change the ledger and verify older rehearsal evidence is now stale. Never write a sale back to an incumbent.

- [x] T007 [US3] Add a focused positive and failure case in tests/pilot.test.ts for FR-003, FR-004, FR-005.
- [x] T008 [US3] Implement checkpoint and replay in apps/api/src/rollback.ts, add controls in apps/web/app/pilot.tsx and write docs/parallel-pilot.md with the coordinated runbook (FR-003, FR-004, FR-005).

## Integration

- [x] T009 Exercise the user flows in tests/browser/adoption.spec.ts, record scope and recovery in README.md, and run pnpm verify.

## Dependencies and execution

Complete 015-legacy-import first. T001 → T002 → T003/T004 → T005/T006 → T007/T008 → T009. Within each pair write the test before implementation. Deliver US1 first. For every story, design the API and UI test cases independently, then serialize edits to shared files. No parallel writes. Lead owns edits, integration and acceptance. R02 reviews readiness and R03 reviews final work under [delivery assignments](../014-reporting/delivery.md).

## Completion checks

T001–T002 require pnpm install and a successful fresh schema boot on local PostgreSQL with Node 24, pnpm 11 and Docker. T003–T008 use pnpm test for the named file scenarios and pnpm typecheck with no diagnostics. Expect a failing new scenario before its implementation, followed by passing success and refusal paths. T009 runs pnpm verify including the Next build and Playwright desktop/mobile checks with Chromium. Only disposable local test databases may be changed by checks. No provider calls, credential handling, deployment, publication or checkout of legacy code.
