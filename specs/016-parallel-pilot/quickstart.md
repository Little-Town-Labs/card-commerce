# Local walkthrough

From the repository root follow the [local setup](../../README.md). Use only synthetic stores.

1. Compare an order count, tax, payment total and physical balances. Change one SKU while preserving total units. The discrepancy must be specific to the day, source and SKU. Keep corrections alongside earlier observations.
2. Provide 29 matching days and a gap, then supply a mismatched day. Both periods remain incomplete. Correct the day, verify a continuous 30-day window and change the underlying evidence. The owner can inspect what changed. No real cutover control appears.
3. Take a checkpoint, record a purchase and refund, and show an operation list with exact quantities and money after the boundary. Confirm the reconstruction against current records. Change the ledger and verify older rehearsal evidence is now stale. Never write a sale back to an incumbent.

Use pnpm test and pnpm e2e on disposable databases before recording completion. No live services are affected.
