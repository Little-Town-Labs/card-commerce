# Vercel preparation

## Lead intake decision | 2026-12-25

The owner requested preparation for Vercel. The lead targets a private
Preview of the existing app with fictional transactions. This sensitive
brownfield feature changes the local source and verifies a separate
deployment path. No authorized remote action, sign-in, real credentials,
cloud setup, data transfer, vendor interaction, release, exposure, automation,
Git operations or cutover. Preserve the working loopback demo and the
[adoption outcome](../014-reporting/delivery.md). Keep Cart.com, Shopify
and Lightspeed authoritative. Hosted production remains out of scope.

020 follows the reserved 018 and 019 product roadmap items without
implementing them. The dedicated checkout /home/frosty/src/card-commerce
on Powerstation remains on 001-retail-foundation, no HEAD commit,
no remote. No unrelated edits. Baseline under
~/.local/state/card-commerce/pilot-05/baseline.sha256 covers 421 files,
digest 41e7e94390df863df92a1ede0c1adb9789bdd899e7a0311a072a93107e136341.
The 156 application files still match pilot-04/adoption-reviewed.sha256.
Use private task state, network-disabled Docker PostgreSQL fixtures,
unshared sockets and ephemeral loopback ports. Leave .local/db alone.

This is a new deployment preparation request after 001–017 local closeout.
No prior binding, claims or spend for this new work. Its bounded obligations
are VERCEL_RUNTIME, PRIVATE_ACCESS, PREVIEW_DATABASE and READINESS. No earlier
allowance is reused. Plan and verify locally. No remote or live evaluator
authority. The offline harness is at 5159467 with pre-existing modifications
outside the project. Nine stage hooks and seven lifecycle checkpoints
verified. Deployment applies as a readiness plan only.

## Assignments

The accountable Codex lead owns all code, integration, dispositions,
artifact edits and acceptance. This execution surface has inherited
GPT-6 Codex sessions available. The lead selects those existing sessions
in place of separately pinned Astra and Sol sessions. Reasoning effort is
inherited. Reviewers have read-only access to relevant source, migrations,
tests, local graph home-frosty-src-card-commerce, linked records, policies
and named evidence only. No private database, secrets, external services,
testing, editing, delegation, publication or Git mutation. Maximum ten
minutes and 10k output tokens per assignment with elapsed time and a
concise report when counters are unavailable. One integrated correction
and one read-only delta allowed for the milestone.

- R01 architect depends on accepted 014–017 and this intake. Evaluate
  the private-preview design and requirements, deployment boundaries,
  existing entry points and pitfalls. Lead checks recommendations against
  source and local tests.
- R02 independent readiness review depends on R01 and drafted Spec Kit
  files. Verify the input manifest, requirements, plans and tasks, review
  both checklists and report individual judgments with line references.
  The lead records the authorized judgments and checks prerequisites.
- R03 independent quality review depends on integration, passing local
  verification and frozen source evidence. Apply code-review-and-quality,
  verify checksums and assess the changed paths, test results, deployment
  plan and rollback against the baseline. Return severity, evidence and
  proposed dispositions. Lead checks results against the reviewed files
  and reruns affected checks following any correction.

