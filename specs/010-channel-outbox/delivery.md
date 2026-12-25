# Local marketplace milestone

## Lead intake decision | 2026-12-24

The owner requested implementation of the card store plan, including eBay,
Amazon and Walmart. The work between 010 and 013 makes local marketplace
behavior testable on the reviewed [selling baseline](../005-pricing/delivery.md).
This is distinct scope under the existing constitution, with no previous
claims or spending against these new obligations. Preserve both previous
work items, their private records and limits. Local implementation only.
No live seller data or credentials, webhook, publication, API request to a
seller, spending, release, cutover, hosted CI, Issue or PR.

Work only in /home/frosty/src/card-commerce, still on the initial
001-retail-foundation branch with no commits. No other checkout is included.
Use the same private Unix socket and local synthetic PostgreSQL fixture.
The owner identified Cart.com, Shopify and Lightspeed. All three must
continue operating together through the parallel period. This delivery
is a simulation. See the [publication prerequisites](../../docs/marketplaces.md)
for what must be tested separately.

This is sensitive brownfield system work. The baseline digest is f6044f173697bbb9215060fe14142a2c03acf6f2f3c4b788f8acb02c0142f364
in ~/.local/state/card-commerce/pilot-02/selling-reviewed.sha256. The lead
verified the stock_reservations view, catalogData, checkout, once, expand,
reverse, handover, orderQuery, priceBook and Db.asMember paths.
Use those transaction and identity boundaries for the outbox and inbox.

## Selected obligations

CHANNELS covers bounded allocation, atomic replay-safe outbound and inbound
operations, provider errors, partial outcomes and reconciliation.
EBAY covers US fixed-price item, offer and fulfillment simulations.
AMAZON covers an existing catalog identity and seller-fulfilled offer workflow.
WALMART covers sample GTIN, per-node inventory and partial feed results.
The next reporting, migration, parallel operation and onboarding work is
outside these review units. Continue to defer card singles and TCGplayer.

## Carryover and exact boundaries

The 005–009 code and 42 + 46 passing checks are a candidate. The lead
split two newly demonstrated concurrent tab cases (006 T010 and 007 T010)
into 010 T002. They block the use of competing stock writers until corrected.
They remain part of the earlier work item's history and are not new advisory
evaluation units. They require local lead implementation, deterministic
browser tests and checking in the normal integrated marketplace review. Do
not repeat the earlier R03 or confer extra allowance on any parent. For 010
the prerequisite of finishing 009 is the tested application code and R03
disposition, with the two explicit conditions above.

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

