# Local walkthrough

From the repository root follow the [local setup](../../README.md). Use only synthetic stores.

1. Use a US sample ASIN, product type and seller SKU. Verify the preview has the matching identity and channel price. Reject an invalid ASIN and an empty product type.
2. Simulate acceptance followed by a validation issue. Verify that the SKU is held and cannot be sold as a verified marketplace offer. Retry, verify, change the channel price and flag the old price until refreshed.
3. Buy one unit twice under the same order ID and different event IDs. Check for one sale. Record shipment, verify the shipping reference and reject a conflicting duplicate.

Use pnpm test and pnpm e2e on disposable databases before recording completion. No live services are affected.
