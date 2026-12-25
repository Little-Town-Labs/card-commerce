# Implementation plan · Private Vercel preview

2026-12-25 · [Scope and acceptance](spec.md) · [Delivery](delivery.md)

## Decision

Keep the modular monolith, workspace packages and one PostgreSQL ledger.
Prepare one private Vercel project rooted at apps/web. Retain the local
loopback launcher and add a Node Next API route for the hosted entry point.
Build the contracts and NestJS service with TypeScript and keep their
emitted metadata. Trace workspace dependencies. Use Node 24, the pinned
pnpm and a frozen install. Only a trusted Preview build can enable the
preview UI. Refuse a production target at build and request time. No account
link, service provisioning, credentials, Git delivery or deployment here.

## Implementation

1. FR-001, FR-005. Pin project settings, build order and source exclusions.
   Stage the minimum source tree outside this checkout. Assert that the
   route trace contains the runtime and no operator, fixture or state data.
   Exercise a production Next build via the framework server without the
   custom server. Keep platform access protection as a required hosted check.
2. FR-003. Generate operator SQL offline for an empty, dedicated database.
   Enforce the [data model](data-model.md) and reviewed migration hashes.
   Verify installation, role separation and routing under ordinary PostgreSQL
   roles. Use a bounded pooled connection per warm Node process with verified
   TLS, transaction-local retailer context and a small connection timeout.
   The runtime can neither install a schema nor issue owner access.
3. FR-001, FR-002. Wrap the service with one lazy initialization promise
   per instance. On failed initialization release resources and allow retry.
   Preserve the raw request and response, dispatch through the existing
   validation and error filter, and verify the [HTTP contract](contracts/http.md).
   Restrict writes to the actual deployment origin. Show a private-preview
   sign-in screen. Isolate demo and deployment credentials. Preserve role checks.
4. FR-004. Use backpressure for large owner exports after commit. Permit only
   the static till shell and its same-origin assets into the offline cache.
   Reject redirected sign-in pages and leave the existing journal intact.
   Browser and API checks cover concurrent owner access, reporting query
   semantics, order retry, stock, tenant separation and server restart.
5. FR-005. Provide a runbook for later operator approval, configuration,
   smoke tests, protections, rollback and offline recovery. Record which
   checks need the actual platform. Run [verification](quickstart.md) and
   request independent review before closeout.

## Constitution check

I–V and XI. Preserve ledger, pricing, retries, provider simulators and role
enforcement. No new framework or hosted worker. VI–IX. Test offline reload,
private access, data isolation, export and touch layouts. The owner entry
mechanism is for disposable test use only. X and XII. Record requirements,
independent readiness review and final evidence. No changes to the joint
cutover gates. Production identity and live provider support remain open.

## Boundaries and tradeoffs

The new deployment-specific metadata and entry record are needed to avoid
using any shared demo identity. The local migrations remain byte-identical.
No arbitrary database destinations or general-purpose migration service.
One project and dedicated database per preview exercise. Keep a deployment
URL stable throughout a till shift. The serverless runtime cannot see
unsent device tickets at another origin. Review [research](research.md)
before changing platform assumptions.
