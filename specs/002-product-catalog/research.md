# Design decision

Exact cents avoid rounding across line totals. A scan of 0001 must never match SKU 1. A normalized lookup namespace prevents ambiguity across SKU and barcode fields under concurrent creation. A local SVG illustration set supports a useful first experience without external files or trademark assets.

Review basis includes the independent R01 design checks, [pilot boundaries](../../docs/roadmap.md) and feature acceptance examples.
