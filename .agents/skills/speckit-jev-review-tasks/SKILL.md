---
name: speckit-jev-review-tasks
description: Automatically run the authorized tasks lifecycle review
compatibility: Requires spec-kit project structure with .specify/ directory
metadata:
  author: Little Town Labs
  source: jev-review:commands/speckit.jev-review.tasks.md
---

# Automatic tasks review checkpoint

Use the installed `$jev-speckit-review` skill for checkpoint `tasks`, purpose
`artifact_quality`, on the current project's just-completed stage and selected
obligations. Read the project's AGENTS and canonical delivery record first.
This mandatory hook is an automatic dispatch; do not ask the user to invoke it.

Before harness preparation or a task-preparation-ready claim, follow the installed
Jev skill's `references/task-readiness.md`. Generate/reuse the active feature's
reviewer-owned `checklists/task-readiness.md`, obtain explicitly requested reviewer
evaluation with current input hashes and citations, and report pending rather than
prepare a tasks review if any applicable item is unresolved or stale. Generation
alone never checks items. Readiness judgments/ticks stay out of the Jev payload.

Follow the installed Jev skill's live-execution procedure. Prepare and inspect
first; execute `harness evaluate --live` with an owner-enabled frozen policy,
valid exact-payload owner approval and remaining provider/workflow limits. Reuse
matching approval already granted; if missing, present the concrete request and
limits for approval. Export the actual outcome or precise pending prerequisite.
Existing scopes, claims, thresholds and required gates remain.

If this unit was already prepared/reviewed by another hook, continue its
existing cycle; do not create another review allowance. Changed evidence needs
the authorized correction/delta path. Missing governance, inventory, binding or
verification becomes a precise pending prerequisite, never invented authority.
Report the pending handoff and allow independent authorized planning to continue.
No automatic correction, commit, deployment or acceptance is granted.