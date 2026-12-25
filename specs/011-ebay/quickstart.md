# Local walkthrough

From the repository root follow the [local setup](../../README.md). Use only synthetic stores.

1. Choose a sealed pack and verify the preview shows the expected SKU, item condition, location, category, price and all three policies. Reject a missing policy and an auction.
2. Submit a two-unit offer and observe an unverified state. Simulate rejection, retry and confirm publication. Withdraw it. Two units remain held until withdrawal confirmation.
3. Import a purchased kit twice, verify one consumption of its components, prepare it and record a test carrier. Check that the outgoing event identifies the external order, line and tracking.

Use pnpm test and pnpm e2e on disposable databases before recording completion. No live services are affected.
