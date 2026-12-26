Brownfield sensitive feature based on 0b95cba. Graph and source inspection of LivePicker, SkuFields, createProduct, changeLink, catalogData and priceBook confirmed shared read paths. Analysis found that sales, channels and stock use inventory(), while storefront configuration, bundles and packaging can reference SKU IDs separately. Cover each boundary. Proposed verification uses pnpm verify and pnpm preview:verify with local synthetic PostgreSQL. Lead owns integration. Independent review required before acceptance. Advisory Jev intake pending project binding and governance.

## 2026-12-25 · Local qualification

Owner approved private inventory and local migration. Constitution 1.1.0 permits One Piece singles for catalog and stock staff. Staff confirm the physical language and raw condition. The supplied market reference remains independent. No changes to Card Data, live publication, customer artwork or hosted services.

Migrated an isolated Stage 2 PostgreSQL 17.7 baseline from 20 to 21 files and restarted it. Verified single_identity and forced row security on card_links both times. Legacy sealed workflows passed. Checked concurrent duplicates, tenant isolation, absent references, receipt, count, transfers, inventory search, exports and sale exclusions. Browser checks use synthetic fixtures. Corrected a time-sensitive preview assertion to accept the stale unavailable price.

Independent review identified a medium FR4 privacy violation in GET /reconciliation. Disposition fix-before-merge. Restricted single discrepancy rows and confirmed a same-retailer cashier sees the sealed control only while the owner sees both. The regression failed against the earlier API and passed against the corrected build. Independent delta review cleared the finding.

Type checks, formatting, build, 110 API tests, 80 desktop and phone browser tests, 15 isolated preview checks and migration checksums passed. No hosted migration, rollout or staff acceptance. See docs/vercel-preview.md for the recovery boundary. Advisory external evaluation remains pending project binding and governance.

## Approved hosted release

The owner authorized the private pilot migration and deployment after local qualification. Use revision 026.1 to prevent earlier readers from serving singles. Verify a warm instance rejects the prior revision. Keep the pilot project, installation identity, authentication and sync credentials unchanged. Do not roll back to a reader that allows single sales.
