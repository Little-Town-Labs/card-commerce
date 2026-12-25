# Local HTTP contract

POST /api/sales accepts existing test baskets or confirmed amounts and a synthetic cash or card tender. Store the disposition of declines without posting stock. POST /api/checkout-settings sets illustrative tax for owners. GET /api/orders?locationId=… lists scoped results. POST /api/orders/:id/returns with order lines, reason and restock flag refunds eligible quantities. Use the Idempotency-Key header for financial commands. Separate management-only cost access.

JSON input. Staff requests require a session cookie. Public shop and device requests use their documented narrower routes. State changes require same-origin requests. Reject malformed inputs, missing sessions, disallowed roles, unavailable resources and conflicting state with 400, 401, 403, 404 and 409 respectively. Respond to server faults with a safe message, never SQL. No live external calls.
