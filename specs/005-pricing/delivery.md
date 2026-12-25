# Local selling milestone

## Lead intake decision | 2026-12-24

The owner requested continued implementation of the trading card store plan.
This separately bounded work item covers 005–009 on the accepted local
[inventory baseline](../001-retail-foundation/delivery.md). It starts here with
no earlier claims or provider usage for these obligations. The inventory history
and limits remain separate and unchanged. Existing sensitive system work in
/home/frosty/src/card-commerce, branch 001-retail-foundation, still unborn.
No other repository is part of the change. The local project and this advisory
review are offline. No new provider request. Use the same private PostgreSQL
allocation, loopback web server and independent test clusters. The lead
retains sole write access. No publication, provider connections, credential
handling, production data, release, cutover or spending. No hosted CI, Issue or PR.

Known baseline includes inventory manifest 197def9a1603f5584a5e01373d6c725c43342ebb2f1f125b6ee27478fdf50ebf
in ~/.local/state/card-commerce/pilot-01/inventory-corrected.sha256. The fast
graph has 1,036 nodes and 1,757 edges. The lead checked catalogData, stockData,
inventory, combine, once, move, Offers.sell, Db.asMember and Register in the
source. Per-retailer serialization and transaction-scoped row security remain
mandatory. Reuse the operations replay journal and append-only stock ledger.

## Selected obligations

PRICING covers versioned channel prices, cost and deterministic promotions.
ORDERS covers exact totals, stale checkout rejection, payments and returns.
REGISTER covers shifts, scanner, receipts, device quota and offline recovery.
STOREFRONT covers branded tenant-specific shopping and synthetic checkout.
FULFILLMENT covers shipping and pickup with partial operations and reconciliation.

The pilot owner identified Cart.com, Shopify and Lightspeed. The Lightspeed
edition, payment reader and contract remain unknown. Model cash and payment
outcomes locally. A simulated offline card transaction has no real tender.
Device qualification, hosted domains, real tax determination, shipping services
and 30-day parallel operation stay separate.

## Review assignments

The accountable Codex lead owns all edits and dispositions in this checkout.
The menu of preferred specialist workers is unavailable to this review tool.
The lead selects the inherited GPT-6 Codex reviewers as the fallback for the
following assignments. Reasoning effort is inherited and unavailable as a
separate counter. Each is read-only with ten minutes and 10k output tokens.
Use elapsed time and a concise report when token counters are unavailable.
Review only the scoped Card Commerce code, specifications, application
documentation and named evidence, plus the governing policies and skills.
No mutation, external communication, secrets, payment data or delegation.
One correction pass and one delta across this bounded delivery.

- R01, architect. Prerequisites are inventory acceptance and selling intake.
  Check actual application paths, tenant and ledger design against the
  roadmap. Recommend a bounded architecture and failure tests. The lead
  checks the advice against the schema, scope and integration suite.
- R02, independent requirements reviewer. Depends on R01 and written tasks.
  Review the milestone scope, specs, plans, checklist and task files. Supply
  checklist decisions, citations and blockers. The lead records judgments
  against the reviewed hashes and runs the Spec Kit prerequisites.
- R03, independent quality reviewer. Depends on integrated code and a passing
  pnpm verify. Use the code-review-and-quality skill, review changes against
  the original baseline and the milestone-specific manifest and log in private
  state. Report severity, evidence, unresolved scope and proposed disposition.
  The lead verifies the manifest and reruns checks on any correction.