- R01, architect. Prerequisites are selling R03 disposition and marketplace intake.
  Check listing and order integration, tenant and ledger design against the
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
{"schema_id":"review-binding-v1","canonical_project_id":"card-commerce","work_item_id":"pilot-marketplaces","review_epoch":"initial","canonical_delivery_ref":"/home/frosty/src/card-commerce/specs/010-channel-outbox/delivery.md","state_root":"/home/frosty/.local/state/card-commerce/pilot-03/state","budget_group_id":"pilot-marketplaces-v1","allowed_units":[{"checkpoint":"intake","review_purpose":"artifact_quality","selection_group_id":"commerce-marketplaces","inventory_digest":"05d267660f65f455eb4e02230502440a3c988148ac5eee2b89e3c64ab65387d3"},{"checkpoint":"converge","review_purpose":"artifact_quality","selection_group_id":"commerce-marketplaces","inventory_digest":"05d267660f65f455eb4e02230502440a3c988148ac5eee2b89e3c64ab65387d3"},{"checkpoint":"final-review","review_purpose":"observed_outcome","selection_group_id":"commerce-marketplaces","inventory_digest":"05d267660f65f455eb4e02230502440a3c988148ac5eee2b89e3c64ab65387d3"},{"checkpoint":"closeout","review_purpose":"observed_outcome","selection_group_id":"commerce-marketplaces","inventory_digest":"05d267660f65f455eb4e02230502440a3c988148ac5eee2b89e3c64ab65387d3"},{"checkpoint":"specify","review_purpose":"artifact_quality","selection_group_id":"commerce-010","inventory_digest":"73e060e83fbd18c76feadf0fe522f03074537133ae7a1b56823a24f014b5e2ae"},{"checkpoint":"clarify","review_purpose":"artifact_quality","selection_group_id":"commerce-010","inventory_digest":"73e060e83fbd18c76feadf0fe522f03074537133ae7a1b56823a24f014b5e2ae"},{"checkpoint":"plan","review_purpose":"artifact_quality","selection_group_id":"commerce-010","inventory_digest":"73e060e83fbd18c76feadf0fe522f03074537133ae7a1b56823a24f014b5e2ae"},{"checkpoint":"checklist","review_purpose":"artifact_quality","selection_group_id":"commerce-010","inventory_digest":"73e060e83fbd18c76feadf0fe522f03074537133ae7a1b56823a24f014b5e2ae"},{"checkpoint":"tasks","review_purpose":"artifact_quality","selection_group_id":"commerce-010","inventory_digest":"73e060e83fbd18c76feadf0fe522f03074537133ae7a1b56823a24f014b5e2ae"},{"checkpoint":"analyze","review_purpose":"artifact_quality","selection_group_id":"commerce-010","inventory_digest":"73e060e83fbd18c76feadf0fe522f03074537133ae7a1b56823a24f014b5e2ae"},{"checkpoint":"implement","review_purpose":"artifact_quality","selection_group_id":"commerce-010","inventory_digest":"73e060e83fbd18c76feadf0fe522f03074537133ae7a1b56823a24f014b5e2ae"},{"checkpoint":"specify","review_purpose":"artifact_quality","selection_group_id":"commerce-011","inventory_digest":"e751ba64b1bc43c02818874598688eeef2a5c20f1dbbe6a441cc16557a1cd572"},{"checkpoint":"clarify","review_purpose":"artifact_quality","selection_group_id":"commerce-011","inventory_digest":"e751ba64b1bc43c02818874598688eeef2a5c20f1dbbe6a441cc16557a1cd572"},{"checkpoint":"plan","review_purpose":"artifact_quality","selection_group_id":"commerce-011","inventory_digest":"e751ba64b1bc43c02818874598688eeef2a5c20f1dbbe6a441cc16557a1cd572"},{"checkpoint":"checklist","review_purpose":"artifact_quality","selection_group_id":"commerce-011","inventory_digest":"e751ba64b1bc43c02818874598688eeef2a5c20f1dbbe6a441cc16557a1cd572"},{"checkpoint":"tasks","review_purpose":"artifact_quality","selection_group_id":"commerce-011","inventory_digest":"e751ba64b1bc43c02818874598688eeef2a5c20f1dbbe6a441cc16557a1cd572"},{"checkpoint":"analyze","review_purpose":"artifact_quality","selection_group_id":"commerce-011","inventory_digest":"e751ba64b1bc43c02818874598688eeef2a5c20f1dbbe6a441cc16557a1cd572"},{"checkpoint":"implement","review_purpose":"artifact_quality","selection_group_id":"commerce-011","inventory_digest":"e751ba64b1bc43c02818874598688eeef2a5c20f1dbbe6a441cc16557a1cd572"},{"checkpoint":"specify","review_purpose":"artifact_quality","selection_group_id":"commerce-012","inventory_digest":"3225f273148ac85a8987470a92ef63ecc62fe2af7386d0aba6c946f4fbec2b7a"},{"checkpoint":"clarify","review_purpose":"artifact_quality","selection_group_id":"commerce-012","inventory_digest":"3225f273148ac85a8987470a92ef63ecc62fe2af7386d0aba6c946f4fbec2b7a"},{"checkpoint":"plan","review_purpose":"artifact_quality","selection_group_id":"commerce-012","inventory_digest":"3225f273148ac85a8987470a92ef63ecc62fe2af7386d0aba6c946f4fbec2b7a"},{"checkpoint":"checklist","review_purpose":"artifact_quality","selection_group_id":"commerce-012","inventory_digest":"3225f273148ac85a8987470a92ef63ecc62fe2af7386d0aba6c946f4fbec2b7a"},{"checkpoint":"tasks","review_purpose":"artifact_quality","selection_group_id":"commerce-012","inventory_digest":"3225f273148ac85a8987470a92ef63ecc62fe2af7386d0aba6c946f4fbec2b7a"},{"checkpoint":"analyze","review_purpose":"artifact_quality","selection_group_id":"commerce-012","inventory_digest":"3225f273148ac85a8987470a92ef63ecc62fe2af7386d0aba6c946f4fbec2b7a"},{"checkpoint":"implement","review_purpose":"artifact_quality","selection_group_id":"commerce-012","inventory_digest":"3225f273148ac85a8987470a92ef63ecc62fe2af7386d0aba6c946f4fbec2b7a"},{"checkpoint":"specify","review_purpose":"artifact_quality","selection_group_id":"commerce-013","inventory_digest":"881ef56451686cdce2cb264842b1bee3ada1c418762402bdce4c60a9b02c539b"},{"checkpoint":"clarify","review_purpose":"artifact_quality","selection_group_id":"commerce-013","inventory_digest":"881ef56451686cdce2cb264842b1bee3ada1c418762402bdce4c60a9b02c539b"},{"checkpoint":"plan","review_purpose":"artifact_quality","selection_group_id":"commerce-013","inventory_digest":"881ef56451686cdce2cb264842b1bee3ada1c418762402bdce4c60a9b02c539b"},{"checkpoint":"checklist","review_purpose":"artifact_quality","selection_group_id":"commerce-013","inventory_digest":"881ef56451686cdce2cb264842b1bee3ada1c418762402bdce4c60a9b02c539b"},{"checkpoint":"tasks","review_purpose":"artifact_quality","selection_group_id":"commerce-013","inventory_digest":"881ef56451686cdce2cb264842b1bee3ada1c418762402bdce4c60a9b02c539b"},{"checkpoint":"analyze","review_purpose":"artifact_quality","selection_group_id":"commerce-013","inventory_digest":"881ef56451686cdce2cb264842b1bee3ada1c418762402bdce4c60a9b02c539b"},{"checkpoint":"implement","review_purpose":"artifact_quality","selection_group_id":"commerce-013","inventory_digest":"881ef56451686cdce2cb264842b1bee3ada1c418762402bdce4c60a9b02c539b"}],"prior_usage_status":"confirmed_new","prior_usage":{"units":[],"corrections":0,"deltas":0},"lead_decision_ref":"Accountable Codex lead, delivery.md, Lead intake decision 2026-12-24"}
```

## R01 decision

The independent architect verified the shared inventory view, tenant
transaction and posting paths. The lead accepts the advice to freeze
prices, reserve incremental physical quantities, record independent inbound
identities, expose unresolved orders, retain external line references and
serialize shipment work with fulfillment. A purchase racing a pending
quantity change is ambiguous. Preserve both messages, block the stale
confirmation and require explicit prior-offer verification before
reprocessing. Never overwrite a consumed quantity with an older update.

R02 may read and verify ~/.local/state/card-commerce/pilot-03/readiness.sha256.
The 20-file manifest digest is 707d17e7f4c5cdec2df0e6bbdc3c55b06a03729950f621e35cc50750edaab0d4.
The four sets of prerequisites passed. Review the written intent only.
The lead owns markings and revalidation, local implementation and recovery.

## R02 and analysis

The R02 reviewer authorized marking all 32 writing criteria at 02:41:26 UTC
on 2026-12-25. The lead rechecked the 20 original input hashes. Each row
shows the three quality checklist citations, by spec line unless named.

| Feature | CHK001 | CHK002 | CHK003 |
|---|---|---|---|
| 010 | 15,41–42,55 | 23,43,65, model 3 | 31,44–45, HTTP 3 |
| 011 | 15,41,59 | 23,42–43, plan 7 | 31,44–45, model 3 |
| 012 | 15,41–42 | 23,43,55 | 31,44–45, model 3 |
| 013 | 15,41–42 | 23,43,55, HTTP 3 | 31,44–45, model 3 |

Task CHK001 follows tasks 15–16,22–23,29–30 and 010 T002. CHK002 uses
5,9,13–16,20–23,27–30,34. CHK003 uses 38, plan 11 and 010 research 3.
CHK004 uses 42 and plan 23. CHK005 uses 38,42 and delivery lines 38–75.
All 20 requirements map to 36 ordered tasks. The lead separately counted
task definitions after the initial text check counted cross-references to T010.
No readiness gap. Tests for the two T010 orderings must fail first and pass
before enabling the new inventory writer. Group T009 integrated checks.
The checklist decision grants no runtime acceptance or seller authority.

## Prerequisite browser tests

Before installing the new writer both examples in tests/browser/channels.spec.ts
failed on the prior code (pilot-03/red-tabs.log). A denial now has a version
in the IndexedDB transaction. Only a status request made with knowledge of
that version may clear the lock. A conflicting checkout closes the stale
confirmation before offering recovery at the saved total. Affected paths
passed pnpm typecheck and pnpm build, then 12 desktop and phone checks
(green-tabs2.log) and 12 repeat checks of the two examples (tabs-repeat.log).
This addresses 006 and 007 T010 pending ordinary integrated R03.

## Integrated candidate for R03

The new local candidate covers the multi-writer integration conditions of
006 T010 and 007 T010 as prerequisites in 010 T002. This review is the regular
integrated R03 of the marketplace milestone only. No review allowance or
advisory budget transfers from 005. Recheck the two current traces on the
integrated version, together with 010–013. The lead retains all dispositions.

Local graph home-frosty-src-card-commerce was refreshed for this candidate
(2,177 nodes, 4,343 edges). queueOrderUpdate callers are purchase, reverse
and Fulfillment.apply. The qualified channel-events.purchase calls checkout.
The lead checked these against their source and integration tests. The code,
migrations, launchers, dependencies and tests match all 123 entries of
~/.local/state/card-commerce/pilot-03/marketplace-expanded.sha256
(e6e107b214797581530475a52f82e5bde52e1ae50950535d0da7cd74cf99b430).
Use pilot-03/marketplacesExpanded.log
(7a4af0733630347c6cf3f7d26f3e3e2f0fe801a001307adbedd55149923a1925).
pnpm verify and the Prettier check passed with 63 database/service checks
and 56 Chromium desktop and mobile scenarios. The permission, lease and
dispute tests include cross-tenant duplicate identities and two-part shipments.

Convergence found no unaccounted local requirement after correction. 010
FR-001–002 are covered by channels.test.ts lines 20,91,424,440. FR-003
uses 120,169,210,391 plus browser/channels.spec.ts 6,50. FR-004–005 use
239,300,352,468 and the related shipment and rollback transactions.
An unmapped item could hide a second delayed line while withdrawing. The
regression at 391 failed first in red-mixed-order.log. Both line orders pass
after inspecting every line and guarding the matching revision on retry
(green-mixed-order.log). Each provider test file covers all five requirements
through three success and refusal scenarios, alongside UI flows in the same
browser suite. No provider access. Screenshots and local recovery instructions
are in docs/local-marketplaces.md. All T001–009 marked. Jev exports
for implementation and convergence stay offline pending a Git revision and
approved evaluator input. Not a deployment or independent approval.

## R03 findings and lead disposition

The independent quality reviewer /root/quality verified the hashes and supplied
logs read-only on 2026-12-25 UTC. Both T010 prerequisites passed review on the
integrated candidate, including the two orderings and their original failures.
The lead accepts three blockers as fix-before-merge within the one remediation
and one independent delta allowance. No provider or live work.

- High, FR-004 and 013 FR-004. A waiting purchase must hold its external
  order identity against changed copies. Also check matching retries
  and false identity claims from cancellation or conflicting event IDs.
- High, FR-002 and FR-003. A paid event on the same active revision must
  dispute a pending change even on mismatched price or units. Separate
  validation for posting from the protection of a disputed allocation.
  Keep manual reconciliation explicit and never auto-release the hold.
- Medium, FR-004 and FR-005. If the original components cannot be restored
  within the physical limit, persist a waiting cancellation. Block shipping
  until the store reconciles the exception. Retry the full reversal once.

The lead verified the affected paths at channel-events.ts, channel-data.ts,
orders.ts, stock.ts and channel-orders.ts. Evidence from deterministic
regressions and a fresh integrated run is required for the delta.

## R03 sole correction and delta evidence

Using ~/.local/state/card-commerce/pilot-03/ and the same checkout, the
lead reproduced all three before changing the affected behavior.
red-market-review.log and red-market-review-2.log cover changed purchase
identity, unsafe withdrawal on a mismatched line and a dropped cancellation.
green-market-review.log passed all 29 targeted tests. Two additional
checks in review-market-browser.log cover the same staff review at both
desktop and phone sizes. Tests use isolated, disposable databases and
fictional purchases. No production systems or provider accounts.

The inbox now reserves the exact external purchase identity while waiting,
compares replays and reserves active revisions during price and quantity
disputes. A retry can flag a still-unresolved simulated purchase for manual
no-sale confirmation. The operator must re-enter the order reference. The
API rechecks before exclusion and leaves stock held until a separate
verified listing change. The original reference remains taken. A cancellation
that would exceed physical capacity is queued before any component is
restocked. A waiting cancellation still blocks shipment. The new cases
are in tests/channels.test.ts, tests/amazon.test.ts and
tests/browser/channels.spec.ts. See the retry contract and
[staff guidance](../../docs/local-marketplaces.md) for the explicit recovery.

The reviewed candidate inventory is marketplace-reviewed.sha256 (123 files,
231f105597bef73223855fdf007f528e5da94d0be0822fc0a546add4160ee69c).
The lead checked that manifest and marketplacesFinal.log
(a05d90ff8d83380bc9a10637601383a0c95e81276bcf137fd9d5ff4e4849e9b1).
On 2026-12-25 at 03:26 UTC, pnpm format, pnpm verify and the final
Prettier check passed. All 66 service/DB tests and 58 Chromium checks
passed. There were no skipped tests. Only the original three findings and
their correction impact are in scope for this single delta. No other
authority or review allowance.

## Local acceptance | 2026-12-25 03:27 UTC

The independent quality reviewer verified the single delta and all source
and test log digests. The lead accepts closure of the three fix-before-merge
findings with tests/channels.test.ts lines 503–647, tests/amazon.test.ts
70–83 and tests/browser/channels.spec.ts 264–308. The lead checked the
reviewer's migration caveat against the existing synthetic demo. During
the routine under scripts/db.mjs the checksum queries showed 009 installed
and 010 new. A subsequent read showed only the final 010 digest
58155207301bbe88078f686061a90fa9b29c563cc28b61b00f0182e5eed5ef6d,
matching the source. See migration-009-010.log in the same evidence directory.
The first revision of 010 was used only with disposable databases.
All 36 tasks accepted for local use. The integrated check also resolves
the two explicit prerequisites carried under T002 from selling. Independent
review and the lead's local checks are complete. No unresolved local
blocker for this scope. Official seller qualification, production identity,
devices, migration rehearsal and live acceptance remain separate. Jev cycles
remain pending a Git revision and owner-authorized external input. There
was no external evaluation, publication, credentials, release or deployment.
