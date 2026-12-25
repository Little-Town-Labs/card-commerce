# Local HTTP contract

Use POST /api/channels/preview and /listings with marketplace ebay, seller SKU, quantity and a fixed-price profile. Show distinct inventoryItem and offer objects. Submit and verify separately through /decisions. Use /events with marketplace ebay and original order and line references. The shipment example identifies sold items and tracking. This is an internal contract, not a public eBay endpoint.

JSON input. Staff requests require a session cookie. Public shop and device requests use their documented narrower routes. State changes require same-origin requests. Reject malformed inputs, missing sessions, disallowed roles, unavailable resources and conflicting state with 400, 401, 403, 404 and 409 respectively. Respond to server faults with a safe message, never SQL. No live external calls.
