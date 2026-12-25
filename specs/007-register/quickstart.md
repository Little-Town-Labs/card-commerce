# Local walkthrough

From the repository root follow the [local setup](../../README.md). Use only synthetic stores.

1. Start with 50.00, sell a 4.99 item for 5.00 with zero tax, print the receipt and count 54.00. Show 0.99 short and retain the reconciliation.
2. Allocate three packs, verify the main store cannot sell them, disconnect, sell two, reopen the device and see the receipt and one remaining pack. Reject a further two. Reconnect, replay and return the single unused unit exactly once.
3. Reject offline card acceptance unless enabled for the local simulation and within its limit. Issue a pending receipt when enabled. Replay to the server, simulate a decline, see the balance due without stock restoration, then record replacement cash once.

Use pnpm test and pnpm e2e on disposable databases before recording completion. No live services are affected.
