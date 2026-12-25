# Local walkthrough

From the repository root follow the [local setup](../../README.md). Use only synthetic stores.

1. From the sample owner, create Sunrise Cards with Downtown as its initial store. Rename the store, select a time zone and add West. Reopen the workspace and find both with USD pricing.
2. Invite a cashier. Accept the invitation once, demonstrate that the cashier cannot change a store, then disable access and retry with the old session.
3. Change between two sample identities. Neither can retrieve the other’s locations, staff or activity by substituting an identifier. Confirm the original owner can see the actor and action.

Use pnpm test and pnpm e2e on disposable databases before recording completion. No live services are affected.
