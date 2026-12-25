# Card Commerce private preview deployment

## Lead decision | 2026-12-25

The owner explicitly requested a private Vercel deployment and creation of
the dedicated Vercel project and Neon database. This is a new operational
work item following [local preparation](delivery.md). That binding covered
preparation only. It had no deployment outcome. No prior claims for this
new hosted work item, no budget for third-party evaluation or paid upgrades.
The lead owns configuration and verification. No code changes planned.

Use the verified pilot-05/card-commerce-vercel-preview.zip on Powerstation.
Its 109 files have SHA-256 manifest verification against the reviewed work.
Archive digest dedfd2076f2a79fa6b40d9482fa4df18b6a08ed79cb4a9d420842fadf2a530fe.
The checkout is on the dedicated 001-retail-foundation branch with no HEAD
or remote. Source hash manifest accepted.sha256 matched 461 files. No Git
publication, production deployment, DNS or live commerce authorized.

Use the [operator guide](../../docs/vercel-preview.md). Scope is the sole
owner on the Little Town Labs Vercel team and a new PostgreSQL 17 project
in Gary's independent free Neon organization. Use Northern Virginia.
Keep the installer and any one-time access private. Require Vercel
Authentication, Preview-only settings and no automatic Git deployment.
Verify signed-out denial, database readiness and the authorized experience
using only fictional data. If a deployment cannot be protected, stop access.
Follow the recovery instructions and preserve device journals and stock.
Keep Cart.com, Shopify and Lightspeed in service.

```review-binding-v1
{"schema_id":"review-binding-v1","canonical_project_id":"card-commerce","work_item_id":"pilot-hosted-preview","review_epoch":"initial","canonical_delivery_ref":"/home/frosty/src/card-commerce/specs/020-vercel-preview/deployment.md","state_root":"/home/frosty/.local/state/card-commerce/pilot-06/state","budget_group_id":"pilot-hosted-preview-v1","allowed_units":[{"checkpoint":"intake","review_purpose":"artifact_quality","selection_group_id":"commerce-preview","inventory_digest":"3c9a3bcbcbe647b0f0bdaf5931a7bdb33a7c22b293a40c94f90f9fb46ebce0eb"},{"checkpoint":"deployment","review_purpose":"readiness_plan","selection_group_id":"commerce-preview","inventory_digest":"3c9a3bcbcbe647b0f0bdaf5931a7bdb33a7c22b293a40c94f90f9fb46ebce0eb"},{"checkpoint":"deployment","review_purpose":"observed_outcome","selection_group_id":"commerce-preview","inventory_digest":"3c9a3bcbcbe647b0f0bdaf5931a7bdb33a7c22b293a40c94f90f9fb46ebce0eb"},{"checkpoint":"closeout","review_purpose":"observed_outcome","selection_group_id":"commerce-preview","inventory_digest":"3c9a3bcbcbe647b0f0bdaf5931a7bdb33a7c22b293a40c94f90f9fb46ebce0eb"}],"prior_usage_status":"confirmed_new","prior_usage":{"units":[],"corrections":0,"deltas":0},"lead_decision_ref":"Accountable Codex lead, delivery.md, Lead decision 2026-12-25"}
```

## Cloud setup | 2026-12-25 12:53 UTC

