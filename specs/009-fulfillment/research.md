# Design decision

R01 notes that overlapping kit components need one movement per operation and SKU. Cancel only remaining items, using their original components and unit amounts. Refund the delivery fee once on full pre-dispatch cancellation. Handovers have no stock posting. Serialize cancellation, preparation, handover and returns to avoid over-service and over-refund.

Review basis includes the independent R01 design checks, [pilot boundaries](../../docs/roadmap.md) and feature acceptance examples.
