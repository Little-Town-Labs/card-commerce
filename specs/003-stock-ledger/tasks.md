# Tasks · Stock, reservations and movement history

## Setup

- [x] T001 Define movement, reservation and retry contracts in packages/contracts/src/index.ts.

## Foundation

- [x] T002 Add immutable journal, projections, operation records, holds and tenant constraints in db/003-stock.sql.

## User story 1 · Receive and count

An inventory worker scans and receives units or records a correction. Receive 12 packs, repeat the same submission, count 10 with a reason. History explains +12 and −2 exactly once.

- [x] T003 [US1] Add a focused positive and failure case in tests/stock.test.ts for FR-001, FR-002, FR-004.
- [x] T004 [US1] Implement retry checks, receiving, counts, history and reconciliation in apps/api/src/stock.ts and apps/web/app/stock.tsx (FR-001, FR-002, FR-004).

## User story 2 · Move stock

Staff move units to another store. Transfer three of the ten packs and see seven and three. A request for eight more must fail at both ends.

- [x] T005 [US2] Add a focused positive and failure case in tests/stock.test.ts for FR-002, FR-005.
- [x] T006 [US2] Implement paired transfers in apps/api/src/stock.ts and apps/web/app/stock.tsx (FR-002, FR-005).

## User story 3 · Reserve and release

A cashier holds stock for checkout and can release it. Hold two of three available units. Competing holds cannot overbook. Cancel or expire the hold and recover the two.

- [x] T007 [US3] Add a focused positive and failure case in tests/stock.test.ts for FR-003, FR-004, FR-005.
- [x] T008 [US3] Implement owner-bound holds, releases and expiry in apps/api/src/stock.ts and apps/web/app/register.tsx (FR-003, FR-004, FR-005).

## Integration

- [x] T009 Exercise the user flows in tests/browser/pilot.spec.ts, record scope and recovery in README.md, and run pnpm verify.

## Dependencies and execution

Complete 002-product-catalog first. T001 → T002 → T003/T004 → T005/T006 → T007/T008 → T009. Within each pair write the test before implementation. Deliver US1 first. For every story, design the API and UI test cases independently, then serialize edits to shared files. No parallel writes. Lead owns edits, integration and acceptance. R02 reviews readiness and R03 reviews final work under [delivery assignments](../001-retail-foundation/delivery.md).

## Completion checks

T001–T002 require pnpm install and a successful fresh schema boot on local PostgreSQL with Node 24, pnpm 11 and Docker. T003–T008 use pnpm test for the named file scenarios and pnpm typecheck with no diagnostics. Expect a failing new scenario before its implementation, followed by passing success and refusal paths. T009 runs pnpm verify including the Next build and Playwright desktop/mobile checks with Chromium. Only disposable local test databases may be changed by checks. No provider calls, credential handling, deployment, publication or checkout of legacy code.
