# Design decision

Reuse payment and order events instead of inferring receipts from the latest order status. Attribute refunds to the day they occurred and preserve their channel. Use exact integer arithmetic for cross-order totals. One JSON document avoids spreadsheet formula interpretation and preserves child identities. Exports are synthetic and sized for local use. Real streaming, retention controls and production reconciliation remain qualification work. In the local application, all stock and sales writers take the transaction's tenant lock. An owner export reads allowlisted datasets under that same lock and decision time. Ordinary reports use a repeatable read. Test both fall-back hours as well as the adjacent exclusive boundary and a delayed register settlement.

Review basis includes the independent R01 design checks, [pilot boundaries](../../docs/roadmap.md) and feature acceptance examples.
