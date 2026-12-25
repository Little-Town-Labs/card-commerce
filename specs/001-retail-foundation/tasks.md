# Tasks · Retailer and staff administration

## Setup

- [x] T001 Define pnpm-workspace.yaml, package.json, scripts/db.mjs and scripts/run.mjs for reproducible local-only Node builds and an isolated disposable database.

## Foundation

- [x] T002 Define packages/contracts/src/index.ts, db/001-foundation.sql and apps/api/src/db.ts for typed boundaries, scoped transactions, audit and restricted runtime grants.

## User story 1 · Set up a retailer

An owner creates a separate retailer with a first location, then manages its settings and locations. From the sample owner, create Sunrise Cards with Downtown as its initial store. Rename the store, select a time zone and add West. Reopen the workspace and find both with USD pricing.

- [x] T003 [US1] Add a focused positive and failure case in tests/foundation.test.ts for FR-001, FR-005.
- [x] T004 [US1] Implement retailer, location and session actions in apps/api/src/foundation.ts and settings in apps/web/app/administration.tsx (FR-001, FR-005).

## User story 2 · Give staff limited access

An owner issues an invitation, onboards a staff member locally and changes or revokes permissions. Invite a cashier. Accept the invitation once, demonstrate that the cashier cannot change a store, then disable access and retry with the old session.

- [x] T005 [US2] Add a focused positive and failure case in tests/foundation.test.ts for FR-002, FR-003.
- [x] T006 [US2] Implement conditional acceptance and owner-only role changes in apps/api/src/foundation.ts and staff controls in apps/web/app/administration.tsx (FR-002, FR-003).

## User story 3 · Keep businesses separate

An operator sees only the active membership and an owner can explain administrative changes. Change between two sample identities. Neither can retrieve the other’s locations, staff or activity by substituting an identifier. Confirm the original owner can see the actor and action.

- [x] T007 [US3] Add a focused positive and failure case in tests/foundation.test.ts for FR-003, FR-004, FR-005.
- [x] T008 [US3] Enforce session scope, request origin and identity handling in apps/api/src/main.ts and render workspace states in apps/web/app/page.tsx (FR-003, FR-004, FR-005).

## Integration

- [x] T009 Exercise the user flows in tests/browser/pilot.spec.ts, record scope and recovery in README.md, and run pnpm verify.

## Dependencies and execution

Complete the isolated workspace first. T001 → T002 → T003/T004 → T005/T006 → T007/T008 → T009. Within each pair write the test before implementation. Deliver US1 first. For every story, design the API and UI test cases independently, then serialize edits to shared files. No parallel writes. Lead owns edits, integration and acceptance. R02 reviews readiness and R03 reviews final work under [delivery assignments](../001-retail-foundation/delivery.md).

## Completion checks

T001–T002 require pnpm install and a successful fresh schema boot on local PostgreSQL with Node 24, pnpm 11 and Docker. T003–T008 use pnpm test for the named file scenarios and pnpm typecheck with no diagnostics. Expect a failing new scenario before its implementation, followed by passing success and refusal paths. T009 runs pnpm verify including the Next build and Playwright desktop/mobile checks with Chromium. Only disposable local test databases may be changed by checks. No provider calls, credential handling, deployment, publication or checkout of legacy code.
