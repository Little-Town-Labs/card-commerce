# Design decision

Keep the native identifier and system as a composite key even when owners use the same SKU across three mirrors. Prefer an explicit authoritative observation over inferred source precedence. Preserve zero counts with links and omit zero movements. Collisions never overwrite existing goods. The simulation has no vendor API, real export parser or order history loader. Use a small documented interchange format. Final mappings require the actual vendor editions and supported export samples. New items and variants of a new product are eligible. Existing records, historical activity, serialized singles, bundles and unsupported products require separate mapping and must never create duplicate stock.

Review basis includes the independent R01 design checks, [pilot boundaries](../../docs/roadmap.md) and feature acceptance examples.
