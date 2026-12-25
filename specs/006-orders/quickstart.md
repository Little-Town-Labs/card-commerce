# Local walkthrough

From the repository root follow the [local setup](../../README.md). Use only synthetic stores.

1. Sell two items priced at 4.99 at an illustrative 8% tax with 12.00 in test cash. Check 10.78 due, 1.22 change and one receipt. Reject short cash and enforce the accepted quote.
2. Simulate a card refusal, verify a declined attempt and unchanged stock. Complete with a new attempt and replay the successful request. Check one stock deduction and one successful tender.
3. Sell two kits. Return one for its recorded inclusive amount, restock its original components, then refund the other as damaged without replenishment. Reject a further return or cross-store refund.

Use pnpm test and pnpm e2e on disposable databases before recording completion. No live services are affected.
