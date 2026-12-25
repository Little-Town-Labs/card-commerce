# Local walkthrough

From the repository root follow the [local setup](../../README.md). Use only synthetic stores.

1. Create a second retailer, check it has no inherited products, stock, team or billing records, visit its setup steps, receive a product and complete a test sale. Switch back and verify the original retailer is unchanged.
2. Inspect the amount before activating the sample subscription. Replaying the same test renewal cannot issue two invoices. A failed renewal stays unpaid until a separate test retry. Never request bank or card details.
3. Try cancellation as a manager, then as the owner. Keep old invoices and the audit trail visible. Reject stale renewal requests. Replay an outstanding register ticket and export business records after cancellation.

Use pnpm test and pnpm e2e on disposable databases before recording completion. No live services are affected.
