---
name: speckit-jev-review-lifecycle
description: Automatically route a lifecycle boundary to the Jev harness
compatibility: Requires spec-kit project structure with .specify/ directory
metadata:
  author: Little Town Labs
  source: jev-review:commands/speckit.jev-review.lifecycle.md
---

# Automatic lifecycle checkpoint

Read `.specify/jev-review-lifecycle.md` and the current project's AGENTS. Identify
the actual completed/current boundary from the lead's workflow context; use the
matching checkpoint/purpose there with `$jev-speckit-review`. Do not ask for a
manual skill invocation. If no boundary or purpose is established, report pending
context rather than inventing an event. Preserve exact-payload approval gates, existing
canonical binding, aggregate claims, required gates and lead ownership. Reuse a
stage unit already handled by Spec Kit; do not duplicate a review or reset usage.
Follow the installed Jev skill for preparation, approved live evaluation and
export. Missing exact-payload approval is a specific pending prerequisite. This
review does not execute tests, source changes, publication or deployment,
and grants no acceptance.