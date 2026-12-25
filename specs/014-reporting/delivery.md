# Reporting, reconciliation and retailer setup

## Lead intake decision | 2026-12-24

The owner requested implementation of the trading card store plan. The
[roadmap](../../docs/roadmap.md) identifies adoption work after the three
marketplaces. This sensitive brownfield milestone covers 014–017. Preserve
the inventory, selling and marketplace delivery decisions and private records.
These are four distinct remaining obligations with no use of earlier allowances
and no previous claims or spending. The constitution and prior decisions apply.

Use /home/frosty/src/card-commerce only, an uncommitted standalone checkout
on 001-retail-foundation. Use synthetic data, disposable database tests and
the existing loopback PostgreSQL application. No remote or provider action,
seller credentials, hosted CI, purchases, real exports, customer information,
release, deployment, PR, Issue or cutover. No production readiness conclusion
is possible. Keep Cart.com, Shopify and Lightspeed as the only real operators.
Use all three systems together throughout the parallel period until an owner
authorizes the joint transition. The Lightspeed edition and device support
remain unknown.

The baseline [marketplace decision](../010-channel-outbox/delivery.md)
identifies the reviewed application under
~/.local/state/card-commerce/pilot-03/marketplace-reviewed.sha256,
digest 231f105597bef73223855fdf007f528e5da94d0be0822fc0a546add4160ee69c.
The lead inspected the graph and the implementation paths around
Db.asMember, once, createProduct, addSku, move, catalogData, priceBook,
checkout, orderQuery, reverse, handover and the event journals. Preserve
their identity, serialization, snapshot and ledger boundaries.

## Selected obligations

- REPORTS covers exact location reports and a consistent retailer export.
- LEGACY covers synthetic Cart.com, Shopify and Lightspeed reconciliation,
  preservation of source references and opening stock.
- PARALLEL covers dated comparisons, recovery rehearsal and a runbook.
  A local dry run gives no real-world authorization.
- ONBOARDING covers isolated retailer setup and test subscriptions.

These operations support a US, USD pilot. Local processing includes
sealed merchandise and accessories, their variants and bundle sales.
Single cards (018) and specialist channels (019) remain later decisions.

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

