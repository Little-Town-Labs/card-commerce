# Tasks · Opening sealed stock and selling shared components

## Setup

- [x] T001 Define opening, bundle and checkout request and receipt types in packages/contracts/src/index.ts.

## Foundation

- [x] T002 Add packaging, components and sale records with tenant constraints in db/004-offers.sql.

## User story 1 · Open sealed packages

Staff turn intact cases into boxes or boxes into loose units. Define a case of six boxes and a box of 36 packs. Open a case and one box. Expect zero cases, five boxes and 36 packs.

- [x] T003 [US1] Add a focused positive and failure case in tests/offers.test.ts for FR-001, FR-005.
- [x] T004 [US1] Implement opening definitions, cycle rejection and paired consumption in apps/api/src/offers.ts and apps/web/app/offers.tsx (FR-001, FR-005).

## User story 2 · Create a virtual bundle

Staff combine quantities into multipacks or mixed offers. With 36 packs and five sleeves, create an offer of three packs plus one sleeve. It advertises five at this store and owns no physical stock.

- [x] T005 [US2] Add a focused positive and failure case in tests/offers.test.ts for FR-002, FR-003, FR-005.
- [x] T006 [US2] Add physical-component recipes, availability and bundle editor in apps/api/src/offers.ts and apps/web/app/offers.tsx (FR-002, FR-003, FR-005).

## User story 3 · Exercise shared checkout

Cashiers test the basket against competing stock needs. Sell two mixed offers and a loose pack together. Check for 29 packs, three sleeves and an unchanged sealed balance. Replay the sale and confirm no second deduction.

- [x] T007 [US3] Add a focused positive and failure case in tests/offers.test.ts for FR-003, FR-004, FR-005.
- [x] T008 [US3] Unify component expansion, holds, priced test receipts and replay in apps/api/src/stock.ts, apps/api/src/offers.ts and apps/web/app/register.tsx (FR-003, FR-004, FR-005).

## Integration

- [x] T009 Exercise the user flows in tests/browser/pilot.spec.ts, record scope and recovery in README.md, and run pnpm verify.

## Dependencies and execution

Complete 003-stock-ledger first. T001 → T002 → T003/T004 → T005/T006 → T007/T008 → T009. Within each pair write the test before implementation. Deliver US1 first. For every story, design the API and UI test cases independently, then serialize edits to shared files. No parallel writes. Lead owns edits, integration and acceptance. R02 reviews readiness and R03 reviews final work under [delivery assignments](../001-retail-foundation/delivery.md).

## Completion checks

T001–T002 require pnpm install and a successful fresh schema boot on local PostgreSQL with Node 24, pnpm 11 and Docker. T003–T008 use pnpm test for the named file scenarios and pnpm typecheck with no diagnostics. Expect a failing new scenario before its implementation, followed by passing success and refusal paths. T009 runs pnpm verify including the Next build and Playwright desktop/mobile checks with Chromium. Only disposable local test databases may be changed by checks. No provider calls, credential handling, deployment, publication or checkout of legacy code.
