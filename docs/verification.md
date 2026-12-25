# Local verification record

This record describes the candidate tested at each milestone. Later changes can
supersede earlier numbers. Reproduce the current state with `pnpm verify` in
this checkout. Each invocation starts empty test databases on private Unix
sockets. The test suite never requires real store, buyer or payment data.

## Inventory

The [initial delivery](../specs/001-retail-foundation/delivery.md) included 22
service and database tests and 12 Chromium scenarios. Its independent review
identified and confirmed fixes for workspace changes during an action,
partial barcode scans and a hold too large to redeem. The local launcher
preserved 17 seeded items across a stop and restart.

## Prices, selling and fulfillment

The [selling record](../specs/005-pricing/delivery.md) documents a complete
run at 02:34 UTC on 2026-12-25. All 42 service and database tests and 46
Chromium checks passed. The browser checks run at desktop size and at
390 × 844 with touch emulation. Test counts are cumulative. They include
the earlier inventory coverage.

| Exercise | Observed local result |
|---|---|
| Counter | Two $4.99 packs at an illustrative 8% tax cost $10.78. Cash of $12 returned $1.22. |
| Recovery | Lost replies after committed sales recovered a single order. Stale guest tabs retained proof of the original order. |
| Offline | A saved cash ticket survived relaunching Chromium disconnected using the original profile. A separate Node process read the SQLite ticket. |
| Access | Revocation preserved the journal and locked sales. Expired active staff resumed with an owner-issued code and the original device. |
| Pending cards | A simulated decline left an open balance. Replacement cash reconciled the drawer. There was no real card transaction. |
| Shipping | The guest saw $15.93 for two packs with shipping. Shipping one and canceling the other yielded $10.94. A repeated parcel was refused. |
| Pickup | A collected item could be returned once. A fully discounted item remained eligible after refunding its paid companion. |
| Concurrent claims | Rival requests for the last physical components did not produce a negative quantity or a second successful sale. |

### Workload

Using 10,000 sample variants and 30 exact barcode scans of the last item per
viewport, p95 elapsed time from Enter to rendering the new total was 14.7 ms
on desktop and 12.2 ms in the phone viewport. The target is 300 ms at a
workload agreed with pilot staff. A single local workspace request and parse
took 114 and 92 ms respectively. These timings exclude real scanner input,
external networks and checkout. They apply to this computer.

The second catalog of a new retailer could previously hit the eight-second
statement timeout when the database still had statistics from the first store.
The regression in `tests/catalog-load.test.ts` recreates that case. The
corrected request took 94 ms. Full catalog queries use a transaction-local
planner setting and restore its prior value. The timeout and tenant policies
are unchanged.

## Marketplace simulation

The [integrated candidate](../specs/010-channel-outbox/delivery.md) passed
66 service and database tests and 58 Chromium checks on 2026-12-25 at
03:26 UTC. This includes the previous scenarios and the two additional
multi-tab orderings in the [selling record](../specs/005-pricing/delivery.md).
The register workload above measured 11.9 ms and 11.8 ms p95 on this run.

| Scenario | Local result |
|---|---|
| eBay fixed price | A mismatch retained the allocation. An early cancellation later refunded one purchase exactly once. |
| Amazon existing ASIN | Acceptance for processing stayed separate from rejection and later verification. A subsequent price change preserved the verified price until confirmation. |
| Walmart fulfillment | Mixed item outcomes in one feed affected only the correct SKU and ship node. |
| Shared stock | Only one of a shop order and rival listing could allocate the last physical unit. Mixed bundle orders protected every affected component. |
| Reconciliation | A changed message could not take over a waiting purchase. A disputed withdrawal left stock allocated. An over-capacity cancellation prevented shipment until every component could be returned. |
| Browser recovery | A second tab could neither clear a newer register lock with an older response nor change the amount of an unresolved sale. |

These checks used local test records and simulated responses. See the
[provider qualification notes](marketplaces.md) before planning seller tests.

## Reporting, migration rehearsals and setup

The [adoption record](../specs/014-reporting/delivery.md) covers reporting,
opening imports, daily comparison, rollback and a separate retailer plan
simulation. Use only fictional data.

| Scenario | Observed outcome on disposable PostgreSQL |
|---|---|
| [Trading day](trading-day.md) | One register, one guest and one eBay simulator order reconciled at $38.45. Resubmission and shipping left 112 packs on hand, 9 assigned and 103 available. |
| [Report](local-reports.md) | Both repeated hours at the fall clock change were counted. The next day's refund had its own date. Missing costs remained unknown, zero costs stayed zero. |
| [Opening import](local-imports.md) | Three conflicting stock feeds did not create three sets of inventory. A changed review, duplicate source or barcode collision left no partially committed records. |
| [Parallel close](parallel-pilot.md) | A missing or changed observation broke the run. Completing a shipment marked an earlier rehearsal stale. A quiet period still blocked the pilot. |
| [Setup](local-setup.md) | Concurrent activation and renewal attempts, a decline, recovery and cancellation preserved the invoice history. An offline ticket synchronized after cancellation and the returned sale reconciled at zero drawer variance. |