```review-binding-v1
{"schema_id":"review-binding-v1","canonical_project_id":"card-commerce","work_item_id":"pilot-selling","review_epoch":"initial","canonical_delivery_ref":"/home/frosty/src/card-commerce/specs/005-pricing/delivery.md","state_root":"/home/frosty/.local/state/card-commerce/pilot-02/state","budget_group_id":"pilot-selling-v1","allowed_units":[{"checkpoint":"intake","review_purpose":"artifact_quality","selection_group_id":"commerce-selling","inventory_digest":"11a9d23e45c1c72b0c95604e30c6f23399e68540d08074bd04abcf1e95b4b813"},{"checkpoint":"converge","review_purpose":"artifact_quality","selection_group_id":"commerce-selling","inventory_digest":"11a9d23e45c1c72b0c95604e30c6f23399e68540d08074bd04abcf1e95b4b813"},{"checkpoint":"final-review","review_purpose":"observed_outcome","selection_group_id":"commerce-selling","inventory_digest":"11a9d23e45c1c72b0c95604e30c6f23399e68540d08074bd04abcf1e95b4b813"},{"checkpoint":"closeout","review_purpose":"observed_outcome","selection_group_id":"commerce-selling","inventory_digest":"11a9d23e45c1c72b0c95604e30c6f23399e68540d08074bd04abcf1e95b4b813"},{"checkpoint":"specify","review_purpose":"artifact_quality","selection_group_id":"commerce-005","inventory_digest":"abe82feda04f142c8e66e86da911285202a6111df87d8d9958356c6b59f755c5"},{"checkpoint":"clarify","review_purpose":"artifact_quality","selection_group_id":"commerce-005","inventory_digest":"abe82feda04f142c8e66e86da911285202a6111df87d8d9958356c6b59f755c5"},{"checkpoint":"plan","review_purpose":"artifact_quality","selection_group_id":"commerce-005","inventory_digest":"abe82feda04f142c8e66e86da911285202a6111df87d8d9958356c6b59f755c5"},{"checkpoint":"checklist","review_purpose":"artifact_quality","selection_group_id":"commerce-005","inventory_digest":"abe82feda04f142c8e66e86da911285202a6111df87d8d9958356c6b59f755c5"},{"checkpoint":"tasks","review_purpose":"artifact_quality","selection_group_id":"commerce-005","inventory_digest":"abe82feda04f142c8e66e86da911285202a6111df87d8d9958356c6b59f755c5"},{"checkpoint":"analyze","review_purpose":"artifact_quality","selection_group_id":"commerce-005","inventory_digest":"abe82feda04f142c8e66e86da911285202a6111df87d8d9958356c6b59f755c5"},{"checkpoint":"implement","review_purpose":"artifact_quality","selection_group_id":"commerce-005","inventory_digest":"abe82feda04f142c8e66e86da911285202a6111df87d8d9958356c6b59f755c5"},{"checkpoint":"specify","review_purpose":"artifact_quality","selection_group_id":"commerce-006","inventory_digest":"8b9126be090a6f80388ae4d42ae75845baffe983631b84b61818e00e75a9dece"},{"checkpoint":"clarify","review_purpose":"artifact_quality","selection_group_id":"commerce-006","inventory_digest":"8b9126be090a6f80388ae4d42ae75845baffe983631b84b61818e00e75a9dece"},{"checkpoint":"plan","review_purpose":"artifact_quality","selection_group_id":"commerce-006","inventory_digest":"8b9126be090a6f80388ae4d42ae75845baffe983631b84b61818e00e75a9dece"},{"checkpoint":"checklist","review_purpose":"artifact_quality","selection_group_id":"commerce-006","inventory_digest":"8b9126be090a6f80388ae4d42ae75845baffe983631b84b61818e00e75a9dece"},{"checkpoint":"tasks","review_purpose":"artifact_quality","selection_group_id":"commerce-006","inventory_digest":"8b9126be090a6f80388ae4d42ae75845baffe983631b84b61818e00e75a9dece"},{"checkpoint":"analyze","review_purpose":"artifact_quality","selection_group_id":"commerce-006","inventory_digest":"8b9126be090a6f80388ae4d42ae75845baffe983631b84b61818e00e75a9dece"},{"checkpoint":"implement","review_purpose":"artifact_quality","selection_group_id":"commerce-006","inventory_digest":"8b9126be090a6f80388ae4d42ae75845baffe983631b84b61818e00e75a9dece"},{"checkpoint":"specify","review_purpose":"artifact_quality","selection_group_id":"commerce-007","inventory_digest":"6b29a17d7d9192dee4daa5395c82b102e3063c53db4f6a58aed583fd87bc0dd9"},{"checkpoint":"clarify","review_purpose":"artifact_quality","selection_group_id":"commerce-007","inventory_digest":"6b29a17d7d9192dee4daa5395c82b102e3063c53db4f6a58aed583fd87bc0dd9"},{"checkpoint":"plan","review_purpose":"artifact_quality","selection_group_id":"commerce-007","inventory_digest":"6b29a17d7d9192dee4daa5395c82b102e3063c53db4f6a58aed583fd87bc0dd9"},{"checkpoint":"checklist","review_purpose":"artifact_quality","selection_group_id":"commerce-007","inventory_digest":"6b29a17d7d9192dee4daa5395c82b102e3063c53db4f6a58aed583fd87bc0dd9"},{"checkpoint":"tasks","review_purpose":"artifact_quality","selection_group_id":"commerce-007","inventory_digest":"6b29a17d7d9192dee4daa5395c82b102e3063c53db4f6a58aed583fd87bc0dd9"},{"checkpoint":"analyze","review_purpose":"artifact_quality","selection_group_id":"commerce-007","inventory_digest":"6b29a17d7d9192dee4daa5395c82b102e3063c53db4f6a58aed583fd87bc0dd9"},{"checkpoint":"implement","review_purpose":"artifact_quality","selection_group_id":"commerce-007","inventory_digest":"6b29a17d7d9192dee4daa5395c82b102e3063c53db4f6a58aed583fd87bc0dd9"},{"checkpoint":"specify","review_purpose":"artifact_quality","selection_group_id":"commerce-008","inventory_digest":"46ac20fb58cfaae9fce61a5e25c9ee7afcc6140db48e26f3d981d24d641987fa"},{"checkpoint":"clarify","review_purpose":"artifact_quality","selection_group_id":"commerce-008","inventory_digest":"46ac20fb58cfaae9fce61a5e25c9ee7afcc6140db48e26f3d981d24d641987fa"},{"checkpoint":"plan","review_purpose":"artifact_quality","selection_group_id":"commerce-008","inventory_digest":"46ac20fb58cfaae9fce61a5e25c9ee7afcc6140db48e26f3d981d24d641987fa"},{"checkpoint":"checklist","review_purpose":"artifact_quality","selection_group_id":"commerce-008","inventory_digest":"46ac20fb58cfaae9fce61a5e25c9ee7afcc6140db48e26f3d981d24d641987fa"},{"checkpoint":"tasks","review_purpose":"artifact_quality","selection_group_id":"commerce-008","inventory_digest":"46ac20fb58cfaae9fce61a5e25c9ee7afcc6140db48e26f3d981d24d641987fa"},{"checkpoint":"analyze","review_purpose":"artifact_quality","selection_group_id":"commerce-008","inventory_digest":"46ac20fb58cfaae9fce61a5e25c9ee7afcc6140db48e26f3d981d24d641987fa"},{"checkpoint":"implement","review_purpose":"artifact_quality","selection_group_id":"commerce-008","inventory_digest":"46ac20fb58cfaae9fce61a5e25c9ee7afcc6140db48e26f3d981d24d641987fa"},{"checkpoint":"specify","review_purpose":"artifact_quality","selection_group_id":"commerce-009","inventory_digest":"016b797e06a60dcfceb44a452493eccaf17360a43cc0c5bb8f15d9ab85f4df92"},{"checkpoint":"clarify","review_purpose":"artifact_quality","selection_group_id":"commerce-009","inventory_digest":"016b797e06a60dcfceb44a452493eccaf17360a43cc0c5bb8f15d9ab85f4df92"},{"checkpoint":"plan","review_purpose":"artifact_quality","selection_group_id":"commerce-009","inventory_digest":"016b797e06a60dcfceb44a452493eccaf17360a43cc0c5bb8f15d9ab85f4df92"},{"checkpoint":"checklist","review_purpose":"artifact_quality","selection_group_id":"commerce-009","inventory_digest":"016b797e06a60dcfceb44a452493eccaf17360a43cc0c5bb8f15d9ab85f4df92"},{"checkpoint":"tasks","review_purpose":"artifact_quality","selection_group_id":"commerce-009","inventory_digest":"016b797e06a60dcfceb44a452493eccaf17360a43cc0c5bb8f15d9ab85f4df92"},{"checkpoint":"analyze","review_purpose":"artifact_quality","selection_group_id":"commerce-009","inventory_digest":"016b797e06a60dcfceb44a452493eccaf17360a43cc0c5bb8f15d9ab85f4df92"},{"checkpoint":"implement","review_purpose":"artifact_quality","selection_group_id":"commerce-009","inventory_digest":"016b797e06a60dcfceb44a452493eccaf17360a43cc0c5bb8f15d9ab85f4df92"}],"prior_usage_status":"confirmed_new","prior_usage":{"units":[],"corrections":0,"deltas":0},"lead_decision_ref":"Accountable Codex lead, delivery.md, Lead intake decision 2026-12-24"}
```

