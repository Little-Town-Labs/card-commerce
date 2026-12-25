# Consistency review · 2026-12-25

Lead compared spec, plan, research, data model, HTTP contract, quickstart
and dependency order against the constitution. R01 identified the raw
query, protected offline shell, owner entry and forced policy lookup risks.
All four are covered by US1–US3 and T002–T008. R02 checked the nine
frozen inputs independently. The lead verified their checksums again
before applying the eight accepted checklist decisions.

| Outcome | Tasks | Evidence to collect |
|---|---|---|
| FR-001 | T001, T003, T005, T008 | Clean install, traced route, cold start, safe failure and restart |
| FR-002 | T001, T004–T006, T008 | Origin, cookie, deployment, denial, role and browser cases |
| FR-003 | T002–T004, T008 | DDL separation, digest checks, transactional rollback and isolation |
| FR-004 | T005, T007, T008 | Input limits, duplicate queries, UTF-8 export, offline and stock tests |
| FR-005 | T001, T005, T009, T010 | Exclusions, project commands, hosted checklist, recovery and review |

No duplicate, contradictory, orphan or unresolved requirements. Sequential
edits share build settings, access logic and fixtures. Deployment protection,
real provider behavior and remote recovery need independent hosted evidence.
No authorization to perform them. Proceed with local work.