```review-binding-v1
{"schema_id":"review-binding-v1","canonical_project_id":"card-commerce","work_item_id":"pilot-vercel-prep","review_epoch":"initial","canonical_delivery_ref":"/home/frosty/src/card-commerce/specs/020-vercel-preview/delivery.md","state_root":"/home/frosty/.local/state/card-commerce/pilot-05/state","budget_group_id":"pilot-vercel-prep-v1","allowed_units":[{"checkpoint":"intake","review_purpose":"artifact_quality","selection_group_id":"commerce-020","inventory_digest":"4a7a8ba12bbbc252a8fff1958d08f8e5bc8a61c2075dbcaffb1c8c80b08b5d02"},{"checkpoint":"deployment","review_purpose":"readiness_plan","selection_group_id":"commerce-020","inventory_digest":"4a7a8ba12bbbc252a8fff1958d08f8e5bc8a61c2075dbcaffb1c8c80b08b5d02"},{"checkpoint":"final-review","review_purpose":"observed_outcome","selection_group_id":"commerce-020","inventory_digest":"4a7a8ba12bbbc252a8fff1958d08f8e5bc8a61c2075dbcaffb1c8c80b08b5d02"},{"checkpoint":"closeout","review_purpose":"observed_outcome","selection_group_id":"commerce-020","inventory_digest":"4a7a8ba12bbbc252a8fff1958d08f8e5bc8a61c2075dbcaffb1c8c80b08b5d02"},{"checkpoint":"specify","review_purpose":"artifact_quality","selection_group_id":"commerce-020","inventory_digest":"4a7a8ba12bbbc252a8fff1958d08f8e5bc8a61c2075dbcaffb1c8c80b08b5d02"},{"checkpoint":"clarify","review_purpose":"artifact_quality","selection_group_id":"commerce-020","inventory_digest":"4a7a8ba12bbbc252a8fff1958d08f8e5bc8a61c2075dbcaffb1c8c80b08b5d02"},{"checkpoint":"plan","review_purpose":"artifact_quality","selection_group_id":"commerce-020","inventory_digest":"4a7a8ba12bbbc252a8fff1958d08f8e5bc8a61c2075dbcaffb1c8c80b08b5d02"},{"checkpoint":"checklist","review_purpose":"artifact_quality","selection_group_id":"commerce-020","inventory_digest":"4a7a8ba12bbbc252a8fff1958d08f8e5bc8a61c2075dbcaffb1c8c80b08b5d02"},{"checkpoint":"tasks","review_purpose":"artifact_quality","selection_group_id":"commerce-020","inventory_digest":"4a7a8ba12bbbc252a8fff1958d08f8e5bc8a61c2075dbcaffb1c8c80b08b5d02"},{"checkpoint":"analyze","review_purpose":"artifact_quality","selection_group_id":"commerce-020","inventory_digest":"4a7a8ba12bbbc252a8fff1958d08f8e5bc8a61c2075dbcaffb1c8c80b08b5d02"},{"checkpoint":"implement","review_purpose":"artifact_quality","selection_group_id":"commerce-020","inventory_digest":"4a7a8ba12bbbc252a8fff1958d08f8e5bc8a61c2075dbcaffb1c8c80b08b5d02"},{"checkpoint":"converge","review_purpose":"artifact_quality","selection_group_id":"commerce-020","inventory_digest":"4a7a8ba12bbbc252a8fff1958d08f8e5bc8a61c2075dbcaffb1c8c80b08b5d02"}],"prior_usage_status":"confirmed_new","prior_usage":{"units":[],"corrections":0,"deltas":0},"lead_decision_ref":"Accountable Codex lead, delivery.md, Lead intake decision 2026-12-25"}
```

## Readiness

R01 reviewed the scoped design and baseline without edits. Accepted the
recommendations in [research](research.md), [plan](plan.md) and the
[HTTP contract](contracts/http.md). Pre-tenant forced-policy lookup, owner
return restrictions, framework-added query keys, streamed export and
redirected shell risks require executable coverage. R02 completed at
08:36:37 UTC after 24 seconds, verified the nine files in 020-ready.sha256
(digest 8fa36605fe2ba6ea244a7f419d9e5f941ca2eeb537acc38ccc902afb0c6e88f2)
before and after review, and authorized all eight written checklist entries.
The lead rechecked all nine inputs, recorded those judgments and accepted
the [analysis](analysis.md). No runtime or hosted acceptance implied.

## Integration and convergence | 2026-12-25 09:05 UTC

The lead owns the unified changes. No merge or publication. The review
candidate in pilot-05/vercel-candidate.sha256 covers 187 executable,
configuration, SQL and test files. Digest
7ada3304690874bce745f0465b7b595e351c558da9affa1d78b92a6530c7e234.
Rechecked it after running the suites. No old migration changed.
See [operator instructions](../../docs/vercel-preview.md).

- FR-001 and FR-005. Transpiled workspace contracts and service before
  Next. The first install rehearsal selected system Node 22 and was
  rejected. Repeated on 24.22.3. The first framework build tried to
  resolve optional Nest transports. Keep the compiled service external
  to webpack. Addressed nullable shop route parameters when adding Pages
  support. Both traces now include the compiled API and its dependencies.
  Moved disposable builds to the owner's cache after the temporary volume
  rejected a cache write. The local dev server retained its profile picker.
