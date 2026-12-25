# Local walkthrough

From the repository root follow the [local setup](../../README.md). Use only synthetic stores.

1. Price a 5.00 pack at 4.75 on the website and 5.50 on eBay. Check the counter stays at 5.00. Remove the website override and confirm it follows the base price.
2. Apply 10% to a 4.99 counter offer. Confirm 4.49 during the promotion, 4.99 outside it and no second discount at checkout. Changing the price while the basket is open requires a new confirmation.
3. Set one component to 2.00 and another to 1.25. A two-plus-one kit costs 5.25. Remove the second cost and confirm the kit has unknown cost. Cashiers must never see cost.

Use pnpm test and pnpm e2e on disposable databases before recording completion. No live services are affected.
