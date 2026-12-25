# Private test store on Vercel Services

## Lead decision 2026-12-25

The owner approved GitHub main as the sole automatic source for the
Production target of the existing private test project. This revises the
Preview-only environment restriction for this project. The existing Neon
test installation, fictional transactions, Vercel login and application
sessions remain required. Store cutover and public launch remain excluded.
The [earlier deployment](deployment.md) records the standalone pilot.

## Acceptance

Check the [routing configuration](../../vercel.json) with Vercel dev.
Verify the export exception before the general API rewrite and confirm
that the internal export endpoint has no public route. Compare the
GitHub SHA with the hosted deployment and check signed-out denial,
domain isolation and authenticated health before issuing access.
Follow the [operating guide](../../docs/vercel-preview.md#git-and-vercel)
for verification and rollback. Keep deployment evidence and operator
credentials outside the repository.

```review-binding-v1
{"schema_id":"review-binding-v1","canonical_project_id":"card-commerce","work_item_id":"pilot-vercel-services","review_epoch":"initial","canonical_delivery_ref":"/home/frosty/src/card-commerce/specs/020-vercel-preview/services.md","state_root":"/home/frosty/.local/state/card-commerce/pilot-07/state","budget_group_id":"pilot-vercel-services-v1","allowed_units":[{"checkpoint":"intake","review_purpose":"artifact_quality","selection_group_id":"commerce-preview","inventory_digest":"c0305ae2be7fa19b60bee55139ac7f7d92da63b4c06be5d1e97370fae9eabb30"},{"checkpoint":"deployment","review_purpose":"readiness_plan","selection_group_id":"commerce-preview","inventory_digest":"c0305ae2be7fa19b60bee55139ac7f7d92da63b4c06be5d1e97370fae9eabb30"},{"checkpoint":"deployment","review_purpose":"observed_outcome","selection_group_id":"commerce-preview","inventory_digest":"c0305ae2be7fa19b60bee55139ac7f7d92da63b4c06be5d1e97370fae9eabb30"},{"checkpoint":"closeout","review_purpose":"observed_outcome","selection_group_id":"commerce-preview","inventory_digest":"c0305ae2be7fa19b60bee55139ac7f7d92da63b4c06be5d1e97370fae9eabb30"}],"prior_usage_status":"confirmed_new","prior_usage":{"units":[],"corrections":0,"deltas":0},"lead_decision_ref":"Accountable Codex lead, services.md, Lead decision 2026-12-25"}
```
