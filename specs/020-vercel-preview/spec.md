# Feature 020 · Private Vercel preview preparation

Created 2026-12-25. The owner wants to prepare the current retail platform
for Vercel. Prepare and test the private preview path locally.

## User scenarios and testing

### US1 · Open a restricted preview (P1)

A reviewer opens the store workspace on a phone or desktop. It requires
a one-time entry from the operator. The shared local profiles cannot log
in here. The reviewer sees which environment is active.

**Independent acceptance.** Start a clean install with an empty test
database. Check unavailable, signed-out and authorized paths. Two submissions
of the same owner entry succeed only once. Sign out. The previous session
cannot read the workspace. Expired access and another deployment's access
do not authorize a request.

### US2 · Try the retail workflow (P1)

An authorized reviewer opens the initial shop, creates products, receives
stock and publishes a test storefront. A fictional purchase changes the
available units in both places once. Staff keep their roles. A simulated
sale and the owner's portable report survive server restart.

**Independent acceptance.** Use one preview origin, separated shopper and
operator browser contexts and a new test database. Recover an interrupted
request. Check access after revocation, a second retailer and concurrent
requests. Keep the current offline register behavior on the same origin.

### US3 · Prepare and recover a deployment (P2)

The operator can reproduce the build from source, tell which checks are
local, identify external settings, and stop before publishing or promoting
a misconfigured build.

**Independent acceptance.** Verify the build and runtime without the local
server or its saved data. Exercise an unconfigured installation, malformed
input, changed migration, wrong project, restart and rollback on disposable
fixtures. No production or external change is part of verification.

## Functional requirements

- **FR-001** Prepare a private Preview with the existing workspace, store
  and register sharing the same service and persistent stock ledger.
  Serve the application through the framework's standard entry point.
  Give safe errors if unavailable, with no automatic migration at runtime.
- **FR-002** Disable sample profiles and automatic owner entry on the
  deployed path. Require platform access protection before deployment,
  one-time time-limited operator entry for initial owner access, scoped staff
  access, private session cookies, sign-out and same-origin writes. Refuse
  production targets, incorrect hosts and unsafe or missing configuration.
- **FR-003** Separate preview storage and initialization from local samples
  and production. Enforce least privilege, verified transport and retailer
  isolation. Use dedicated installation access outside the hosted app.
  Never overwrite the local database or earlier migrations.
- **FR-004** Preserve store and till behavior under repeat, concurrent and
  large requests. Enforce existing input limits. Purchases update one shared
  stock position. Deliver an owner export larger than the ordinary buffered
  response limit without truncation. No live charges, messages or listings.
- **FR-005** Provide a reproducible build and preflight, an upload exclusion
  policy and an operator guide. Document private access, scoped settings,
  verification, troubleshooting, rollback, remaining production gates and
  evidence needed for any later release.

## Edge cases

Denied store switches, cross-origin requests, conflicting targets, cold
starts, busy pools, expired invitations, unavailable storage, stale sessions,
repeated initialization, oversized reports and unsent offline tickets.

## Success criteria

A clean local rehearsal uses the intended cloud entry point with synthetic
data and no real secrets. It exercises one-time access, staff and buyer
flows and persistent stock after restart. The application checks and
desktop and phone browser exercises pass. The current local demo remains
usable. The operator can distinguish a local result from a hosted check.

## Key entities

Preview deployment, database installation, retailer membership, temporary
access, operator session, guest orders, issued stock and recovery evidence.

## Clarifications

### Session 2026-12-25

Assume a protected, single-project Preview of the full application using
fictional test commerce only. Production, actual Vercel or Neon creation,
linking, live credentials, vendor connections, platform changes, domain
setup, repository publication and store migration remain separate decisions.
An operator must authorize and select a team and project before remote work.
The local profile picker and automated owner session belong only to loopback.
Existing staff invitations serve test-only teammates. This prep does not
establish production identity, terminal support or readiness for cutover.