R01 confirmed that posted stock effects, channel decisions and replay must share
the same seller transaction. Its recommendations for specific cases are in the
five research files. R02 may inspect the initial spec/plan/task/checklist hashes
in ~/.local/state/card-commerce/pilot-02/readiness.sha256. All five prerequisite
checks passed. The original baseline tests remain intact. This review covers
writing quality only. It grants no live or hardware acceptance.

## R02 and analysis

On 2026-12-25 at 01:41:40 UTC the independent reviewer authorized the lead
to mark all 40 criteria satisfied against the 25 original files in the private
readiness.sha256 manifest. Digest b1566ddd9c57ca8b7221a02e630e344058bfe65842fd885be0b83e0aef144aa4.
Preserve this historical result. Recheck changes before reuse. The reviewer
cited the following spec lines and supplemental documents for the quality items.

| Spec | CHK001 | CHK002 | CHK003 |
|---|---|---|---|
| 005 | 15,35,41–42,55,65 | 23,43,45,49 | 31,35,44 |
| 006 | 15,35,41,55 | 23,42–43, research 3 | 31,44–45,55,65 |
| 007 | 15,41,45,55, tasks 16 | 23,35,42–43, model 3 | 31,44–45,59, HTTP 3 |
| 008 | 15,41–42 | 23,35,43–44, plan 7 | 31,44–45, research 3 |
| 009 | 15,41–42, HTTP 3 | 23,35,42,45 | 31,43–45,55, model 3 |

