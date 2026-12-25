# Local verification

Use Node 24, pnpm 11.28.5, the cached Docker PostgreSQL 17.7 image, a
local Docker socket and the existing Playwright Chromium. From the root
run `pnpm install --frozen-lockfile` and `pnpm verify`. Expect the local
API, build, desktop and phone cases to pass. Run `pnpm preview:verify`
for a clean preview build, isolated database installation, denial paths,
registration and login, store, register, export and recovery exercises.
Use only synthetic fixtures, temporary paths and loopback ports. Expect no
provider calls or dependence on the persistent local database. Check the
operator runbook for hosted-only actions before any separate proposal.
See the [plan](plan.md) for verification boundaries.
