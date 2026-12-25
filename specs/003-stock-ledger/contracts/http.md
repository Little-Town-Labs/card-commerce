# Local HTTP contract

POST /api/stock receives a positive amount, sets a counted total with reason or transfers to a distinct destination. POST /api/holds reserves an items array for 15 minutes. POST /api/holds/:id/release releases a current hold owned by the actor. GET /api/workspace returns stock, history, own holds and expiry. GET /api/reconciliation reports differences. Inventory writes carry an Idempotency-Key UUID unique within the retailer. Return the stored result on equal replay by the same actor, otherwise reject reuse.

JSON input. Session cookie and same-origin requests only. Reject malformed inputs, missing sessions, disallowed roles, unavailable resources and conflicting state with 400, 401, 403, 404 and 409 respectively. Respond to server faults with a safe message, never SQL. No live external calls.
