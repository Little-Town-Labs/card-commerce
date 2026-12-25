# Tasks · Retail reporting and data export

## Setup

- [x] T001 Define report, stock, money and export types in packages/contracts/src/reporting.ts.

## Foundation

- [x] T002 Add location-aware dates and reusable event projections in apps/api/src/report-data.ts and register the reporting controller in apps/api/src/main.ts.

## User story 1 · Review daily activity

An owner or manager chooses a store location and date range. The report keeps earned sales, returns and collected payments distinct. Complete a taxed sale and reverse part of it the next day. Each date includes just its own events. Sales plus shipping and tax less refunds agree with settled tenders across the two days. Show unsettled card amounts and keep decline attempts out of receipts.

- [x] T003 [US1] Add a focused positive and failure case in tests/reporting.test.ts for FR-001, FR-002.
- [x] T004 [US1] Implement date and channel reconciliation in apps/api/src/reporting.ts, apps/api/src/report-data.ts and apps/web/app/reporting.tsx (FR-001, FR-002).

## User story 2 · Understand margin and stock

The report distinguishes cost recorded at sale from current inventory valuation, including unknown costs. Sell a kit, change component costs and return it. Use original cost and original selling price for the reversal. Count remaining packs only once for current value. Treat unknown cost separately from zero. A non-restocked return keeps its original cost.

- [x] T005 [US2] Add a focused positive and failure case in tests/reporting.test.ts for FR-001, FR-003, FR-004.
- [x] T006 [US2] Implement cost, margin and availability calculations in apps/api/src/report-data.ts with exact rendering in apps/web/app/reporting.tsx (FR-001, FR-003, FR-004).

## User story 3 · Take a retailer export

Only the owner can download a structured copy of the store’s business records across its locations. Export a store with orders, merchandise, test customer references, movements, payments and marketplace history. Confirm row counts against the store and exclude another retailer’s rows, staff access material, device keys and guest proofs. A manager can see reports but cannot download the full export.

- [x] T007 [US3] Add a focused positive and failure case in tests/reporting.test.ts for FR-001, FR-005.
- [x] T008 [US3] Implement the owner-only allowlisted export in apps/api/src/export.ts and download in apps/web/app/reporting.tsx (FR-001, FR-005).

## Integration

- [x] T009 Exercise the user flows in tests/browser/adoption.spec.ts, record scope and recovery in README.md, and run pnpm verify.

## Dependencies and execution

Complete 013-walmart first. T001 → T002 → T003/T004 → T005/T006 → T007/T008 → T009. Within each pair write the test before implementation. Deliver US1 first. For every story, design the API and UI test cases independently, then serialize edits to shared files. No parallel writes. Lead owns edits, integration and acceptance. R02 reviews readiness and R03 reviews final work under [delivery assignments](../014-reporting/delivery.md).

## Completion checks

T001–T002 require pnpm install and a successful fresh schema boot on local PostgreSQL with Node 24, pnpm 11 and Docker. T003–T008 use pnpm test for the named file scenarios and pnpm typecheck with no diagnostics. Expect a failing new scenario before its implementation, followed by passing success and refusal paths. T009 runs pnpm verify including the Next build and Playwright desktop/mobile checks with Chromium. Only disposable local test databases may be changed by checks. No provider calls, credential handling, deployment, publication or checkout of legacy code.