Task readiness across all five uses tasks 15–16,22–23,29–30 for mapping,
5,9,13–16,20–23,27–30,34 for outcomes, 38 and plan 11 for sequencing, 42 and
plan 23 for checks, 38,42 and this record for permissions. All 25 requirements
map to the 45 tasks. No blocking gaps or unresolved business choices for the
local milestone. The lead accepts these clarifications. Tax settings are owner-only
under 006 HTTP and T006. A tendered or public checkout always requires a quote.
Only the former test basket accepts no quote. Offline tickets use a frozen quote
and unpaid amounts are ineligible for refunds and close. Record the sample, catalog
size and measurement interval for the lookup target. No hardware result implied.

## Integrated candidate for R03

The lead accepted the integrated local tests for T001–T009 of 005–009 before
the independent review. All 92 application, migration, lock, launcher and test
files match ~/.local/state/card-commerce/pilot-02/selling-source.sha256 whose
SHA-256 is c37f61c85bca385593ce754a7c5911c3e1757d0242991f328f2f6fbc58e8ac73.
The quality reviewer can read that manifest, the previous inventory manifest
named above, and pilot-02/sellVerify2.log (9c60a976eab9f5da33bbe070bfd7c0f74a2f4619d60753f590eb10f86d2e5b5d)
as evidence. Use `sha256sum -c --quiet` on the current manifest and inspect
the integrated candidate without modifying files. The graph was refreshed at
1,682 nodes and 3,339 edges. No unrelated files, credentials or browser data.

