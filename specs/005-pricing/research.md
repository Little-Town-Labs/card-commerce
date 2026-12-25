# Design decision

The inventory review identified stale price risk. Use the existing retailer lock and decision timestamp to verify each price. Version management writes to prevent silent overwrites. A single rule per channel makes overlapping promotions impossible. Apply percentage to one unit, round the net once and multiply by quantity. Keep unknown cost distinct from zero.

Review basis includes the independent R01 design checks, [pilot boundaries](../../docs/roadmap.md) and feature acceptance examples.
