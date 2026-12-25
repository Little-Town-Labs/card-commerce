# Tasks · Retailer onboarding and subscription simulation

## Setup

- [x] T001 Define setup progress, subscription states and action inputs in packages/contracts/src/onboarding.ts.

## Foundation

- [x] T002 Add tenant-scoped append-only simulation history in db/017-onboarding.sql, register the service in apps/api/src/main.ts and add owner navigation in apps/web/app/page.tsx.

## User story 1 · Open an independent business

A new demo retailer owner can create a store and see progress toward a first sale. Create a second retailer, check it has no inherited products, stock, team or billing records, visit its setup steps, receive a product and complete a test sale. Switch back and verify the original retailer is unchanged.

- [x] T003 [US1] Add a focused positive and failure case in tests/onboarding.test.ts for FR-001, FR-002.
- [x] T004 [US1] Show retailer-specific progress and link current store actions through apps/api/src/onboarding.ts and apps/web/app/onboarding.tsx (FR-001, FR-002).

## User story 2 · Try a plan and renewal

An owner supplies a fictional monthly test amount and can rehearse plan activation, renewal and a declined payment. Inspect the amount before activating the sample subscription. Replaying the same test renewal cannot issue two invoices. A failed renewal stays unpaid until a separate test retry. Never request bank or card details.

- [x] T005 [US2] Add a focused positive and failure case in tests/onboarding.test.ts for FR-002, FR-003, FR-004.
- [x] T006 [US2] Implement versioned activation, renewal, failed invoice and retry actions through apps/api/src/onboarding.ts and apps/web/app/onboarding.tsx (FR-002, FR-003, FR-004).

## User story 3 · Cancel safely

An owner can cancel the sample subscription while keeping records, local sales and export available. Try cancellation as a manager, then as the owner. Keep old invoices and the audit trail visible. Reject stale renewal requests. Replay an outstanding register ticket and export business records after cancellation.

- [x] T007 [US3] Add a focused positive and failure case in tests/onboarding.test.ts for FR-002, FR-004, FR-005.
- [x] T008 [US3] Add safe cancellation and history to apps/api/src/onboarding.ts and apps/web/app/onboarding.tsx, and include the records in apps/api/src/export.ts (FR-002, FR-004, FR-005).

## Integration

- [x] T009 Exercise the user flows in tests/browser/adoption.spec.ts, record scope and recovery in README.md, and run pnpm verify.

## Dependencies and execution

Complete 016-parallel-pilot first. T001 → T002 → T003/T004 → T005/T006 → T007/T008 → T009. Within each pair write the test before implementation. Deliver US1 first. For every story, design the API and UI test cases independently, then serialize edits to shared files. No parallel writes. Lead owns edits, integration and acceptance. R02 reviews readiness and R03 reviews final work under [delivery assignments](../014-reporting/delivery.md).

## Completion checks

T001–T002 require pnpm install and a successful fresh schema boot on local PostgreSQL with Node 24, pnpm 11 and Docker. T003–T008 use pnpm test for the named file scenarios and pnpm typecheck with no diagnostics. Expect a failing new scenario before its implementation, followed by passing success and refusal paths. T009 runs pnpm verify including the Next build and Playwright desktop/mobile checks with Chromium. Only disposable local test databases may be changed by checks. No provider calls, credential handling, deployment, publication or checkout of legacy code.
