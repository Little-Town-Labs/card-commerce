# Tasks · Source reconciliation and opening stock

## Setup

- [x] T001 Define source systems, normalized inputs, synthetic sample, validation and decision types in packages/contracts/src/imports.ts.

## Foundation

- [x] T002 Create tenant policies, references and grants in db/015-imports.sql and build the import controller and module registration in apps/api/src/imports.ts and apps/api/src/main.ts.

## User story 1 · Preview source records

The owner supplies a small sample file using the published template and can inspect differences before accepting anything. Read three rows for the same physical SKU. Show one proposed item with three source identities. Highlight mismatched prices or counts, missing sources, duplicate source IDs, conflicting product details and existing store codes without writing merchandise.

- [x] T003 [US1] Add a focused positive and failure case in tests/imports.test.ts for FR-001, FR-002.
- [x] T004 [US1] Implement preflight and collisions in apps/api/src/import-plan.ts with sample file selection in apps/web/app/imports.tsx (FR-001, FR-002).

## User story 2 · Decide which count to accept

The owner can explicitly select one source for each resolvable discrepancy and attach a reason. Compare two rows with different prices and an absent third source. Refuse a silent choice and refuse a source without a matching row. Show which source, unit price and count will be used. Require a new preview after editing the file or resolving a blocking duplicate.

- [x] T005 [US2] Add a focused positive and failure case in tests/imports.test.ts for FR-002, FR-003.
- [x] T006 [US2] Validate explicit resolutions and bind the reviewed proposal in apps/api/src/imports.ts and apps/web/app/imports.tsx (FR-002, FR-003).

## User story 3 · Apply the reviewed opening

The owner records new physical items and opening stock exactly once in one location. Apply an approved sample with a sealed product and two accessory variants. Check the stock ledger and export for every source ID and decision. Repeating the request or the input must not duplicate quantities. A competing change must leave the entire batch unapplied.

- [x] T007 [US3] Add a focused positive and failure case in tests/imports.test.ts for FR-001, FR-004, FR-005.
- [x] T008 [US3] Apply via apps/api/src/imports.ts, apps/api/src/catalog.ts and apps/api/src/stock.ts, then expose provenance through apps/api/src/export.ts and history in apps/web/app/imports.tsx (FR-001, FR-004, FR-005).

## Integration

- [x] T009 Exercise the user flows in tests/browser/adoption.spec.ts, record scope and recovery in README.md, and run pnpm verify.

## Dependencies and execution

Complete 014-reporting first. T001 → T002 → T003/T004 → T005/T006 → T007/T008 → T009. Within each pair write the test before implementation. Deliver US1 first. For every story, design the API and UI test cases independently, then serialize edits to shared files. No parallel writes. Lead owns edits, integration and acceptance. R02 reviews readiness and R03 reviews final work under [delivery assignments](../014-reporting/delivery.md).

## Completion checks

T001–T002 require pnpm install and a successful fresh schema boot on local PostgreSQL with Node 24, pnpm 11 and Docker. T003–T008 use pnpm test for the named file scenarios and pnpm typecheck with no diagnostics. Expect a failing new scenario before its implementation, followed by passing success and refusal paths. T009 runs pnpm verify including the Next build and Playwright desktop/mobile checks with Chromium. Only disposable local test databases may be changed by checks. No provider calls, credential handling, deployment, publication or checkout of legacy code.
