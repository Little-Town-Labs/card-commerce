# Local walkthrough

From the repository root follow the [local setup](../../README.md). Use only synthetic stores.

1. Publish a local preview with two of three products and a bundle. Open the shop without a staff login. Verify only selected offers are visible. Turn it off and verify browsing and checkout stop.
2. Use the phone layout to buy a pack and kit from the same stock, choose pickup or US shipping, inspect the total, confirm and view the test receipt. Try buying the last unit simultaneously at the counter.
3. Reload the same browser and see the recent confirmation and fulfillment state. In a new browser the order number alone grants no access. Verify another retailer and a different shopper cannot read it.

Use pnpm test and pnpm e2e on disposable databases before recording completion. No live services are affected.
