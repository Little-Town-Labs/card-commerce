# Preview storage

An empty PostgreSQL 17 database named `card_preview` belongs to a separate
installation role. The runtime uses `card_app` only. Neither runtime nor
lookup roles have ownership of business tables, privileged memberships or a
way to bypass row policies. Two non-login roles own the fixed identity and
shop lookup functions with specific column grants and SELECT policies.
Keep all business tables on forced retailer policies and check active
membership again inside each transaction.

Apply the exact reviewed schema migrations in order in one transaction,
excluding the four sample files, the local preview fixture and the first
role creation statement. Abort on unknown or changed files, an unexpected
database or roles, populated namespaces or repeated installation. Provision
one fictional retailer with a random identifier, location and active owner.
Do not insert stock, storefront listings, transactions, credentials or sample
profiles. A read-only installation marker binds the database, project and
schema revision. Validate before serving the preview.

A single-use preview owner entry is separate from staff invitations and
reentry fields. The operator generates an opaque random value offline.
Only its deployment-bound digest, retailer, owner reference and an expiry
of 15 minutes enter the database. Reissuing replaces the previous entry.
A transaction with the retailer advisory lock consumes an unexpired entry,
verifies active owner membership, audits access and issues a session.
Rollback reverses the consumption. Do not return a raw secret in SQL,
logs, build output, URLs or environment variables. Bind all session and
entry digests to the deployment. Keep staff and owner rights separate.

Existing orders, allocations, tender simulations, receipt history and
stock movements retain their current schemas and idempotency. A new
deployment cannot move browser-local device state. Reconcile outstanding
shifts on their original URL first.
