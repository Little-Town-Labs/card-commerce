# Card Commerce delivery roadmap

A retailer receives stock once. Staff can sell an intact unit, a variant or a set of
components across the counter or online. The platform keeps ownership of the physical
inventory through every sale, reservation, fulfillment and return.

## Local inventory milestone

1. [Retail foundation](../specs/001-retail-foundation/spec.md) isolates independent
   stores and gives staff only their assigned powers.
2. [Product catalog](../specs/002-product-catalog/spec.md) defines sellable variants
   and searchable identities for sealed goods and accessories.
3. [Inventory](../specs/003-stock-ledger/spec.md) records receipts, corrections,
   transfers, reservations and history per location.
4. [Packaging and bundles](../specs/004-packaging-bundles/spec.md) opens sealed stock,
   assembles virtual offers and exercises a test checkout with shared components.

## Pilot path

Features 001–017 have a local implementation. Payment, plan billing and
marketplace integrations are simulations. The [verification record](verification.md)
distinguishes the scenarios exercised from the live evidence still required.
Features 018 and 019 are deferred.

| Spec | Deliverable | Gate before real use |
|---|---|---|
| 005 | Channel prices, discounts, costs and promotions | Price rounding and stacking rules signed off |
| 006 | Carts, orders, tax, payment and return workflow | Tender and reversal reconciliation |
| 007 | POS, register shifts, scanner, printer, offline allocation, cash and supported card queue | Device restart, outstanding balances, duplicate replay and deferred declines tested on pilot hardware |
| 008 | Hosted branded shop, domain, catalog, cart and customer access | Accessibility, authorized domain and checkout validated |
| 009 | Merchant shipping, packing, tracking and local pickup | Partial fulfillment, stock and cancellation reconciliation |
| 010 | Durable connector queue, inbound deduplication, reconciliation and quantity allocation | Outage and stale event trials |
| 011 | eBay | Test fixed-price adoption separately from auctions |
| 012 | Amazon | Seller and app authorization, category and listing qualification |
| 013 | Walmart | Delegated seller permissions and feed qualification |
| 014 | Reporting and export | Sales, tax, margins and inventory value compared against settled records |
| 015 | Legacy import | Confirm Cart.com export format, Lightspeed edition, eligible listings, exports and exception ownership |
| 016 | Parallel pilot | At least 30 days of reconciled shadow operation, then one authorized switch |
| 017 | Subscriptions and independent retailer onboarding | Owner-approved terms and billing |
| 018 | Card singles | Printing, finish, language and condition identity verified |
| 019 | Specialist channels | Confirm TCGplayer and other access before promising publication |
| 020 | [Private Vercel preview preparation](vercel-preview.md) | Local build and package rehearsal. Hosted acceptance needs a separately approved project and database. |

Pilot location is in the US and uses USD. Store staff ship orders or hold them for pickup.
Managed identity, hosted Neon qualification, payment processing, access to the existing
providers and live operations are separate from local implementation. Use only synthetic
data for development. Do not copy customer records or account tokens into this project.
The pilot must leave Cart.com, Shopify and Lightspeed active together until cutover.

## First deployment prerequisites

| Owner | Open item | Acceptance evidence |
|---|---|---|
| Platform lead | [Managed identity and database routing](architecture.md#local-compatibility-exercise) | Under the chosen host roles, verify store and shop discovery, denied cross-store access, session expiry, worker isolation and database restore. Keep all synthetic account selectors out of the hosted app. |
| Retailer and checkout lead | [Equipment and staff trials](pilot-worksheet.md) | Confirm the exact Lightspeed edition, device compatibility and payment agreement. Demonstrate offline restart, decline handling, scanner, printer, drawer and settlement on supported test equipment. |
| Commerce lead | [Seller connections](marketplaces.md) and [existing inventory](local-imports.md) | Preserve original product, listing and order IDs. Qualify each provider and verify stock, orders, fees, taxes and fulfillment without duplicate writes. |
| Technical and store leads | [Mixed-channel workload](verification.md#simultaneous-sales-across-all-five-channels) | Agree on representative order rates and an end-to-end checkout target. Repeat with simultaneous sellers and exports on the intended hosting stack and store network. |
| Retailer owner | [Parallel validation](parallel-pilot.md) | Resolve every difference, demonstrate recovery, obtain staff acceptance and decide on the joint switch. |

## Discovery before production

Have staff walk through their last receiving, packaging break, partial refund, marketplace
cancellation, stock discrepancy and register close. Record expected and actual results
using fictional examples. Inventory scanner, receipt printer, drawer, mobile device,
network topology, payment reader and representative peak loads. Confirm the exact
provider editions, pricing, tax locations, carriers and store policies. Compare export
fields and retain source IDs. Keep unresolved exceptions visible. For rollback, pause
new writes, preserve the event boundary, replay only verified post-cutover differences,
reconcile inventory, tenders and orders, then restore exactly one writer per channel.
