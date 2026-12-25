# Tasks · Branded local shop and guest shopping

## Setup

- [x] T001 Define public shop, curated offers and guest order contracts in packages/contracts/src/storefront.ts.

## Foundation

- [x] T002 Add db/008-storefront.sql with isolated configuration, selected items, scoped guest verification and narrow address lookup.

## User story 1 · Prepare the shop

An owner chooses a shop address, theme, order location and sellable offers, then enables a local preview. Publish a local preview with two of three products and a bundle. Open the shop without a staff login. Verify only selected offers are visible. Turn it off and verify browsing and checkout stop.

- [x] T003 [US1] Add a focused positive and failure case in tests/storefront.test.ts for FR-001, FR-002.
- [x] T004 [US1] Implement shop configuration and public projection in apps/api/src/storefront.ts and apps/web/app/storefront.tsx (FR-001, FR-002).

## User story 2 · Buy directly

A visitor searches the storefront and purchases a mixed basket using test checkout. Use the phone layout to buy a pack and kit from the same stock, choose pickup or US shipping, inspect the total, confirm and view the test receipt. Try buying the last unit simultaneously at the counter.

- [x] T005 [US2] Add a focused positive and failure case in tests/storefront.test.ts for FR-002, FR-003, FR-004.
- [x] T006 [US2] Build responsive shopping, cart and simulated purchase in apps/web/app/shop/[slug]/page.tsx and apps/api/src/storefront.ts (FR-002, FR-003, FR-004).

## User story 3 · Find an order again

A returning guest can inspect just the order from their local checkout. Reload the same browser and see the recent confirmation and fulfillment state. In a new browser the order number alone grants no access. Verify another retailer and a different shopper cannot read it.

- [x] T007 [US3] Add a focused positive and failure case in tests/storefront.test.ts for FR-004, FR-005.
- [x] T008 [US3] Bind guest receipt retrieval to the checkout in apps/api/src/storefront.ts and apps/web/app/shop/[slug]/page.tsx (FR-004, FR-005).

## Integration

- [x] T009 Exercise the user flows in tests/browser/selling.spec.ts, record scope and recovery in README.md, and run pnpm verify.

## Dependencies and execution

Complete 007-register first. T001 → T002 → T003/T004 → T005/T006 → T007/T008 → T009. Within each pair write the test before implementation. Deliver US1 first. For every story, design the API and UI test cases independently, then serialize edits to shared files. No parallel writes. Lead owns edits, integration and acceptance. R02 reviews readiness and R03 reviews final work under [delivery assignments](../005-pricing/delivery.md).

## Completion checks

T001–T002 require pnpm install and a successful fresh schema boot on local PostgreSQL with Node 24, pnpm 11 and Docker. T003–T008 use pnpm test for the named file scenarios and pnpm typecheck with no diagnostics. Expect a failing new scenario before its implementation, followed by passing success and refusal paths. T009 runs pnpm verify including the Next build and Playwright desktop/mobile checks with Chromium. Only disposable local test databases may be changed by checks. No provider calls, credential handling, deployment, publication or checkout of legacy code.
