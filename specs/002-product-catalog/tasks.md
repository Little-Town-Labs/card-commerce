# Tasks · Sealed goods and accessories

## Setup

- [x] T001 Define product and variant input schemas and prices in packages/contracts/src/index.ts.

## Foundation

- [x] T002 Add products, skus, identifier uniqueness and tenant links in db/002-catalog.sql.

## User story 1 · Create a product

Staff create sealed merchandise or an accessory with a first variant. Add a box, its SKU, optional barcode, illustration, collection and $89.95 price. Find it after refresh with zero stock.

- [x] T003 [US1] Add a focused positive and failure case in tests/catalog.test.ts for FR-001, FR-002.
- [x] T004 [US1] Implement creation in apps/api/src/catalog.ts and the product editor in apps/web/app/catalog.tsx (FR-001, FR-002).

## User story 2 · Distinguish variants

Staff add another color or configuration and edit its label and price. Add red and blue sleeves to one parent. Changing the blue price leaves red unchanged.

- [x] T005 [US2] Add a focused positive and failure case in tests/catalog.test.ts for FR-002, FR-003.
- [x] T006 [US2] Implement variant and price editing in apps/api/src/catalog.ts and apps/web/app/catalog.tsx (FR-002, FR-003).

## User story 3 · Find an item

Cashiers search, filter and scan products. Scan a barcode, search by a partial title or SKU and filter by category. Clear an empty result to recover the list.

- [x] T007 [US3] Add a focused positive and failure case in tests/catalog.test.ts for FR-004.
- [x] T008 [US3] Implement keyboard search, filtering, barcode lookup and empty states in apps/web/app/catalog.tsx with illustrations in apps/web/app/art.tsx (FR-004).

## Integration

- [x] T009 Exercise the user flows in tests/browser/pilot.spec.ts, record scope and recovery in README.md, and run pnpm verify.

## Dependencies and execution

Complete 001-retail-foundation first. T001 → T002 → T003/T004 → T005/T006 → T007/T008 → T009. Within each pair write the test before implementation. Deliver US1 first. For every story, design the API and UI test cases independently, then serialize edits to shared files. No parallel writes. Lead owns edits, integration and acceptance. R02 reviews readiness and R03 reviews final work under [delivery assignments](../001-retail-foundation/delivery.md).

## Completion checks

T001–T002 require pnpm install and a successful fresh schema boot on local PostgreSQL with Node 24, pnpm 11 and Docker. T003–T008 use pnpm test for the named file scenarios and pnpm typecheck with no diagnostics. Expect a failing new scenario before its implementation, followed by passing success and refusal paths. T009 runs pnpm verify including the Next build and Playwright desktop/mobile checks with Chromium. Only disposable local test databases may be changed by checks. No provider calls, credential handling, deployment, publication or checkout of legacy code.