The Vercel connector denied project creation. The authenticated CLI
confirmed the same owner and team. Created
[card-commerce-preview](https://vercel.com/poorlyordereds-projects/card-commerce-preview)
as a standalone project. Verified project identity, Node 24, Next.js,
apps/web root, access to external workspace packages, system variables,
iad1, Vercel Authentication for previews, no Git connection, no custom
domain auto-assignment and no access exceptions. The team's only member
is the authenticated owner. All three configuration values are limited
to Preview. The database connection is a write-only sensitive setting.

Created [the Neon preview project](https://console.neon.tech/app/projects/morning-base-70510330)
in Gary's free organization in aws-us-east-1. Verified one project member,
PostgreSQL 17, branch preview and an empty target. The provider rejected
pre-hashed passwords on commit. Confirmed complete rollback. The revised
bootstrap used verified TLS, channel binding and transaction-local bound
inputs for role setup. The direct installer applied the 13 verified
schema files in one transaction as card_install. Checked all 43 public
tables with forced row policies, distinct identity and shop lookups,
a nonprivileged runtime and an empty store. No administrative credential
was configured in Vercel.

Verification on Powerstation used the archived application with the
real pooled Neon database. The application booted and handled four
concurrent health requests over a private Unix socket. No anonymous
workspace, demo session, request from another host, unpublished shop or
owner export succeeded. A separate rollback-only test exercised a second
retailer and ten-unit stock receipt, then checked nine simultaneous
requests after reconnect. No test inventory, sales or movement rows
were retained. Private redacted logs are in pilot-06 under the owner's
local card-commerce state directory.

## First deployment decision

At 12:50 UTC the CLI refused the explicit Preview request before upload.
The project had no existing deployments or production target. The initial
runbook assumed an explicit Preview request sufficed on a new project.
Corrected that assumption against the [Vercel documentation](https://vercel.com/docs/deployments/environments#first-deployment).
All first deployments target Production. The owner was asked to decide
on an isolated, deliberately failing setup build with no app, credentials
or domain assignment. No Production-targeted action is included in the
original Preview authorization. A recorded failure can establish the
required history without a live production site.

## Verified handoff before first deployment

Vercel retains its default project hostname. At this check it had zero
deployments, no live targets and no production variables. The CLI refused
to upload the application. The private setup folder contains a separate
one-file proposal whose install and build commands each exited with code
1 in local tests. It contains no application code or secrets. This is
only a local check. Deployment of the proposal needs the owner's decision.

Rechecked the staged manifest after linking. Removed the one-use local
credential copies after verification. The restricted installer service
and operator helper are private to the owner. Code issuance refuses to
run until an actual Preview URL has passed access checks. There is no
sign-in code or authorized hosted session at this stage.

## Private GitHub source | 2026-12-25

The owner expanded scope to establish Git history, create a remote,
synchronize this project and connect GitHub to the existing Vercel
project. The earlier exclusion of Git operations is superseded for
that work. There is no change to production authorization. This is
repository and deployment configuration within the same preview task.

Created [poorlyordered/card-commerce](https://github.com/poorlyordered/card-commerce)
private with just the owner as collaborator. The Vercel team uses
Hobby, which [requires individual ownership for private GitHub repositories](https://vercel.com/docs/git).
Confirmed both providers identify the same private repository.
Use the owner's GitHub no-reply address locally, the initial snapshot
on `main` and HTTPS `origin`. There is no upstream history to merge.
Retain the initial Spec Kit branch locally.

Review scope includes local state exclusions, the first commit and the
existing Vercel project's Git connection. The default Git behavior can
start an unintended first build. Disposition `fix-before-merge` for
that high risk under FR-002. Disabled automatic Git deployments in the
app root and added a regression check. The owner's production decision
remains open with disposition `human-decision`. No production authority
is implied by a successful repository connection. The only expected
difference from the original 109-file preview package is this Git setting.
Use a fresh stage from the synchronized revision for the next deployment.

### Source verification

The lead reviewed the 462-file initial snapshot against pilot-05.
The only changes were Git exclusions, removal of the constitution's
temporary pre-commit note, Git deployment settings, one regression
test, the README, operator guide and this record. No runtime source or
schema change. The local graph for card-commerce reported 2,920 nodes
and 5,953 edges before the first commit. Checked the preview staging,
preflight and access scenarios directly against source. The release
manifest differs only by `git.deploymentEnabled`. Configuration passed
Vercel's published JSON schema.

On Powerstation, clean Git index copies passed the frozen offline
install, type checking, 106 application tests, production-mode Next.js
build, 39 desktop and 39 phone tests and 10 preview tests. Separate
Vercel builder checks packaged all three functions and exercised
the storefront, access control, purchase retry, restart and 6,102,748
export bytes. Local fixture databases only for this suite. Gitleaks
8.30.1 reported no secrets. The initial quality review found no
remaining source blocker. Private log manifest `git-verification.sha256`
is under pilot-06. The hosting decision remains separate.
