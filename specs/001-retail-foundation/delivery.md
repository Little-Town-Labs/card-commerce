# Card Commerce · Pilot inventory milestone

## Lead intake decision | 2026-12-24

The owner requested implementation of the approved Card Commerce plan. The accountable
Codex lead established a new local project and this first inventory work item in an
empty directory on Powerstation. This work item originated here. It has no prior review
or provider usage. The new binding below covers the approved 001–004 outcomes only.
One shared correction and one shared delta apply. No state was imported or reset.
The lifecycle review is advisory and no new provider spend is authorized.

- Local base is unborn, branch 001-retail-foundation, checkout /home/frosty/src/card-commerce.
- Local-only engineering work. GitHub publication, Issue, Project 4 routing, PR and merge
  are deferred until separately authorized. No live accounts, credentials or deploys.
- Greenfield, system, sensitive. Accountable lead owns architecture, integration,
  all mutations, canonical status and disposition. The current Codex session is the
  execution engine. Independent review uses a bounded read-only reviewer.
- Allocation card-commerce-pilot-01. Use isolated local PostgreSQL and ephemeral
  database per check, app on loopback, runtime files ignored. No shared commerce data.
- Goal is a runnable two-retailer exercise of administration, stock, catalog, packaging,
  bundles and test sales. Later features retain the original roadmap. A successful
  simulation confers no authority to retire Cart, Shopify or Lightspeed.
- This local review uses the installed Jev 1.0.2 helper and the offline harness in
  ~/.codex/worktrees/lifecycle-review-harness/agent-evaluation at 5159467 with
  pre-existing local changes. Catalog synchronization check passed. Private exports
  are adjacent to the state root, under exports. Initial cycles await real Git
  provenance and model/approval evidence. Neither a zero revision nor an invented
  commit is accepted as evidence here. No semantic score or release acceptance.

## Selected obligations

FOUNDATION covers isolated staff, retailer and location management. CATALOG covers
variants, prices and product discovery. STOCK covers attributable receipts, transfers,
adjustments and reservations. PACKAGING covers openings, bundles and test sales.
These product outcomes are the frozen inventory for the corresponding local units.
Integration review spans all four. Reuse the canonical units and preserved claims.

