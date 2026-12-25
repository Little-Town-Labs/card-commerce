# Data model

sku_pricing keeps one retailer/SKU row with optional standard cost, monotonically increasing version and rules keyed by channel. Composite foreign keys, forced row security and the shared operations journal guard changes. Each channel rule can contain an override, basis points, start and end UTC instants. Intervals are [start, end). A zero amount is distinct from null. Costs for bundles are derived. Historical sales retain recorded cents.
