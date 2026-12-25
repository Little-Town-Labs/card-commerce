# Design decision

One write lock per retailer keeps the pilot simple and serializes conflicting multi-SKU operations without global contention between stores. Acquire before computing availability in a separate statement to avoid stale snapshots. Later narrow to ordered location/SKU locks if measured throughput requires. No asynchronous dependency is needed for expiry. Counted stock below active demand must fail.

Review basis includes the independent R01 design checks, [pilot boundaries](../../docs/roadmap.md) and feature acceptance examples.
