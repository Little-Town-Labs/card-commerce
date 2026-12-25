# Design decision

Compare per-item balances so offsetting errors do not cancel. Include zero-activity days only with explicit evidence. Use ordered record markers and carry exact ledger amounts through a dry reconstruction. Do not apply entry mirroring to legacy tools or infer a launch from a green synthetic dashboard. Use owner-reviewed procedures for staff, devices and the real switch. The checkpoint and replay are read-only with respect to operational ledgers. Group by operation ID and preserve source journal IDs. Compare the reconstructed positions with independently queried balances and event totals. Include an intentional inconsistency in a disposable fixture and verify that neither a discrepancy nor later work passes silently.

Review basis includes the independent R01 design checks, [pilot boundaries](../../docs/roadmap.md) and feature acceptance examples.
