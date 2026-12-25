# Card Commerce architecture

The counter, shop and marketplaces share a single PostgreSQL stock ledger.
A buyer ordering a three-pack and a cashier selling one loose pack compete
for the same physical SKU. Each store has its own identities and quantities.

## Where an order goes

```text
Staff browser          Offline till             Guest storefront
      │             local ticket journal               │
      │             + issued stock only                │
      └─────────────────────┬──────────────────────────┘
              Local web server or private Next.js preview
                            │
                  NestJS commerce service
                       │           │
            PostgreSQL ledger    Marketplace adapters
            and event history    and local test outcomes
```

| Area | Starting points | Responsibility |
|---|---|---|
| Web | [Server](../apps/web/server.mjs), [staff](../apps/web/app/page.tsx), [shop](../apps/web/app/shop), [till](../apps/web/app/till) | Next.js and React. Use the local server on loopback or the protected preview functions. Only the till supports disconnected sales. |
| Service | [Controllers](../apps/api/src/application.ts), [shared contracts](../packages/contracts/src), [database](../apps/api/src/db.ts) | Validate requests, authorize each action and isolate the retailer in a database transaction using Drizzle and node-postgres. |
| Stock | [Movements](../db/003-stock.sql), [operations](../apps/api/src/stock.ts), [reservations](../db/010-channels.sql) | Expand a bundle into physical SKU quantities, combine duplicate requirements, enforce availability and project balances from signed movements. |
| Selling | [Checkout](../apps/api/src/checkout.ts), [orders](../apps/api/src/orders.ts), [fulfillment](../apps/api/src/fulfillment.ts) | Preserve terms at sale. Track order, payment and handover independently. A refund can occur on a different day from its sale. |
| Register | [Allocation and replay](../apps/api/src/register.ts), [browser journal](../apps/web/app/till/store.ts), [offline page cache](../apps/web/public/till-worker.js) | Reserve a fixed quantity before disconnection. Retain unsent tickets in IndexedDB. Release unused allocations after confirmed close. |
| Channels | [Adapters](../apps/api/src/channel-adapters.ts), [outbox](../apps/api/src/channel-jobs.ts), [inbox](../apps/api/src/channel-events.ts) | Persist intended changes, uncertainty and external references. Staff exercise provider responses locally. |
| Reconciliation | [Daily postings](../apps/api/src/report-data.ts), [export](../apps/api/src/export.ts), [comparisons](../apps/api/src/comparisons.ts), [replay](../apps/api/src/rollback.ts) | Check stock, payment and fulfillment effects against independent evidence. An export is a business record. Recovery requires separate backups. |

### Concurrent sales and lost responses

1. Resolve the staff session or published shop. Set the retailer and decision
   time for the current transaction. Verify current membership or storefront
   state. Read-only reports use a consistent snapshot.
2. Serialize writes per retailer with a transaction advisory lock. The
   operation key, member, submitted action and input identify a retry.
   Matching retries recover the original result. A changed request using
   the same key fails.
3. Subtract live holds, remaining device stock and channel commitments
   from on-hand units. For a pending listing change reserve the larger of
   confirmed and requested quantities, expanded to physical components.
   A reduction cannot release units before confirmation.
4. Commit local movements, financial effects, applicable queued work and
   the operation result together. Use original order and line references
   for incoming marketplace retries. A message whose outcome is unknown
   requires reconciliation before releasing stock.

The [trading day](trading-day.md) illustrates all three paths. The per-retailer
lock makes correctness easy to inspect. Before expanding beyond the pilot,
measure lock wait and checkout latency with simultaneous registers, imports,
website traffic, exports and queue work. The browser scan measurement alone
cannot answer that question.

## Hosted PostgreSQL qualification

The [loopback launcher](../scripts/db.mjs) uses PostgreSQL 17 in an isolated
container with a private Unix socket. Local staff can switch roles without
passwords. Keep the launcher, fixtures and demo entry off hosted systems.

### Private Vercel Preview

The [operator guide](vercel-preview.md) separates local verification, future
deployment and live adoption. The preview uses the same web workspace and
commerce service. The [Node entry](../apps/api/src/hosted.ts) adapts a
Pages API route to the precompiled service. Next adds a catch-all query
property. The adapter removes it so Express sees the original query. The
[export route](../apps/web/app/api/reports/export/route.ts) uses an App
Router streaming function and the same server-side permission and snapshot
logic. [Setup](../apps/web/next.config.mjs) leaves Nest decorators intact.

The [database layer](../apps/api/src/db.ts) checks role, project, installation
and tenant enforcement before commerce operations. It uses a three-connection
pool per warm function, TLS and transaction-local settings. The
[operator tool](../scripts/preview/operator.mjs) prepares SQL offline. It
does not run in a function. Deployment access is gated separately from
one-time store entry. Session and entry digests include the deployment
host. The guest route ignores staff sessions even when the browser sends
the platform's access cookie. The till caches only same-origin static files
and its shell. A new origin cannot resume a different origin's device journal.

### Local compatibility exercise

A separate PostgreSQL 17 database was created with a non-superuser owner.
The application role was provisioned separately. The exercise used the
13 schema files without the local role creation statement, four sample
files or storefront preview data. All 43 business tables had forced row
security. No production schema or account was changed.

[Session resolution](../db/001-foundation.sql) and [shop routing](../db/008-storefront.sql)
must find a retailer before the request can select its tenant. The demo
installer owns the lookup functions. Giving a restricted owner ordinary
table read privileges left both lookups empty. PostgreSQL documents the
effect of [forced row security on table owners](https://www.postgresql.org/docs/17/ddl-rowsecurity.html).
Neon's [role model](https://neon.com/docs/reference/compatibility) differs
from the local bootstrap account.

A rollback-only experiment separated private membership lookups from
public shop resolution with two non-login function owners, limited
columns and read policies. The application role had no membership in
either. In a three-retailer fixture the synthetic operator saw exactly
two memberships. The enabled shop resolved. An expired session, disabled
shop and direct unscoped reads returned no matches. After selecting the
first retailer the runtime could not read the other's shop. The trial
rolled back all roles and test rows. The preview installer now uses these
[limited roles](../scripts/preview/after.sql) in fresh isolated tests.
Verify them on the approved service before any hosted pilot.

### Evidence required before a hosted pilot

1. Confirm the owner-approved project, region, access, recovery objectives
   and budget. Use an isolated environment with fictional data. Keep a
   managed identity boundary and a restricted runtime role. Review every
   function owner, grant, fixed search path and tenant policy. Confirm
   bootstrap routines and the movement trigger under those exact roles.
2. Use a direct connection for migrations and rehearse normal traffic over
   a pooled connection. Neon's [pooling guide](https://neon.com/docs/connect/connection-pooling)
   describes transaction pooling and per-request settings. Verify transaction
   scope for the retailer, clock, statement deadline, planner settings and
   advisory locks across commit, failure, reconnect and reuse. Exercise
   revocation, store switching and guest isolation with real managed test users.
3. Run the [local scenarios](verification.md) against the approved hosted
   test stack. Measure cold and steady-state response times, pool capacity,
   lock contention and export sizes. Restore an independent backup and
   compare ledger, payment and order history before declaring recovery.
4. Separately qualify payment and tax providers, [seller connections](marketplaces.md),
   fulfillment, supported devices and customer communications. Live outbound
   workers need authorized accounts, delivery recovery and independent
   confirmation of remote effects. Keep these writes disabled throughout
   [parallel testing](parallel-pilot.md).

Local rehearsals made no request to a hosted database. No hosted migration,
managed identity integration, processor connection or live listing worker
has been activated.
