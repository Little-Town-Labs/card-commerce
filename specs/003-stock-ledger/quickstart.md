# Local walkthrough

From the repository root follow the [local setup](../../README.md). Use only synthetic stores.

1. Receive 12 packs, repeat the same submission, count 10 with a reason. History explains +12 and −2 exactly once.
2. Transfer three of the ten packs and see seven and three. A request for eight more must fail at both ends.
3. Hold two of three available units. Competing holds cannot overbook. Cancel or expire the hold and recover the two.

Use pnpm test and pnpm e2e on disposable databases before recording completion. No live services are affected.