The 2026-12-25 02:15 UTC `pnpm verify` run passed type checks, 39 service
and database tests, a production build and 30 Chromium scenarios with no
retries. With 10,000 generated offers and 30 scans per viewport, p95 Enter to
basket DOM update was 11.8 ms on desktop and 11.3 ms at phone dimensions.
One loopback workspace fetch plus parse was 107 ms and 96 ms respectively.
The separate 500 exact lookups p95 was 0.122 ms. These results cover a
development machine only. The lead also started the persistent local database
after upgrading and inspected the inventory, register and shop without real data.
The implementation guide is [local selling](../../docs/local-selling.md).

## R03 findings and correction scope

The first independent review, resumed after interruption against the same
manifest, returned seven actionable findings and a recovery evidence gap.
The lead verified the cited code. Disposition for each is fix-before-merge
within one correction batch. There is no acceptance of this candidate yet.

1. A rejected shift could keep selling. Persist a sales lock on definitive
   authorization or device denial. Cover a revoked operator and a true outage.
2. An invited member could lose the ability to close a shift after 12 hours.
   Issue a short, single-use owner-controlled return code for active local staff.
   Reuse the same membership and require the original device.
3. An ambiguous counter sale could get a fresh key after closing the dialog.
   Persist the original operation and block a new basket until resolution.
4. Another shopper tab could replace an unconfirmed order proof. Serialize
   writes and prevent stale cart mutations from erasing a newer receipt.
5. On a shift change, reset transient basket, receipt, cash and drawer state
   before pricing. Reproduce with two register tabs.
6. A paid item refunded next to a free item could prevent handling of the free
   item. Use captured tender and per-line eligibility for both staff actions.
7. Repeated shipment with a new operation key could deliver more units.
   Deduplicate carrier and tracking per order inside the lock.
8. Restart evidence must include distinct SQLite processes and a persistent
   Chromium profile across a real relaunch. Previous runs covered connection
   and page reopening only.

## Evidence for the single R03 delta

The recovery tests first reproduced the repeated parcel and missing staff
re-entry failure. The correction uses a follow-up migration 009 for short-lived
single-use local access and parcel uniqueness. Original migrations remain
intact. Demo return codes use the existing local invitation entry point.
A server denial durably blocks further sales in the IndexedDB journal. The
same membership and proof on the same device are required to resume. No
access to a live identity provider is implied. SQLite is reopened in an
independent Node process. Browser automation also relaunches Chromium with
the original profile and no connection.

Both counter and storefront persist the original checkout intent before
issuing a request. Browser locks cover the short compare-and-swap with local
storage. Tests cover interrupted responses, stale cart mutation even without
storage notifications, shift changes, free units and denial recovery. One
initial stale-tab check timed out when the tab had actually received the
pending state. It now suppresses notifications before the page listener runs.

The first combined correction run passed 41 service and 45 of 46 browser
tests. A phone load test hit PostgreSQL 57014 on workspace load. The lead
confirmed a 007 FR-005 availability regression and chose fix-before-merge
in the same correction batch. To reproduce, seed two successive retailers
with 10,000 variants and barcodes, analyzing the first before loading the
second. Tests in tests/catalog-load.test.ts and tests/volume.ts reproduce
the actual HTTP failure. A disposable SQL probe timed out twice after
returning the first tenant in 39 and 44 ms. The catalog alone timed out.
EXPLAIN estimated one SKU and selected repeated per-retailer scans of the
entire SKU code index as inner joins. Changing just the bulk join strategy
completed in 36 ms. Catalog reads now discourage nested loops locally for
this one full projection, immediately restoring the previous planner setting.
The eight-second database deadline and forced tenant policies are unchanged.
The independent reviewer may inspect the scoped regression and the three
private logs catalog-red.log, sellingCorrected.log and sellingFinal.log in
pilot-02. Superseded candidates are not the final review input.

