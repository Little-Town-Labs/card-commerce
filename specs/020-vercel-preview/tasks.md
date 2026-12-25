# Tasks · Vercel preview

## Execution

The lead owns every edit. Use [delivery](delivery.md) assignments for
read-only reviews. Work in order. Features 001–017 provide the current
contracts, stock rules and local launcher. No provider actions, real data,
live credentials, external delivery or remote modification.

## Foundations

- [x] T001 [US3] Define fail-closed configuration tests in tests/preview and a clean source staging check in scripts/preview. Reject unsafe hosts, production and leaked state. FR-001, FR-002, FR-005.
- [x] T002 [US1] Add installation checks and offline preparation in scripts/preview and tests/preview. Exercise wrong roles, changed migrations, repeat and failed install, lookup isolation and owner entry issuance against disposable PostgreSQL. FR-003.
- [x] T003 [US1] Prepare apps/api/src/db.ts, preview settings and apps/api/src/main.ts. Check TLS, role, marker, warm pool bounds, cold starts and rollback. FR-001, FR-003.

## Restricted access and retail behavior

- [x] T004 [US1] Update apps/api/src/foundation.ts and session.ts. Deny demo, expired and replayed access. Issue one deployment-bound session under contention. Test staff, logout, separate tenant and rotation. FR-002.
- [x] T005 [US1] Integrate apps/web/pages/api, apps/web/next.config.mjs, apps/web/vercel.json, package manifests, lockfile and ignore rules. Compile, trace dependencies, validate headers, origin and body limits. FR-001, FR-002, FR-005.
- [x] T006 [US1] Update apps/web/app sign-in, navigation and preview labels. Verify desktop, touch, signed-out and failure paths without sample login. FR-002.
- [x] T007 [US2] Preserve the register cache in apps/web/public/till-worker.js and stream reports in apps/api/src/reporting.ts. Test protected-shell failure, offline restart, large UTF-8 JSON, repeated sale and query handling. FR-004.
- [x] T008 [US2] Exercise the actual clean Next build and restart in tests/preview with a synthetic operator, buyer, tenant and staff. Check one stock effect, query validation, trace and persistence. FR-001–004.

## Operator handoff

- [x] T009 [US3] Add docs/vercel-preview.md and update README.md and docs/architecture.md with private settings, access, recovery, hosted proof and explicit stop conditions. FR-005.
- [x] T010 [US3] Record all verification, graph inspection and independent final review in specs/020-vercel-preview/delivery.md. FR-001–005.

## Dependencies and completion checks

T001 → T002 → T003 → T004 → T005 → T006 → T007 → T008 → T009 → T010.
T002–T005 and T008 share fixtures. T005–T007 share build and browser
paths. Keep them sequential. Use `pnpm typecheck` and focused Node tests
while implementing. Run `pnpm preview:verify` for a clean frozen install,
strict configuration, database negative cases, API and browser scenarios
on loopback. Run `pnpm verify` for existing API, build and two viewport
suites. Run `pnpm exec prettier --check apps packages scripts tests playwright.config.ts`.
All must pass. Capture the source manifest and review the delta. No
Vercel or Neon access is needed for these checks.
