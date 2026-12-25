# Local walkthrough

From the repository root follow the [local setup](../../README.md). Use only synthetic stores.

1. Define a case of six boxes and a box of 36 packs. Open a case and one box. Expect zero cases, five boxes and 36 packs.
2. With 36 packs and five sleeves, create an offer of three packs plus one sleeve. It advertises five at this store and owns no physical stock.
3. Sell two mixed offers and a loose pack together. Check for 29 packs, three sleeves and an unchanged sealed balance. Replay the sale and confirm no second deduction.

Use pnpm test and pnpm e2e on disposable databases before recording completion. No live services are affected.
