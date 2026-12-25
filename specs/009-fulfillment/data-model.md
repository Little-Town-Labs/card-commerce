# Data model

Per line, ordered equals unprepared plus staged plus delivered plus canceled. Returned quantity cannot exceed delivered quantity. Each preparation, shipment, pickup or cancellation records method, lines, actor, timestamp, operation and optional fictional tracking. A cancellation records the matching payment event and aggregated stock movements. Issued orders reserve no extra quantity on top of the sale.
