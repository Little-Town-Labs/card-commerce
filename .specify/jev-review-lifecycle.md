# Automatic lifecycle review routing

The lead automatically invokes `$speckit-jev-review-lifecycle` at the applicable
boundaries below, before reporting that boundary complete. This file is linked
from project AGENTS, so routing survives chat/session changes. It supplements
project checks and independent quality review.
The harness is advisory; no probability or hook success grants acceptance.

| Agent-owned boundary | Checkpoint | Purpose / applicability |
|---|---|---|
| New project/work-item intake after intent is established | intake | artifact_quality; missing constitution is pending until governance exists |
| A completed implementation batch | implement | artifact_quality; reuse any matching Spec Kit hook unit |
| Integration/convergence completion | converge | artifact_quality; reuse any matching Spec Kit hook unit |
| Completed independent final quality review | final-review | observed_outcome; distinct reviewer and fixed source evidence |
| Release preparation before a release decision | release | readiness_plan |
| Actual authorized release recorded | release | observed_outcome; planned evidence is insufficient |
| Before claiming delivery closeout | closeout | observed_outcome; actual acceptance and follow-ups |
| Deployment/rollback preparation | deployment | readiness_plan; only when deployment is in scope |
| Actual authorized deployment/rollback recorded | deployment | observed_outcome; environment/artifact/window/authorization evidence |
| Completed bounded maintenance episode | maintenance | observed_outcome; explicit trigger and prior-episode lineage |
| Retirement applicability/plan decision | retirement | readiness_plan; explicit applicability |
| Actual authorized retirement outcome | retirement | observed_outcome; dependency/preservation and conditional disposal evidence |

For each boundary read the current canonical delivery binding and inspect the
existing unit/cycle. Verify aggregate parent usage using the Jev setup guide.
Frozen selections/purposes remain distinct; a plan and outcome are different
units only if explicitly enumerated. Future IDs, release outcomes, production
access, new epochs and fresh budgets are never inferred from this routing table.
Repeated hooks reuse state and export current staleness; they never rerun simply
because the score was low or a session restarted.

Use the installed `$jev-speckit-review` setup/continuation and evidence procedures.
Use owner_enabled for new live-review policies; preserve frozen existing policies
and claims. Prepare explicit sanitized evidence, coverage and omissions, then
execute with valid exact-payload owner approval and remaining limits. Reuse matching
approval already granted; otherwise present the concrete request and limits.
Export a fresh private handoff with the actual outcome or pending prerequisite. Missing authority or
evidence stays pending; continue only independent authorized work. Never fabricate
verification/observations or treat a planned record as observed execution.

This is automatic agent dispatch within Spec Kit-assisted work, not an OS
scheduler, unattended provider, raw-CLI interceptor or permission to start the
listed operational actions. Source corrections, canonical status, acceptance,
release/deployment and their permissions remain with the accountable lead.
