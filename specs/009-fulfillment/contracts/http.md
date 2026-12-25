# Local HTTP contract

GET /api/orders?locationId=… includes the fulfillment queue for authorized users. POST /api/orders/:id/fulfillment accepts an action of prepare, ship, collect or cancel, exact line quantities, an Idempotency-Key, a reason for cancellation and carrier plus tracking for shipping. Reject wrong method, unauthorized roles, missing details and stale quantities. Staff and guest views show refreshed fulfillment history.

JSON input. Staff requests require a session cookie. Public shop and device requests use their documented narrower routes. State changes require same-origin requests. Reject malformed inputs, missing sessions, disallowed roles, unavailable resources and conflicting state with 400, 401, 403, 404 and 409 respectively. Respond to server faults with a safe message, never SQL. No live external calls.
