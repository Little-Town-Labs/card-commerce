# Local HTTP contract

POST /api/products accepts product and first variant. POST /api/products/:id/variants adds a configuration. PATCH /api/skus/:id updates its metadata and price. GET /api/workspace?locationId=... includes all pilot SKUs and metadata. Search and scanner matching operate on the active retailer snapshot.

JSON input. Session cookie and same-origin requests only. Reject malformed inputs, missing sessions, disallowed roles, unavailable resources and conflicting state with 400, 401, 403, 404 and 409 respectively. Respond to server faults with a safe message, never SQL. No live external calls.