- R01, architect. Prerequisites are marketplace acceptance and local adoption intake.
  Check report calculations, import identity, rehearsal evidence and
  subscription isolation against the existing ledger and roadmap. Recommend a bounded architecture and failure tests. The lead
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
{"schema_id":"review-binding-v1","canonical_project_id":"card-commerce","work_item_id":"pilot-adoption","review_epoch":"initial","canonical_delivery_ref":"/home/frosty/src/card-commerce/specs/014-reporting/delivery.md","state_root":"/home/frosty/.local/state/card-commerce/pilot-04/state","budget_group_id":"pilot-adoption-v1","allowed_units":[{"checkpoint":"intake","review_purpose":"artifact_quality","selection_group_id":"commerce-adoption","inventory_digest":"7d0f1594f7608fbe4f1f60addb7a0b59491b107b294c446d05e398c534f048e7"},{"checkpoint":"converge","review_purpose":"artifact_quality","selection_group_id":"commerce-adoption","inventory_digest":"7d0f1594f7608fbe4f1f60addb7a0b59491b107b294c446d05e398c534f048e7"},{"checkpoint":"final-review","review_purpose":"observed_outcome","selection_group_id":"commerce-adoption","inventory_digest":"7d0f1594f7608fbe4f1f60addb7a0b59491b107b294c446d05e398c534f048e7"},{"checkpoint":"closeout","review_purpose":"observed_outcome","selection_group_id":"commerce-adoption","inventory_digest":"7d0f1594f7608fbe4f1f60addb7a0b59491b107b294c446d05e398c534f048e7"},{"checkpoint":"specify","review_purpose":"artifact_quality","selection_group_id":"commerce-014","inventory_digest":"aaf7657adab0ef0c11951bcd1ebead14249e69a93b5ebeaff2b30105d809451a"},{"checkpoint":"clarify","review_purpose":"artifact_quality","selection_group_id":"commerce-014","inventory_digest":"aaf7657adab0ef0c11951bcd1ebead14249e69a93b5ebeaff2b30105d809451a"},{"checkpoint":"plan","review_purpose":"artifact_quality","selection_group_id":"commerce-014","inventory_digest":"aaf7657adab0ef0c11951bcd1ebead14249e69a93b5ebeaff2b30105d809451a"},{"checkpoint":"checklist","review_purpose":"artifact_quality","selection_group_id":"commerce-014","inventory_digest":"aaf7657adab0ef0c11951bcd1ebead14249e69a93b5ebeaff2b30105d809451a"},{"checkpoint":"tasks","review_purpose":"artifact_quality","selection_group_id":"commerce-014","inventory_digest":"aaf7657adab0ef0c11951bcd1ebead14249e69a93b5ebeaff2b30105d809451a"},{"checkpoint":"analyze","review_purpose":"artifact_quality","selection_group_id":"commerce-014","inventory_digest":"aaf7657adab0ef0c11951bcd1ebead14249e69a93b5ebeaff2b30105d809451a"},{"checkpoint":"implement","review_purpose":"artifact_quality","selection_group_id":"commerce-014","inventory_digest":"aaf7657adab0ef0c11951bcd1ebead14249e69a93b5ebeaff2b30105d809451a"},{"checkpoint":"specify","review_purpose":"artifact_quality","selection_group_id":"commerce-015","inventory_digest":"3f407b5c8c8e0c61df6a395ac4f20d2ba58e87e4123f593ebb41d4db22ebb614"},{"checkpoint":"clarify","review_purpose":"artifact_quality","selection_group_id":"commerce-015","inventory_digest":"3f407b5c8c8e0c61df6a395ac4f20d2ba58e87e4123f593ebb41d4db22ebb614"},{"checkpoint":"plan","review_purpose":"artifact_quality","selection_group_id":"commerce-015","inventory_digest":"3f407b5c8c8e0c61df6a395ac4f20d2ba58e87e4123f593ebb41d4db22ebb614"},{"checkpoint":"checklist","review_purpose":"artifact_quality","selection_group_id":"commerce-015","inventory_digest":"3f407b5c8c8e0c61df6a395ac4f20d2ba58e87e4123f593ebb41d4db22ebb614"},{"checkpoint":"tasks","review_purpose":"artifact_quality","selection_group_id":"commerce-015","inventory_digest":"3f407b5c8c8e0c61df6a395ac4f20d2ba58e87e4123f593ebb41d4db22ebb614"},{"checkpoint":"analyze","review_purpose":"artifact_quality","selection_group_id":"commerce-015","inventory_digest":"3f407b5c8c8e0c61df6a395ac4f20d2ba58e87e4123f593ebb41d4db22ebb614"},{"checkpoint":"implement","review_purpose":"artifact_quality","selection_group_id":"commerce-015","inventory_digest":"3f407b5c8c8e0c61df6a395ac4f20d2ba58e87e4123f593ebb41d4db22ebb614"},{"checkpoint":"specify","review_purpose":"artifact_quality","selection_group_id":"commerce-016","inventory_digest":"5514725fe9ddf139a9403cafee96e44b4f8385002adf8b1d693375ac958ca7c2"},{"checkpoint":"clarify","review_purpose":"artifact_quality","selection_group_id":"commerce-016","inventory_digest":"5514725fe9ddf139a9403cafee96e44b4f8385002adf8b1d693375ac958ca7c2"},{"checkpoint":"plan","review_purpose":"artifact_quality","selection_group_id":"commerce-016","inventory_digest":"5514725fe9ddf139a9403cafee96e44b4f8385002adf8b1d693375ac958ca7c2"},{"checkpoint":"checklist","review_purpose":"artifact_quality","selection_group_id":"commerce-016","inventory_digest":"5514725fe9ddf139a9403cafee96e44b4f8385002adf8b1d693375ac958ca7c2"},{"checkpoint":"tasks","review_purpose":"artifact_quality","selection_group_id":"commerce-016","inventory_digest":"5514725fe9ddf139a9403cafee96e44b4f8385002adf8b1d693375ac958ca7c2"},{"checkpoint":"analyze","review_purpose":"artifact_quality","selection_group_id":"commerce-016","inventory_digest":"5514725fe9ddf139a9403cafee96e44b4f8385002adf8b1d693375ac958ca7c2"},{"checkpoint":"implement","review_purpose":"artifact_quality","selection_group_id":"commerce-016","inventory_digest":"5514725fe9ddf139a9403cafee96e44b4f8385002adf8b1d693375ac958ca7c2"},{"checkpoint":"specify","review_purpose":"artifact_quality","selection_group_id":"commerce-017","inventory_digest":"a5b3511e5ecab9170924dfab232dd086cb9c0294166af57832ecd5c05e0e08b3"},{"checkpoint":"clarify","review_purpose":"artifact_quality","selection_group_id":"commerce-017","inventory_digest":"a5b3511e5ecab9170924dfab232dd086cb9c0294166af57832ecd5c05e0e08b3"},{"checkpoint":"plan","review_purpose":"artifact_quality","selection_group_id":"commerce-017","inventory_digest":"a5b3511e5ecab9170924dfab232dd086cb9c0294166af57832ecd5c05e0e08b3"},{"checkpoint":"checklist","review_purpose":"artifact_quality","selection_group_id":"commerce-017","inventory_digest":"a5b3511e5ecab9170924dfab232dd086cb9c0294166af57832ecd5c05e0e08b3"},{"checkpoint":"tasks","review_purpose":"artifact_quality","selection_group_id":"commerce-017","inventory_digest":"a5b3511e5ecab9170924dfab232dd086cb9c0294166af57832ecd5c05e0e08b3"},{"checkpoint":"analyze","review_purpose":"artifact_quality","selection_group_id":"commerce-017","inventory_digest":"a5b3511e5ecab9170924dfab232dd086cb9c0294166af57832ecd5c05e0e08b3"},{"checkpoint":"implement","review_purpose":"artifact_quality","selection_group_id":"commerce-017","inventory_digest":"a5b3511e5ecab9170924dfab232dd086cb9c0294166af57832ecd5c05e0e08b3"}],"prior_usage_status":"confirmed_new","prior_usage":{"units":[],"corrections":0,"deltas":0},"lead_decision_ref":"Accountable Codex lead, delivery.md, Lead intake decision 2026-12-24"}
```

## R01 and design decisions

Independent architect /root/architect reviewed the sources and specifications
read-only on 2026-12-25 UTC. The lead checked the guidance against Db.asMember,
order-data.ts, checkout.ts, orders.ts, the guest and shift controllers and
migrations 001–010. Adopt the following inside the existing scope.

- 014 uses posting times, immutable order costs and separate payment events.
  Use repeatable reads, plus a locked, audited, single-query bulk snapshot
  for full export. Test beyond the screens' 100-record limit and exclude proofs.
- 015 shares the code namespace and ledger, binds a review and enforces
  cross-location source uniqueness even under a new request key.
- 016 uses local calendar days, explicit zero observations, signed movements
  and an independent boundary for each of the four event streams.
- 017 omits service actors from staffing progress, isolates billing and
  checks concurrent renewals and register recovery after cancellation.

Use synthetic data and existing dependencies. Node 24.22.3 and pnpm 11.28.5
verified. Offline frozen installation passed. The 123-file baseline and
its tests are recorded under 010. No findings needing a scope change.

## Independent checklist and analysis

R02 /root/readiness verified all 20 inputs and explicitly authorized the
lead to mark 32 writing criteria satisfied on 2026-12-25 at 03:30 UTC.
The lead verified ~/.local/state/card-commerce/pilot-04/readiness.sha256
(b51abc7cfb84ddb50db2404a82ff611d35866d57c8933bab58b3ceb4fa9ea2ec)
before recording judgments. The hashes refer to the original unticked
checklists and tasks. Evidence for quality CHK001–003 uses spec.md lines
and the named documents under each feature.

| Feature | 001 | 002 | 003 |
|---|---|---|---|
| 014 | 15, 41–42, 65, HTTP 3 | 23, 43–44, 55, 59 | 31, 45, HTTP 3 |
| 015 | 15, 41–42, 59, HTTP 3 | 23, 42–43, 65, model 3 | 31, 44–45, 55, model 3 |
| 016 | 15, 41–42, 65, HTTP 3 | 23, 35, 42, 44–45, 55 | 31, 43–45, model 3 |
| 017 | 15, 41–42, model 3 | 23, 42–44, 65, research 3 | 31, 44–45, 55, HTTP 3 |

Task readiness in each feature uses tasks.md 15–16,22–23,29–30 for CHK001,
5,9,13–16,20–23,27–30,34 for CHK002, 38 and plan 11 for CHK003, 42 and
plan 23 for CHK004 and 38,42 with this delivery record 12–20,44–69 for
CHK005. The lead checked ten documents in each directory, links, prerequisites
and all 20 requirement IDs mapped to the 36 tasks in dependency order.
No material gap, contradiction or constitutional exception in the selected
local scope. Keep product keys and their identity consistent across sources.
Test shipment-only staleness. All external gates stand. Jev routing through
analyze was inspected and exported offline. No revision or external
evaluation approval exists. Proceed locally, lead-owned, with isolated tests.

## 014 local integration

After 014-boot, all four first cases failed on the missing report. The
next two reproduced missing costs and stock. Both export cases then failed
on the missing endpoint. See 014-red1 through 014-red3, 014-green1 through
014-green3 and 014-typed1 through 014-typed3. The green checks include two
fall-back hours and their end boundary, delayed tender, returned and canceled
amounts, restocked and lost goods, 91 physical SKUs above the safe aggregate
integer limit, an export with 104 movements, two locations, another retailer,
guest, channel and device markers, a racing sale and browser download.
The register test helpers moved intact to tests/device-fixture.ts for reuse.
No test removal. Manual checks at widths 1360, 390 and 320 used a disposable
seven-order demo. See docs/local-reports.md. Small wording follow-up for
singular counts to apply with the shared count labels in the next UI.
The 133-file inventory reports-complete.sha256 was checked.

T001–009 completed locally. Type checks, 74 database and service tests,
the Next build, 60 desktop and mobile Chromium checks and formatting
passed in 014-full.log, SHA-256
c5f1714c51836a8e0aae8d331d3a69356ec2ad1ea396623ec03235ca30b45ab4.
Private logs are in ~/.local/state/card-commerce/pilot-04/.
Independent assessment is reserved for the integrated milestone.

## 015 local integration

After 015-boot, tests/imports.test.ts first failed at preview, review
and apply in 015-red1 through 015-red3. Preview and review then passed.
The initial apply run (015-green3) caught an incomplete SKU for the ledger,
so apply now supplies the complete new SKU and retains the existing movement
checks. A subsequent check (015-green3b) inspected Annex by default after it
sorted before Main. The corrected test checks both locations explicitly.
015-green3c and 015-typed3 passed. Eight scenarios include post-review
collisions, independent stores, competing approvals, a deliberately refused
last insert, a zero count and recovery. No irreversible changes to sample
records or live data. The desktop and phone workflow downloads a fictional
template, checks decision editing, applies once and refuses a second import.
Manual checks on a separate disposable demo at 1370 and 390 px also confirmed
the original source IDs in history. See docs/local-imports.md. The import
labels and the report now handle singular counts. Checked the 139 source
files in imports-complete.sha256.

T001–009 completed locally. Type checks, 82 database and service tests,
the Next build, 62 desktop and mobile Chromium checks and formatting
passed in 015-full.log, SHA-256
f8bf4c26eda3c3ba4b713628b26262cfe2f7257f29cb9f9236a4c26abb480f9b.
Private logs are in ~/.local/state/card-commerce/pilot-04/.
Independent assessment is reserved for the integrated milestone.

## 016 local integration

016-boot and 016-red1 through 3 preceded the implementation of each story.
016-green1, 016-green2b, 016-green3b, 016-typed3 and 016-cash-delta
cover the focused cases. Two initial green runs exposed incorrect test
assumptions. Subsequent days still require the zero balance SKU. The carrier
fixture must use the supported name Test carrier. Corrected both tests.
A fresh browser on the disposable build showed a match, discrepancy and
missing observation side by side, 0 of 30 days matched, two replayed operations
and a stale rehearsal after another sale. Inspected at 1370 and 390 px.
Screens are linked from docs/parallel-pilot.md. No provider changes occurred.

T001–009 completed locally. Type checks, 90 database and service tests,
the Next build, 66 desktop and mobile Chromium checks and formatting
passed in 016-full.log, SHA-256
97ccc726f140029d17c57ec7d487c7da6cb6cb7f17803cbbc73691b24b8e440b.
Private logs are in ~/.local/state/card-commerce/pilot-04/.
Independent assessment is reserved for the integrated milestone.

## 017 local integration

017-boot used a fresh isolated schema. The new setup, activation and
cancellation cases failed before implementation in 017-red1, 017-red2
and 017-red3b. The initial 017-red3 fixture repeated the owner's email.
A different synthetic staff member allowed both cancellation cases to reach
the missing action. A cash refund made the expected drawer balance zero.
017-green1 through 3 passed, as did all 26 cases in 017-typed3.
The owner screens were inspected in a fresh disposable agent-browser session
at 1440×940, 390×844, 360×732, 320×568 and 740×360. Tested a decline,
recovery on the original invoice and terminal cancellation after reload.
Screens are linked from docs/local-setup.md.

The 017-full log reported 100 service and 72 browser passes, but the command
wrapper returned 143. It is superseded by the run below. Before convergence,
the lead exercised the full owner screens against the previous store's
statistics with two 10,000-variant retailers. High severity, fix-before-merge
for 014 FR-005 and 016 FR-001. Both Pilot and the export timed out with SQL
state 57014. See adoption-volume and 017-volume-red logs.

The lead extracted the transaction-local full catalog planner guard in
apps/api/src/catalog.ts. Point lookups keep their ordinary plans.
Only physical, snapshot and catalogData use this helper. Traced with
home-frosty-src-card-commerce after refreshing 2,709 nodes and 5,515 edges
and verifying the callers against source. Restore both local settings after
success. A failed SQL command rolls the transaction back. Avoid the high
cross join cost triggering compilation on the full export. Retained the
8-second statement timeout and RLS. The expanded catalog-load test checks
the two stores, pilot, report, onboarding and export including every SKU
identity. In 017-volume-green the four requests took 2,226 ms. In
017-volume-jit the updated guard reduced this to 218 ms. In the separate
sequential adoption-volume3 log pilot took 42 ms and export took 193 ms.
The additional adoption-month run exercised 300,000 SKU observations and
exported all 300,000 identities. These are local measurements. No production
capacity or live parallel activity is implied.

T001–009 completed locally. Type checks, 100 database and service tests,
the Next build, 72 desktop and mobile Chromium checks and formatting
passed in 017-final.log, SHA-256
ae54497549e3ba94b51efc1b3bb300ba94e6980f317602c6f5aa2cc3b4daf5af.
Private logs are in ~/.local/state/card-commerce/pilot-04/.
Independent assessment is reserved for the integrated milestone.

## Integrated candidate | 2026-12-25 04:16 UTC

Thirty-six tasks and 32 checklist items complete locally, no separate branches
or merged worktrees. The lead confirmed all 154 source and configuration
files in ~/.local/state/card-commerce/pilot-04/adoption-candidate.sha256
(digest 2890eb4400812a537efeeb57255b284c17b67bc1feced7af234c11cf9f5a86a4)
against this checkout. This supersedes adoption-expanded.sha256. Reviewed
the new implementation against the marketplace baseline, with specific
checks of the shared catalog guard, membership gates, export projection,
posting definitions, stock references, replay boundaries and test plan
actions. The full 017-final.log (digest above) includes desktop and phone.
The mixed three-order exercise day-scenario.log reconciled 3,845 cents, a
replayed purchase and nine post-checkpoint operations. See the [walkthrough](../../docs/trading-day.md).

Convergence only. The ordinary R03 review is next. Jev is offline with
pending Git revision and authorized evaluator input. No rating is claimed.

## R03 findings and single correction | 2026-12-25 04:23 UTC

The independent reviewer checked the named 154-file manifest and verification
digest. The lead reproduced all six findings against that build. Each has the
single disposition **fix-before-merge**, required before local acceptance.
The first five are explicit requirements violations. The last is a required
verification failure. One grouped remediation and one delta only.

| Severity | Requirement | Candidate evidence and correction |
|---|---|---|
| Medium | 014 FR-005 | export.ts 35–37 omits starting cash. adoption-drawer-red and r03-cases-red expected 5000 but found no value. Include only the scalar in open and closed reports. |
| Medium | 014 FR-002, 016 FR-001/002 | report-data.ts 57–67, comparisons.ts 87–98, rollback.ts 34. Migration 006 retains old receipts without order or payment journals. r03-older-receipt-red matched a false zero day. Show amounts separately, flag the day, preserve receipts and prevent a false match. |
| Medium | 015 FR-003/004 | imports.tsx 194–224 and 305–325 let users change files and choices with review and application replies pending. r03-ui-red observed enabled controls on desktop and phone. Disable stage changes through completion. |
| Medium | 014 and 016 FR-001 | reporting.tsx 210 and pilot.tsx 22 displayed the workspace time zone over totals from a different time zone. r03-ui-red reproduced both directions. Use the response's own zone. |
| Low | 015 HTTP input contract | imports.ts 14–30 trimmed controls before validation and allowed malformed Unicode. adoption-input-red and r03-cases-red accepted an invalid code. Check raw strings including the review reason. |
| Medium | All four local T002/T009 and the 001 T001 launcher | scripts/db.mjs 140–164 allowed the temporary server's socket to disappear before connecting. adoption-activity, readiness-red and r03-cases-red confirmed the failure. Wait for a successful private connection with fresh clients, bounded retry only before migrations, immediate failure for other errors. |

The affected paths include regression coverage and private implementation
helpers. No change to financial policy, provider authority or database schema.
The repeat synthetic activity case in adoption-activity2 exercised 720 sales,
30 retries and 90 returns after an independent successful boot.

## Evidence for the R03 delta | 2026-12-25

The lead checked the following corrections and evidence under
~/.local/state/card-commerce/pilot-04/. Each item is within the one
grouped remediation above. No change to applied migrations.

- 014 FR-005. The owner export uses only the scalar opening_cents.
  tests/reporting.test.ts checks exact keys for open and closed shifts.
  A $50 float, $54.99 expected and $55 counted remain distinct.
- 014 FR-002 and 016 FR-001/002. The graph refresh found 2,721 nodes and
  5,537 edges. olderReceipts → financialReport reaches Reporting.read and
  comparisons through finance. A separate position marker in rollback.ts
  also keeps the gap visible beyond the 30-day window. The pilot and
  report checks cover a one-unit debit, zero payment, unknown margin,
  location, date and retailer boundaries. An independent migration exercise
  in upgrade-proof-fixed.log inserted a $4.49 receipt before 006. After 017
  there were no invented journals and the Lightspeed day stayed unresolved.
  The earlier upgrade-proof failed on a dollar quote in the private
  exercise before insertion. Corrected only the exercise.
- 015 FR-003/004. Change file and Edit choices are now within the disabled
  fieldset for both pending operations. 014/016 FR-001. Both panels show
  the returned zone until the newer response arrives. The prior 18
  desktop and phone scenarios passed in r03-ui-green. The two additional
  visible receipt warning checks and nine API pilot cases passed in
  r03-history-green using tests/prior-receipt.ts.
- 015 HTTP input. Validate control characters and unpaired surrogates on
  untrimmed input including the reason. Preserve valid Unicode. All 27
  combined pilot, import and reporting cases passed in r03-service-green.
- Startup. Three launcher cases passed in r03-boot-green. The private
  readiness-green case observed four attempts before a single transaction.
  Five fresh databases in real-socket.log each saw a genuine ENOENT on
  the first attempted path, connected on the second client, installed
  all 18 files once and stopped. Neither a terminal refusal nor a migration
  failure enters the retry loop.

Reproduced the mixed-store walkthrough after these changes. day-postfix
reconciled 112 packs with nine held, 103 available, $38.45 of receipts
and nine replay operations. The clean-typecheck exercise installed with
the offline frozen lockfile from a copy of only the source manifest and
formatting and ignore files, without generated code or a saved database.

The final verification on 2026-12-25 at 04:31 UTC passed type checking,
106 service and database tests with zero skips, the production build, all
78 Chromium checks and formatting. The 30 scans at 10,000 offers measured
12.2 ms p95 desktop and 12.3 ms p95 phone viewport. The separate
postfix-activity exercise reconciled 720 purchases, 90 returns and 30
retries with all 90 observations and a disabled switch. postfix-month
confirmed 300,000 individual SKU identities and all observation rows.

- adoption-reviewed.sha256 covers 156 project files. SHA-256
  389a8207f694ed0399c44cff5f3c0d5d8b830e9c7695af5a5446ad5400be9192.
  The lead verified each file and exactly 18 changes or additions against
  adoption-candidate.sha256.
- adoption-reviewed.log SHA-256
  9357bc7986bfdcdaa7d35c2cb4605f49c9aa427f519796ffe0c87754825590c9.
  The FINISHED marker and process exit status confirm successful completion.

The read-only R03 delta depends on this run and the initial R03. Reuse
the same reviewer, limits, permissions and scoped evidence above. Examine
only the six fixes and their immediate effects. No change in authority.

## Independent delta and lead decision | 2026-12-25 04:36 UTC

R03 /root/quality independently verified the 156 entries, both digests,
18 changes and the test evidence and recommended local acceptance.
The six fix-before-merge dispositions are closed. The reviewer confirmed
the export at export.ts 35, legacy handling in report-data.ts 74–85
and 195–205, comparisons.ts 168–176 and 221–239, rollback.ts 37 and
150–153, import stage guards in imports.tsx 188–229 and 308–325,
reporting.tsx 215, pilot.tsx 22, imports.ts 14–39 and db.mjs 140–173.
This was a read-only delta. No new claims or further independent rounds.

The lead verified the application manifest and log again. The clean
copy passed production build and startup. A disposable preview under the
copied installation rendered at 1440, 740, 390 and 320 pixels. The selected
five-box sample yielded one committed 40-unit import. Stock value confirmed
five boxes available. The 30-day display retained all 30 rows on mobile.
No running demo from that exercise was left behind.

The lead accepts the integrated local 014–017 outcome including all 36
tasks. Before updating the saved synthetic store, the lead confirmed it was
stopped, saved a private cold copy under pilot-04, checked its digest and
verified every file on restore to the clean directory. restore-migration.log
confirms 34 unchanged tables and nine empty new ones after the rehearsal.
No production acceptance, identity provider, paid evaluation or rollout
is implied.

## Follow-through and local closeout | 2026-12-25 04:40 UTC

The saved store passed the same test as the restored copy. See
migration-010-017.log. The original 34 tables retained their contents,
the nine new tables were empty and all 18 digests agreed. The owner
opened Reports, Imports, Pilot and Setup in a fresh Chromium session.
The phone view of /shop/northstar fit at 390 × 844. After another start
with pnpm start, the health route said ready in synthetic mode and the
storefront API returned nine visible products. The server bound only
127.0.0.1:3410 and was stopped. The private pre-upgrade copy is under
pilot-04/pre-upgrade-R6d4Kx00. Do not restore it over a newer store.

The [concurrent exercise](../../docs/verification.md#simultaneous-sales-across-all-five-channels)
ran twice with 300 local requests per run, 30 complete export checks,
150 completed purchases, $1,288.20 captured and zero stock differences.
See rush-1.log and rush-large.log. Private additional verification inputs
and their checksums are under pilot-04/checks. The 17 project features have
155 completed task entries including two carryovers, 51 quality items and
85 readiness items.

Dispositions for later hosting, both tracked under the
[deployment prerequisites](../../docs/roadmap.md#first-deployment-prerequisites).

- High, linked-follow-up, platform lead. Restricted function ownership
  prevented initial store and shop discovery on an isolated database.
  host-schema-proof, host-role-proof and host-lookup-proof demonstrate the
  problem and a possible least-privilege design with forced row security.
  The transaction was rolled back. The design needs independent review
  and a hosted test. No alteration of authentication, schema or roles in
  the local product. See [technical notes](../../docs/architecture.md).
- Medium, linked-follow-up, technical and store leads. At 10,017 products
  simultaneous activity including a full export gave 483 ms p95 counter
  request time. The 007 FR-005 scan-to-basket goal was met. Whole checkout
  needs separate store workload and provider timing qualification.

The lead verified the integrated files against adoption-reviewed.sha256.
There is no remote, commit, PR, hosted CI or merge. External advisory input
remains pending a Git revision, enabled policy and owner-approved exact
payload. No paid or external evaluation. No provider provisioning, release,
deployment, real parallel operation or switch was requested or performed.
