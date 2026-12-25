# Local walkthrough

From the repository root follow the [local setup](../../README.md). Use only synthetic stores.

1. Add a box, its SKU, optional barcode, illustration, collection and $89.95 price. Find it after refresh with zero stock.
2. Add red and blue sleeves to one parent. Changing the blue price leaves red unchanged.
3. Scan a barcode, search by a partial title or SKU and filter by category. Clear an empty result to recover the list.

Use pnpm test and pnpm e2e on disposable databases before recording completion. No live services are affected.
