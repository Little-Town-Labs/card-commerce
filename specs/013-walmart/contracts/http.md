# Local HTTP contract

POST /api/channels/preview and /listings with marketplace walmart require a node, test GTIN and product type. /decisions accepts multiple queued Walmart listing jobs in one submission and a separate verification per job with observed quantity. /events accepts seller order and line references. The local acknowledgment and shipment examples include the node.

JSON input. Staff requests require a session cookie. Public shop and device requests use their documented narrower routes. State changes require same-origin requests. Reject malformed inputs, missing sessions, disallowed roles, unavailable resources and conflicting state with 400, 401, 403, 404 and 409 respectively. Respond to server faults with a safe message, never SQL. No live external calls.
