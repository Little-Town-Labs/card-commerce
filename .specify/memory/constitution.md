# Card Commerce Constitution

## Core Principles

### I. One authoritative inventory

Every physical unit MUST belong to one retailer, location and stock identity at a time.
Every receipt, adjustment, opening, sale, return or transfer MUST leave an attributable,
ordered ledger record. Corrections require new entries. Projections MUST reconcile to
the ledger. Sales channels MUST consume the same allocation rules and MUST NOT overwrite
a balance from their own snapshot.

### II. Products and sellable configurations

A physical SKU and a customer offer MUST have distinct identities. A variant can own
stock. A multipack or mixed virtual bundle MUST draw its components from existing stock.
An intact case or box owns stock until opened. Opening it MUST consume the parent and
create the resulting stock atomically. Loose packs cannot satisfy an intact box order.
The model MUST allow subsequent card printings, finishes, grades and conditions without
changing the ledger's identity rules.

### III. Tenant isolation

Each retailer MUST own its memberships, locations, registers and business records.
Tenant access MUST be checked in the application and enforced in the database, including
relationships between rows. Jobs, caches, exports and files MUST maintain that isolation.
Platform administration MUST remain separate. Cross-tenant denial tests are mandatory.

### IV. Transactional and financial integrity

Quantities MUST be exact and money MUST use exact decimal or integer minor units with
currency. A retry MUST NOT repeat a business effect. Orders, payments and fulfillment
MUST have distinct state histories. Completed sales and refunds require attributable
reversals and must reconcile with actual tenders, processors and marketplace records.

### V. Reliable multichannel commerce

Each channel MUST have an adapter. Publish through a durable outbox, deduplicate inbound
events, handle delayed or reordered delivery and surface stale or failed synchronization
for reconciliation. Channel allocations MUST bound exposure to overselling. Remote
availability and acceptance MUST be reported honestly. A marketplace outage MUST NOT
stop local store operations.

### VI. Store continuity

A register MUST support cash sales against a durable, exclusive local allocation during
outages. Offline card collection requires provider and hardware support, approved limits
and visible pending or declined outcomes. Offline activity MUST survive a restart and
synchronize exactly once in business effect. Inventory issued to a device MUST NOT be
reissued until that device's outstanding activity has been accounted for.

### VII. Retailer ownership and portability

Retailers MUST be able to export their catalog, stock, customers, orders and financial
history. Migration MUST preserve source identifiers and report duplicates, omissions
and conflicts for explicit disposition. Imported records require provenance.

### VIII. Security and privacy

Access MUST be least privilege and auditable. Production MUST use managed identity and
payment providers. Raw card data MUST NEVER enter application storage or logs. Secrets
and marketplace tokens MUST remain private. Recovery MUST be tested before adoption.
Local synthetic identities MUST be isolated from production and unusable for deployment.

### IX. Retail usability

Routine receiving, search and sales MUST work by keyboard, barcode scanner and touch.
Show available quantities and useful recovery steps. Support bulk management and
accessible storefronts. Validate critical tasks with actual store personnel before
production acceptance. Measure register product lookup against a 300 ms p95 target
at an agreed pilot workload.

### X. Specification-driven engineering

Every substantial feature MUST include an approved scope, clarifications, plan,
requirements checklist, dependency-ordered tasks and cross-artifact analysis before
implementation. Each requirement needs a verification method. Exercise integrity,
isolation, concurrency, integrations and recovery in their actual technology boundary.
The lead MUST record evidence and obtain independent quality review before acceptance.

### XI. Architectural simplicity

Begin with a modular monolith, one transactional database and separately runnable
workers when needed. Keep retail rules independent of providers and hosting. Add
infrastructure only for verified needs. Record material changes to these decisions.

### XII. Controlled production adoption

Cart, Shopify and Lightspeed MUST remain authoritative until the coordinated cutover.
No shadow writes to actual channels, charges, shipments or customer messages.
Require verified migration, financial and stock reconciliation, 30 consecutive days
of parallel validation, staff acceptance, a tested rollback covering post-cutover
transactions and explicit owner authorization before switching all three together.

## Operating boundaries

Pilot one US retailer selling sealed merchandise, accessories and virtual bundles in
USD. Support store fulfillment and local pickup. Test isolation with a second synthetic
retailer. Owner-approved Stage 3 permits private One Piece singles inventory so staff
can distinguish a printing and finish by confirmed language and raw condition.
One identity per retailer uses the existing stock ledger. Migration 026 extends
products and links. Verify isolation, duplicate rejection and sales exclusions.
Singles sales, customer publication and specialist channels follow the pilot. Production data,
live credentials, deployment and external communications require separate authority.

## Engineering gates

Each plan MUST check these principles and name deferred obligations. Run deterministic
checks, record material gaps and reconcile tasks against the integrated work. Separate
local verification, provider qualification, deployment and business acceptance in
every handoff. Advisory reviews cannot authorize any of them.

## Governance

This constitution governs product specifications and architecture. Amendments require
owner approval, rationale, affected features, migration impact and updated verification.
Incompatible changes increment the major version, new obligations the minor version,
and clarifications the patch version. Record the date and review plans for compliance
before implementation and at integration.

**Version**: 1.1.0 | **Ratified**: 2026-12-24 | **Last Amended**: 2026-12-25