### Additional local exercises

The lead ran the following separate API checks during integration. Times are
individual observations on the development machine. They are outside the
automated suite counts.

- With PostgreSQL statistics from another store, two views of a new
  10,000-variant catalog initially exceeded the eight-second statement
  limit. After using the shared bulk-read plan, Pilot returned in 42 ms
  and the 4.47 MB owner export in 193 ms. The timeout and tenant controls
  were unchanged. A regression now exercises both stores on each run.
- A month of 10,000 zero-balance SKUs on each closing count gave 90
  observations for three sources, 300,000 matched SKU identities and an
  approximately 26 MB export. The comparison took 234 ms and the export
  with checks took 2,396 ms. The lack of sales was still flagged.
- For a second synthetic month, each day had 24 orders, 48 packs sold,
  three single-pack returns and only one restocked return. Each pack cost
  $2, sold for $4.99 and carried $0.36 in illustrative tax. One sale per
  day was retried with the original request key. The expected totals and
  actual records agreed at 720 orders, 90 returns, 8,590 packs remaining
  from 10,000, $7,222.50 collected including $486 tax and $3,916.50 margin.
  The report, current stock, owner export and 30 comparisons agreed. The
  switch remained disabled.

Both month exercises used dated fixtures. They provide no elapsed pilot time
or evidence from Cart.com, Shopify or Lightspeed.

### Upgrade and failure recovery

A fresh disposable installation received a $4.49 fictional receipt and
the corresponding one-pack debit immediately before migration 006.
After the upgrade through 017 both rows were still present. The report
showed the face amount separately with unknown margin and no capture.
The Lightspeed day remained unresolved even when a zero observation was
entered. The maintained browser tests repeat this warning with a $4.99
receipt on both screen sizes.

The register export shows a $50 opening float independently of $54.99
expected and $55 counted at close. A delayed response keeps its original
report time zone and prevents changing import choices during application.
Malformed character sequences fail validation before trimming.

The launcher also recovered on five consecutive fresh starts with the
first client directed at a missing Unix socket. Each run used a fresh
second connection, one migration transaction and all 18 SQL files.

### Integrated check · 2026-12-25 04:31 UTC

The current build passed type checking, **106 service and database tests**
with zero skips, the Next production build, **78 Chromium checks** and
formatting. The browser scenarios each ran at 1440 × 940 and at 390 × 844
with touch emulation. At 10,000 offers the 30-scan register workload measured
12.2 ms p95 on desktop and 12.3 ms in the small viewport. The two synthetic
months and mixed trading day were also repeated against this version.

### Simultaneous sales across all five channels

A separate HTTP exercise started with 360 loose packs. The eBay simulator
held 30 three-packs. The Amazon and Walmart simulators each held 30 loose
packs. The remaining 210 were available to the counter and website.

Each of 30 rounds issued ten concurrent requests. The cashier sold a
three-pack, the site sold two loose packs and all three listing simulators
received one purchase each. The counter, guest and eBay transactions were
submitted twice. An owner export and a report ran alongside the purchases.
Every export was checked against its own receipts, payments and movements.

| Local workload | Counter p95 | Guest p95 | Marketplace p95 | Report p95 | Export p95 |
|---|---:|---:|---:|---:|---:|
| 17 items | 106 ms | 111 ms | 124 ms | 29 ms | 119 ms |
| 10,017 items | 483 ms | 501 ms | 513 ms | 98 ms | 501 ms |

Both runs ended with 150 paid orders, $1,288.20 collected, 60 available
packs, zero reservations and no stock differences. These figures measure
local request time including retries. The register's 300 ms target covers
barcode lookup. Measure end-to-end checkout separately with the store.
The extra workload did not submit closing count files. The comparison
limit remains 10,000 physical codes.

### Installation and recovery

A clean installation from the lockfile passed type checking, a production
build and interactive checks of opening stock, reports and the pilot screen.
Before the saved synthetic database upgrade a stopped copy was restored
independently and compared file by file. Both upgrades through 017 verified
all 18 migration digests. All 34 previous tables retained their original
contents and all nine added tables were empty. The saved demo reopened
with nine storefront products, then stopped cleanly. See the separate
[role and routing exercise](architecture.md#local-compatibility-exercise)
for the hosted database work that remains.

## What is still unverified

| Boundary | Evidence still needed |
|---|---|
| Pilot equipment | Scanner, mobile platform, receipt printer and drawer tests, actual outage and recovery, supported reader and deferred card outcomes |
| Infrastructure | Hosted database, managed identity, recovery drills, telemetry, backups, CI and deployment |
| Commerce | Seller authorization and sandbox responses, pricing and tax review, settlement, fraud, returns, carrier and domain qualification |
| Migration | Supported export mappings and identifiers from the existing systems, historical balances and unresolved events |
| Cutover | At least 30 consecutive days of reconciled parallel operation, tested rollback and explicit owner decision |

No advisory evaluator result, provider validation, store launch or cutover is
claimed. Do not retire Cart.com, Shopify or Lightspeed on these local results.