```review-binding-v1
{"schema_id":"review-binding-v1","canonical_project_id":"card-commerce","work_item_id":"pilot-inventory","review_epoch":"initial","canonical_delivery_ref":"/home/frosty/src/card-commerce/specs/001-retail-foundation/delivery.md","state_root":"/home/frosty/.local/state/card-commerce/pilot-01/state","budget_group_id":"pilot-inventory-v1","allowed_units":[{"checkpoint":"intake","review_purpose":"artifact_quality","selection_group_id":"commerce-pilot","inventory_digest":"664b91f951d58d04b63cf9f031fc5ed62956345d54d1e113c7e28603b12a61df"},{"checkpoint":"constitution","review_purpose":"artifact_quality","selection_group_id":"commerce-pilot","inventory_digest":"664b91f951d58d04b63cf9f031fc5ed62956345d54d1e113c7e28603b12a61df"},{"checkpoint":"converge","review_purpose":"artifact_quality","selection_group_id":"commerce-pilot","inventory_digest":"664b91f951d58d04b63cf9f031fc5ed62956345d54d1e113c7e28603b12a61df"},{"checkpoint":"final-review","review_purpose":"observed_outcome","selection_group_id":"commerce-pilot","inventory_digest":"664b91f951d58d04b63cf9f031fc5ed62956345d54d1e113c7e28603b12a61df"},{"checkpoint":"closeout","review_purpose":"observed_outcome","selection_group_id":"commerce-pilot","inventory_digest":"664b91f951d58d04b63cf9f031fc5ed62956345d54d1e113c7e28603b12a61df"},{"checkpoint":"specify","review_purpose":"artifact_quality","selection_group_id":"commerce-001","inventory_digest":"470ef92e8c3f31694b1d7ddfbfcf0ce3da947ed4ebaa605822ba3ac1d97c4191"},{"checkpoint":"clarify","review_purpose":"artifact_quality","selection_group_id":"commerce-001","inventory_digest":"470ef92e8c3f31694b1d7ddfbfcf0ce3da947ed4ebaa605822ba3ac1d97c4191"},{"checkpoint":"plan","review_purpose":"artifact_quality","selection_group_id":"commerce-001","inventory_digest":"470ef92e8c3f31694b1d7ddfbfcf0ce3da947ed4ebaa605822ba3ac1d97c4191"},{"checkpoint":"checklist","review_purpose":"artifact_quality","selection_group_id":"commerce-001","inventory_digest":"470ef92e8c3f31694b1d7ddfbfcf0ce3da947ed4ebaa605822ba3ac1d97c4191"},{"checkpoint":"tasks","review_purpose":"artifact_quality","selection_group_id":"commerce-001","inventory_digest":"470ef92e8c3f31694b1d7ddfbfcf0ce3da947ed4ebaa605822ba3ac1d97c4191"},{"checkpoint":"analyze","review_purpose":"artifact_quality","selection_group_id":"commerce-001","inventory_digest":"470ef92e8c3f31694b1d7ddfbfcf0ce3da947ed4ebaa605822ba3ac1d97c4191"},{"checkpoint":"implement","review_purpose":"artifact_quality","selection_group_id":"commerce-001","inventory_digest":"470ef92e8c3f31694b1d7ddfbfcf0ce3da947ed4ebaa605822ba3ac1d97c4191"},{"checkpoint":"specify","review_purpose":"artifact_quality","selection_group_id":"commerce-002","inventory_digest":"ee9365e483a4f0e5e09628f206db6eb8ca97738a4ce6d7ef85dced7f29c107ae"},{"checkpoint":"clarify","review_purpose":"artifact_quality","selection_group_id":"commerce-002","inventory_digest":"ee9365e483a4f0e5e09628f206db6eb8ca97738a4ce6d7ef85dced7f29c107ae"},{"checkpoint":"plan","review_purpose":"artifact_quality","selection_group_id":"commerce-002","inventory_digest":"ee9365e483a4f0e5e09628f206db6eb8ca97738a4ce6d7ef85dced7f29c107ae"},{"checkpoint":"checklist","review_purpose":"artifact_quality","selection_group_id":"commerce-002","inventory_digest":"ee9365e483a4f0e5e09628f206db6eb8ca97738a4ce6d7ef85dced7f29c107ae"},{"checkpoint":"tasks","review_purpose":"artifact_quality","selection_group_id":"commerce-002","inventory_digest":"ee9365e483a4f0e5e09628f206db6eb8ca97738a4ce6d7ef85dced7f29c107ae"},{"checkpoint":"analyze","review_purpose":"artifact_quality","selection_group_id":"commerce-002","inventory_digest":"ee9365e483a4f0e5e09628f206db6eb8ca97738a4ce6d7ef85dced7f29c107ae"},{"checkpoint":"implement","review_purpose":"artifact_quality","selection_group_id":"commerce-002","inventory_digest":"ee9365e483a4f0e5e09628f206db6eb8ca97738a4ce6d7ef85dced7f29c107ae"},{"checkpoint":"specify","review_purpose":"artifact_quality","selection_group_id":"commerce-003","inventory_digest":"f01e3cb57b13c420144d62343f126e765b93a3ac9c332b5c5f82091ca45a5f25"},{"checkpoint":"clarify","review_purpose":"artifact_quality","selection_group_id":"commerce-003","inventory_digest":"f01e3cb57b13c420144d62343f126e765b93a3ac9c332b5c5f82091ca45a5f25"},{"checkpoint":"plan","review_purpose":"artifact_quality","selection_group_id":"commerce-003","inventory_digest":"f01e3cb57b13c420144d62343f126e765b93a3ac9c332b5c5f82091ca45a5f25"},{"checkpoint":"checklist","review_purpose":"artifact_quality","selection_group_id":"commerce-003","inventory_digest":"f01e3cb57b13c420144d62343f126e765b93a3ac9c332b5c5f82091ca45a5f25"},{"checkpoint":"tasks","review_purpose":"artifact_quality","selection_group_id":"commerce-003","inventory_digest":"f01e3cb57b13c420144d62343f126e765b93a3ac9c332b5c5f82091ca45a5f25"},{"checkpoint":"analyze","review_purpose":"artifact_quality","selection_group_id":"commerce-003","inventory_digest":"f01e3cb57b13c420144d62343f126e765b93a3ac9c332b5c5f82091ca45a5f25"},{"checkpoint":"implement","review_purpose":"artifact_quality","selection_group_id":"commerce-003","inventory_digest":"f01e3cb57b13c420144d62343f126e765b93a3ac9c332b5c5f82091ca45a5f25"},{"checkpoint":"specify","review_purpose":"artifact_quality","selection_group_id":"commerce-004","inventory_digest":"2f220a2d642a4f34ff11ad18aa7ca77c3b51a9f508d721b96b3513dfe5d7d95f"},{"checkpoint":"clarify","review_purpose":"artifact_quality","selection_group_id":"commerce-004","inventory_digest":"2f220a2d642a4f34ff11ad18aa7ca77c3b51a9f508d721b96b3513dfe5d7d95f"},{"checkpoint":"plan","review_purpose":"artifact_quality","selection_group_id":"commerce-004","inventory_digest":"2f220a2d642a4f34ff11ad18aa7ca77c3b51a9f508d721b96b3513dfe5d7d95f"},{"checkpoint":"checklist","review_purpose":"artifact_quality","selection_group_id":"commerce-004","inventory_digest":"2f220a2d642a4f34ff11ad18aa7ca77c3b51a9f508d721b96b3513dfe5d7d95f"},{"checkpoint":"tasks","review_purpose":"artifact_quality","selection_group_id":"commerce-004","inventory_digest":"2f220a2d642a4f34ff11ad18aa7ca77c3b51a9f508d721b96b3513dfe5d7d95f"},{"checkpoint":"analyze","review_purpose":"artifact_quality","selection_group_id":"commerce-004","inventory_digest":"2f220a2d642a4f34ff11ad18aa7ca77c3b51a9f508d721b96b3513dfe5d7d95f"},{"checkpoint":"implement","review_purpose":"artifact_quality","selection_group_id":"commerce-004","inventory_digest":"2f220a2d642a4f34ff11ad18aa7ca77c3b51a9f508d721b96b3513dfe5d7d95f"}],"prior_usage_status":"confirmed_new","prior_usage":{"units":[],"corrections":0,"deltas":0},"lead_decision_ref":"Accountable Codex lead, delivery.md, Lead intake decision 2026-12-24"}
```

