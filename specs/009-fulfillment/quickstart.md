# Local walkthrough

From the repository root follow the [local setup](../../README.md). Use only synthetic stores.

1. Buy three items for shipping, prepare and ship two with fictional tracking. Confirm that one remains and that neither preparation nor shipping reduces stock again.
2. Create a pickup order. Reject shipping and early collection. Mark it ready, collect it once, and reject repeated collection. Check the buyer's status.
3. Cancel the remaining item in the partially shipped order. Refund its original taxable amount and return its components. In a fully canceled unshipped order also refund the delivery fee. Check the quantity and payment histories.

Use pnpm test and pnpm e2e on disposable databases before recording completion. No live services are affected.
