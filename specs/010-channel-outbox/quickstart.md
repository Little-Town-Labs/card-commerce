# Local walkthrough

From the repository root follow the [local setup](../../README.md). Use only synthetic stores.

1. Start with five packs. Queue a listing of two two-pack kits. Confirm one pack is free for other channels. Reject a second two-pack listing and a second register allocation of two packs. Only one of two racing allocations of the last pack succeeds.
2. Simulate a transport outage then retry and submit the same offer. Verify no duplicate listing appears. Lower the allocation to zero and reject a stale confirmation. Confirm the current revision, then verify the units are free. Repeat with a rejected increase and explicitly discard that change. With two register tabs, delay a successful reply until after a denial. Confirm no new offline sale. Recover a different pending basket only at its own total.
3. Receive cancellation before the sale, then the sale twice. Reprocess the waiting cancellation. Confirm a single order, refund and stock restoration. Ship a second order and check the tracking update is queued. Flag oversold or mismatched events without any negative stock.

Use pnpm test and pnpm e2e on disposable databases before recording completion. No live services are affected.