## Bounded review assignments

Codex lead performs all mutations. Current session is GPT-6 via Codex, with inherited
runtime settings. The named model lanes cannot be selected by this session for a
full-context review, so the lead selects the available inherited GPT-6 reviewer as
fallback for each read-only assignment. No production, provider or Git operations.
Reasoning is inherited and not separately exposed. Each has a 10 minute, 10k output
token limit, wall time and concise findings govern when token counters are unavailable.
One remediation and one delta across the milestone. Lead reviews and accepts evidence.
No canonical file writes, network submission, tests with side effects or outside paths.

- R01 depends on constitution and 001 scope. Architect reads the foundation scope and
  proposes isolation and concurrency design checks for PostgreSQL and NestJS. Return
  bounded criteria for the 001–004 plans. Lead verifies with inventory integration tests.
- R02 depends on frozen 001–004 artifacts. Independent requirements reviewer reads
  specs/, .specify/ and .agents/skills for consistency, readiness and checklist judgments.
  Return item IDs, file and section citations, any blockers. Lead checks exact hashes,
  Spec Kit prerequisites and records judgments before implementation.
- R03 depends on integrated code and deterministic checks. Independent quality
  reviewer inspects application, tests and docs read-only, as specified by the
  code-review-and-quality skill. Return severity, evidence, dispositions and
  unresolved boundaries. Lead reruns pnpm verify after any corrections.

## Integrated candidate for R03

The source manifest at ~/.local/state/card-commerce/pilot-01/inventory-source.sha256
covers the 50 application, migration, test, runner and dependency files under review.
Its digest is cc69faf696fad4d3c5dfff0567607e70e6e405473f18c849302b1c9e526b8b6c.
The adjacent verify1.log recorded 21 domain, DB and HTTP tests and 8 browser
scenarios passing. The reviewer may read these two local evidence files. The lead
retains sole responsibility for editing the canonical delivery record.

## R03 correction and single delta assignment

R03 accepted three findings as fix-before-merge. The first has high severity and
violates retailer separation in 001 FR-004. A delayed response could reveal
the previous store's invitation. Verify the current membership, role, location and
session before returning responses and bind reconciliation reads to their context.
A medium 002 FR-004 violation auto-selected partial scans. Require exact SKU or
barcode for Enter and show item codes. A medium 004 FR-004 violation accepted
duplicate lines too large to redeem once combined. Enforce one normalized limit.

The lead reproduced all three failures in r03red.log before making one correction
pass. r03verify.log records 22 passing tests and 12 browser checks. Read-only R03
delta depends on this result and the original R03 review. The same reviewer and
limits apply to this pass. Compare the corrected working files and evidence in
~/.local/state/card-commerce/pilot-01/{inventory-corrected.sha256,r03verify.log}
to the original findings only. The corrected manifest digest is
197def9a1603f5584a5e01373d6c725c43342ebb2f1f125b6ee27478fdf50ebf.
The lead verifies the hashes and accepts or dispositions the result. Two linked
follow-ups are checkout price confirmation in 005/006 and lookup performance in
007, tracked on the [roadmap](../../docs/roadmap.md). No provider usage.

## Local disposition

R03 reviewed the corrected 50-file manifest and the check output. All three
original blockers were resolved on the single delta. The accountable lead checked
12 user scenarios, 19 functional requirements, four plan designs and the applicable
provisions of all 12 principles. No gap remains for these local 001–004 tasks.
All 36 tasks completed. Checks included a clean PostgreSQL boot, replay and
last-stock races, forced row security, browser interactions and a stop/start of
the persistent demo with the same session and all 17 seeded items. Formatting
checks passed. The fast local graph for home-frosty-src-card-commerce refreshed
on the corrected files with 1,036 nodes and 1,757 edges. The lead verified
the graph's register, ledger and catalog paths in the source and tests.

This is historical candidate evidence. Follow later delivery records for changes
on top of this local baseline. The original scope is accepted for local use only.
There is no hosted CI result, Git commit or remote, release, provider approval
or deployment. The advisory checks are pending prerequisite evidence. The
inventory owner is still the incumbent retailer system for all real transactions.