- FR-002 and FR-003. Keep the demo endpoint and sessions separate from
  the new preview entry path. Test-only boot, role restrictions, membership
  checks, expiry, concurrent redemption, origin, host, deployment, SSL
  verification and installer checks pass. Exact documented setup ran on a
  private PostgreSQL 17 cluster as a fresh non-superuser administrator.
  One-time operator access uses a permission-restricted file and only the
  digest enters issuance SQL. No real credentials used.
- FR-004. The initial builder marked only App Router functions for
  streaming. The exported file therefore uses a dedicated Route Handler
  at the existing address and the same domain logic. Actual generated
  launcher files served the synthetic order, retry and export in local
  processes. The protected-shop rehearsal caught omitted authentication
  cookies on guest fetches. Preview guest actions now use same-origin
  requests and remain independent of staff identity. Verified the worker
  with a trusted throwaway test certificate and rejection of redirect HTML.
  After shipping, two pickups and two offline sales, the final workspace
  held four units from ten and five receipts.

Local graph home-frosty-src-card-commerce, fast local indexing before
and after changes. From 2,724 nodes and 5,540 edges to 2,916 nodes and
5,941 edges. Followed createApi, Db.asMember, Storefront.shop, registration
and profile picker against the source. The final ownerExport inbound trace
finds Reporting.download and streamExport. The previewConfig inbound trace
finds serve and streamExport. Checked scripts, workers, database policies,
dynamic CJS entry and runtime traces directly where excluded or dynamic.

Evidence in ~/.local/state/card-commerce/pilot-05, all local.

| Log | Result | SHA-256 |
|---|---|---|
| vercel-local.log | pnpm verify, 106 service and 78 Chromium cases, formatting passed | 8337af4c06ac11967bdf27170ac1cd013b50ad5a01a9494cde89c12a92ed2324 |
| preview-suite.log | pnpm preview:verify, eight cases, 6,102,706 byte file | 56ccb2596f219207ef1e592ec6f566f952abff615c78b3e75bd6b23ec2e83d27 |
| package-candidate.log | @vercel/next 43.0.1 and build-utils 15.17.0 local builder, three isolated Node 24 functions, 6,102,728 byte file | 4f8c3a80b1b7e65b359955da607c9db013b64566afd38512bbf9e4ebab59d5b9 |
| role-trial.log | Exact documented role SQL, install, digest issuance and denied unscoped read | da34e2fa1fb195e7d2ee940bbfe93c2040205a06eb46a8f1681c15eabe1e316c |
| local-dev.log | Loopback development server and profile picker in Chromium | cb739a38cc48e702587d159b8d2706a2295a51d811695bef20ef156a1f8053a8 |

Visual checks used a fresh, closed agent-browser session. Reviewed desktop
and phone sign-in and storefront images. Retained signed-out and fictional
screenshots privately. All 379 local documentation links resolved at
integration. Scoped stages and rehearsal outputs excluded live credentials,
local state, setup SQL and fixtures. No actual Vercel routing, access gate,
remote Neon connection, migration, managed identity or recovery is claimed.
Independent final review follows.

## Independent review and correction | 2026-12-25 09:15 UTC

R03 spent about five minutes on the read-only code-review-and-quality
assessment. The reviewer and lead verified pilot-05/r03.sha256
(da161a102f3290da8afb2aa09787b5bc3a37583d90874faf543728f75cab9673)
and the diff (2410a223ce82153780973dcafdf680f60d29b0bf0ce4287ff13668f178477d6c).
The candidate included 461 source and documentation files, 40 additions,
30 modifications and five evidence logs. The original 461 files are
preserved in pilot-05/r03-files. Both high-severity findings were
reproduced against disposable fixtures before correction in gate-red.log.
The original passing tests did not cover these cases.

| Finding | Requirement and blocker | Lead disposition | Integrated correction |
|---|---|---|---|
| R03-1 | FR-003, unsafe migration. The former before.sql:6–13 allowed unrelated schemas before revoking database privileges. | fix-before-merge | Check all namespaces, dependencies on public and large objects before changing privileges. Refuse separate schemas with or without rows, a public domain or table and a large object. Compare permissions, existing records and type behavior after refusal. |
| R03-2 | FR-002 and FR-004, access violation. A platform redirect on status or submission could be treated as disconnection and permit further sales. | fix-before-merge | Use the same non-following request in both paths. Treat redirects and unexpected successful content as a denial. Verify durable sales lock, unsent receipts, offline reload, restoration and single posting in both viewports. Preserve genuine offline sales. |

