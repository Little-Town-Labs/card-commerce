# Local walkthrough

From the repository root follow the [local setup](../../README.md). Use only synthetic stores.

1. Complete a taxed sale and reverse part of it the next day. Each date includes just its own events. Sales plus shipping and tax less refunds agree with settled tenders across the two days. Show unsettled card amounts and keep decline attempts out of receipts.
2. Sell a kit, change component costs and return it. Use original cost and original selling price for the reversal. Count remaining packs only once for current value. Treat unknown cost separately from zero. A non-restocked return keeps its original cost.
3. Export a store with orders, merchandise, test customer references, movements, payments and marketplace history. Confirm row counts against the store and exclude another retailer’s rows, staff access material, device keys and guest proofs. A manager can see reports but cannot download the full export.

Use pnpm test and pnpm e2e on disposable databases before recording completion. No live services are affected.
