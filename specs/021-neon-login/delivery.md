# Invite-only test store

## Lead decision 2026-12-25

Use GitHub main for automatic Vercel Production deployments to a stable address.
Only the login shell and email exchange are public. Preserve all store roles,
tenant isolation, test-only limits and the local synthetic demo. The initial
owner is pre-registered. Do not send messages during deployment.

## Plan and acceptance

1. Configure Neon Auth in the branch default database with signup disabled for
   magic links and passwords. Use Resend SMTP restricted to the verified sender domain.
2. Use the Neon server SDK to exchange an email link with the requesting browser.
   Require verified email and an approved identity before entering a store.
   Preserve session expiry, explicit sign-out and membership checks.
3. Deny old invitation codes and anonymous storefront, register and export data.
   Test wrong origins, hosts, identities, uninvited users and expired links.
4. Build and run regression tests. Deploy through Git and verify the exact SHA,
   anonymous denials and sign-in UI. Email delivery requires a user request.
   To roll back, remove the production domain assignment before reverting
   to the protected build. Retain database contents and offline work.

```review-binding-v1
{"schema_id":"review-binding-v1","canonical_project_id":"card-commerce","work_item_id":"pilot-neon-login","review_epoch":"initial","canonical_delivery_ref":"/home/frosty/src/card-commerce-neon-login/specs/021-neon-login/delivery.md","state_root":"/home/frosty/.local/state/card-commerce/pilot-08/state","budget_group_id":"pilot-neon-login-v1","allowed_units":[{"checkpoint":"intake","review_purpose":"artifact_quality","selection_group_id":"commerce-preview","inventory_digest":"6620b28434ca2119d81cab1bc6901450d477192969bc5ae55a5c9d77cf482e8a"},{"checkpoint":"implement","review_purpose":"artifact_quality","selection_group_id":"commerce-preview","inventory_digest":"6620b28434ca2119d81cab1bc6901450d477192969bc5ae55a5c9d77cf482e8a"},{"checkpoint":"converge","review_purpose":"artifact_quality","selection_group_id":"commerce-preview","inventory_digest":"6620b28434ca2119d81cab1bc6901450d477192969bc5ae55a5c9d77cf482e8a"},{"checkpoint":"deployment","review_purpose":"readiness_plan","selection_group_id":"commerce-preview","inventory_digest":"6620b28434ca2119d81cab1bc6901450d477192969bc5ae55a5c9d77cf482e8a"},{"checkpoint":"deployment","review_purpose":"observed_outcome","selection_group_id":"commerce-preview","inventory_digest":"6620b28434ca2119d81cab1bc6901450d477192969bc5ae55a5c9d77cf482e8a"},{"checkpoint":"closeout","review_purpose":"observed_outcome","selection_group_id":"commerce-preview","inventory_digest":"6620b28434ca2119d81cab1bc6901450d477192969bc5ae55a5c9d77cf482e8a"}],"prior_usage_status":"confirmed_new","prior_usage":{"units":[],"corrections":0,"deltas":0},"lead_decision_ref":"Accountable Codex lead, delivery.md, Lead decision 2026-12-25"}
```
