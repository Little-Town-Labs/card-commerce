# Local HTTP contract

POST /api/channels/preview and /listings with marketplace amazon accept the existing product profile. Return a proposed offer-only document. Use /decisions to simulate a processing outcome, item issue, verified state or retry. /events accepts internal order and item references. The sample shipping draft retains the linked line. No Amazon request is sent.

JSON input. Staff requests require a session cookie. Public shop and device requests use their documented narrower routes. State changes require same-origin requests. Reject malformed inputs, missing sessions, disallowed roles, unavailable resources and conflicting state with 400, 401, 403, 404 and 409 respectively. Respond to server faults with a safe message, never SQL. No live external calls.
