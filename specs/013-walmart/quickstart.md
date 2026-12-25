# Local walkthrough

From the repository root follow the [local setup](../../README.md). Use only synthetic stores.

1. Preview a sealed item using a test GTIN and node. Confirm the setup feed and node quantity match the selected SKU. Reject a bad check digit and missing ship node.
2. Submit two sample items as one feed. Report one verified item and another with an item-level issue. Verify that success of the first does not release or confirm the other. Retry only the second and compare node stock.
3. Accept the same purchase order twice. Verify one sale and one acknowledgment. Ship the line and verify the node, order line and tracking on the pending shipment work.

Use pnpm test and pnpm e2e on disposable databases before recording completion. No live services are affected.