The lead applied one combined correction. Updated the
[operator instructions](../../docs/vercel-preview.md) with installation
refusal and register recovery checks. Verified on the refreshed graph
(2,920 nodes, 5,953 edges) that both sync and devicePost call
registerRequest. Inspected sendTickets, finishOpening and salesLock in
source to account for dynamic and generic calls.

The 187-file corrected candidate vercel-final.sha256 has digest
53fc99d4ce21d14a65d85d1c908d18e288ab8e2cce8652367ccbfc65bd88d8b7.
Supplemental local evidence in pilot-05 follows.

- final-preview.log covers nine preview cases, including redirects and
  the 6,102,729-byte UTF-8 export. Both Chromium viewports passed.
- final-package.log used a fresh tools directory with only the two pinned
  builder packages. Three isolated Node 24 launches passed. The export
  function delivered 6,102,735 bytes with all rows and counts verified.
- roles-final.log covers the documented non-superuser setup. The operator
  commands generated the 13-file schema, refused credential overwrite and
  kept raw access out of SQL. vercel-final-cli.log also verified all 109
  staged files and 11 exclusions using a local ignore-pattern check.
- final-restore.log and restore.mjs record a separate operator exercise.
  A private PostgreSQL test administrator used pg_dump and pg_restore
  between disposable clusters with pre-created roles. The 38 exported
  datasets matched up to backup. Three subsequent audit events recorded
  the new entry, login and export. The original deployment session failed
  on a new test hostname. The reopened store had one sale and eight
  available packs. No backup file was retained. This does not prove hosted
  permissions, retention or recovery.
- final-local.log covers the successful type check, 106 service and
  PostgreSQL tests, production framework compilation, 39 desktop and
  39 phone browser checks and formatting. All 193 checks across the
  local and preview test suites passed. The separate packaged-function
  exercise, operator setup and recovery are outside that count. Rechecked
  the 187 file hashes and all 18 SQL digests afterwards. No fixture
  containers left running.

R03 delta assignment uses the existing independent reviewer and the same
read-only restrictions, time limit and token budget. Review only the
changes from the frozen R03 files and their evidence. Verify both
findings and report any remaining blocker. No additional correction or
review round is assigned.

## Final independent judgment and lead acceptance | 2026-12-25 09:19 UTC

The same read-only reviewer took approximately one minute, reconstructed
the eight-file delta and checked the complete original and corrected
manifests, including seven logs and the private restore exercise. The lead
rechecked both sets of hashes. pilot-05/delta.sha256 digest
0104b1f3d2949f62c69eccd56c3e508bcb5092be8e3d6c342b94f449077922f3.
Delta diff digest
1e027d908a312467e7146806306b176af438b4e0607c05d13d948af00befc0cd.
The reviewer confirmed R03-1 and R03-2 closed with no further actionable
issue. Both the successful results and the preceding failures are retained.
Only tasks.md and this delivery record changed after that review. Their
reviewed versions are retained under pilot-05/delta-files.

The lead accepts FR-001 through FR-005 for **local private preview
preparation**. Hosted acceptance remains open in the
[operator guide](../../docs/vercel-preview.md#hosted-acceptance). The
owner must select and authorize the hosted team, project, region and
budget before any external setup. Verify protection and dedicated Neon
behavior on the actual services. No production identity, seller, payment,
hardware or cutover authorization. Keep the working store on the current
three systems.

## Closeout

All ten implementation tasks complete. The offline Jev harness opened,
inspected and exported 12 scoped units including the deployment readiness
plan, independent final assessment and closeout. Reused implementation and
convergence checkpoints after the correction. No evaluator requests,
ratings or spend. The harness reports zero provider claims, corrections
and deltas. Those provider counts are separate from the one local lead
correction and independent delta above. Advisory evaluation remains pending
an actual Git revision, evaluator input, enabled policy and exact-payload
approval. No Git revision, remote delivery records, external transmission,
production release, deployment outcome or cloud operation was created.

Private handoff files are in ~/.local/state/card-commerce/pilot-05.
Use card-commerce-vercel-preview.zip for the 109-file staged tree only.
The archive expands directly at the workspace root. Extract to an empty
directory. The complete card-commerce-source.zip contains the operator
tools, documentation and local tests. Keep the full checkout private.
Use archives.sha256 and the two .files.sha256 manifests to check integrity.
The accepted source manifest is accepted.sha256. Build from fresh staged
source again after any code change.
