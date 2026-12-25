# Local walkthrough

From the repository root follow the [local setup](../../README.md). Use only synthetic stores.

1. Read three rows for the same physical SKU. Show one proposed item with three source identities. Highlight mismatched prices or counts, missing sources, duplicate source IDs, conflicting product details and existing store codes without writing merchandise.
2. Compare two rows with different prices and an absent third source. Refuse a silent choice and refuse a source without a matching row. Show which source, unit price and count will be used. Require a new preview after editing the file or resolving a blocking duplicate.
3. Apply an approved sample with a sealed product and two accessory variants. Check the stock ledger and export for every source ID and decision. Repeating the request or the input must not duplicate quantities. A competing change must leave the entire batch unapplied.

Use pnpm test and pnpm e2e on disposable databases before recording completion. No live services are affected.