The corrected 97-file input for the single delta is
~/.local/state/card-commerce/pilot-02/selling-reviewed.sha256 with digest
f6044f173697bbb9215060fe14142a2c03acf6f2f3c4b788f8acb02c0142f364.
The lead has verified all hashes. The same independent R03 reviewer and
read-only permissions apply. Ten minutes and 10k output tokens for the delta.
Dependencies are the initial R03 findings, this correction and the complete
passing tests. Verify the scoped corrections against the initial R03 findings
and the 007 load failure only. Supply evidence and remaining blockers. The
lead retains sole write responsibility and accepts or dispositions.

At 02:34 UTC on 2026-12-25 the full pnpm verify and formatting checks passed,
42 service and database tests plus 46 browser checks, no retries. The private
sellingFinal.log digest is a9c9f14e554ff11af5912547b4b997f3da200c280f017bf4052ab48260ffa7ea.
The second 10,000-offer retailer read in the regression took 94 ms. The same
30-scan p95 on desktop and phone dimensions was 14.7 and 12.2 ms respectively.
A single workspace fetch plus parse took 114 and 92 ms. The graph refreshed
to 1,705 nodes and 3,406 edges. The persistent demo applied 009 successfully.

## R03 delta and accountable lead split decision

The independent delta verified the 97 files, log, single-use reentry, stale
guest protection, clean shift transitions, zero-value returns, parcel identity,
real restart evidence and catalog timeout correction. The accountable lead
also checked the 15 story tests and 25 requirements against the five plans,
45 completed tasks and constitution. The original remediation round and its
one delta are exhausted. Two newly demonstrated orderings remain blockers.
These are fix-before-merge, distinct from the closed earlier paths.

- High, 007 FR-005. A successful status response in till/page.tsx:140–166
  could clear a later denial written in a second tab in till/store.ts:137–147.
- Medium, 006 FR-001 and FR-002. The conflict path in tender.tsx:76–155
  could adopt another tab's pending sale while showing the old total.

The lead chooses a split. Record the two new orderings as T010 in each
affected task file. They are prerequisites for shared channel work under
[010 T002](../010-channel-outbox/tasks.md). Tie approval to observed
revisions, test at the browser boundary, and include the cross-channel
integration evidence in the next regular integrated check. No new selling
scope, reviewer cycle, evaluation unit, budget or pass is claimed. The lead
retains write ownership. No more reviewer rounds for this candidate. Do
not treat the frozen selling candidate as accepted or releasable. All
other 005–009 local outcomes passed. This does not authorize live use.

Both split requirements now have local red and green browser evidence
[under 010 T002](../010-channel-outbox/delivery.md#prerequisite-browser-tests).
Review the integrated candidate there before acceptance. The earlier
manifest and its disposition remain unchanged.

## Integrated acceptance | 2026-12-25 03:27 UTC

The subsequent [marketplace integration](../010-channel-outbox/delivery.md)
includes both T010 cases under 010 T002. The regular independent marketplace
review confirmed that the stale-reply and conflicting-tender cases were
resolved. Both regressions passed again in the final 66 + 58 integrated run.
The lead accepts 005–009 on that integrated candidate, manifest
231f105597bef73223855fdf007f528e5da94d0be0822fc0a546add4160ee69c.
The earlier incomplete candidate retains its original disposition. No
further selling review or allowance was used. Synthetic testing only, no
production or provider qualification. Advisory evaluation remains pending.
