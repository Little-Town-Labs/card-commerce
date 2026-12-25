# Local HTTP contract

GET /api/pricing returns effective prices, costs and versions to management. POST /api/pricing with Idempotency-Key, skuId, version, channel, optional unit cost, override, promotion rate and bounds checks the current version and replaces the rule for that channel. GET /api/workspace includes effective counter prices. POST /api/sales must compare the displayed unit amounts for a confirmed basket before debit. The old test-only request may omit a quote and uses current prices.

JSON input. Staff requests require a session cookie. Public shop and device requests use their documented narrower routes. State changes require same-origin requests. Reject malformed inputs, missing sessions, disallowed roles, unavailable resources and conflicting state with 400, 401, 403, 404 and 409 respectively. Respond to server faults with a safe message, never SQL. No live external calls.
