# Tasks · Channel prices, promotions and cost

## Setup

- [x] T001 Define channel, rule, cost and quote types with pricing arithmetic in packages/contracts/src/pricing.ts.

## Foundation

- [x] T002 Add db/005-pricing.sql with retailer isolation, SKU references and versioned pricing records.

## User story 1 · Price an offer per channel

An owner or manager sets a channel price for a product or bundle while keeping a common fallback. Price a 5.00 pack at 4.75 on the website and 5.50 on eBay. Check the counter stays at 5.00. Remove the website override and confirm it follows the base price.

- [x] T003 [US1] Add a focused positive and failure case in tests/pricing.test.ts for FR-001, FR-002.
- [x] T004 [US1] Add management reads and versioned writes to apps/api/src/pricing.ts with editor in apps/web/app/pricing.tsx (FR-001, FR-002).

## User story 2 · Apply a single promotion

An owner or manager sets one percentage offer on a channel, optionally within a time window. Apply 10% to a 4.99 counter offer. Confirm 4.49 during the promotion, 4.99 outside it and no second discount at checkout. Changing the price while the basket is open requires a new confirmation.

- [x] T005 [US2] Add a focused positive and failure case in tests/pricing.test.ts for FR-003, FR-005.
- [x] T006 [US2] Price offers at the decision instant in apps/api/src/pricing.ts, apps/api/src/offers.ts and apps/web/app/register.tsx and reject a stale quote (FR-003, FR-005).

## User story 3 · Understand cost

A manager records the standard unit cost of physical products to see the cost of virtual offers. Set one component to 2.00 and another to 1.25. A two-plus-one kit costs 5.25. Remove the second cost and confirm the kit has unknown cost. Cashiers must never see cost.

- [x] T007 [US3] Add a focused positive and failure case in tests/pricing.test.ts for FR-001, FR-004.
- [x] T008 [US3] Compute protected physical and bundle costs in apps/api/src/pricing.ts and expose them only in apps/web/app/pricing.tsx (FR-001, FR-004).

## Integration

- [x] T009 Exercise the user flows in tests/browser/selling.spec.ts, record scope and recovery in README.md, and run pnpm verify.

## Dependencies and execution

Complete 004-packaging-bundles first. T001 → T002 → T003/T004 → T005/T006 → T007/T008 → T009. Within each pair write the test before implementation. Deliver US1 first. For every story, design the API and UI test cases independently, then serialize edits to shared files. No parallel writes. Lead owns edits, integration and acceptance. R02 reviews readiness and R03 reviews final work under [delivery assignments](../005-pricing/delivery.md).

## Completion checks

T001–T002 require pnpm install and a successful fresh schema boot on local PostgreSQL with Node 24, pnpm 11 and Docker. T003–T008 use pnpm test for the named file scenarios and pnpm typecheck with no diagnostics. Expect a failing new scenario before its implementation, followed by passing success and refusal paths. T009 runs pnpm verify including the Next build and Playwright desktop/mobile checks with Chromium. Only disposable local test databases may be changed by checks. No provider calls, credential handling, deployment, publication or checkout of legacy code.
