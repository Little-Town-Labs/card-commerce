# Local HTTP contract

POST /api/demo/session chooses a synthetic profile. GET /api/workspace returns the session, permitted stores, locations and scoped data. POST /api/session/switch checks membership. POST /api/retailers creates a retailer, owner and first location in one transaction. PATCH /api/retailer edits settings. POST and PATCH /api/locations maintain location names. POST /api/invitations issues a one-use local code. POST /api/invitations/accept redeems it. PATCH /api/members/:id changes a role or disables the member. POST /api/session/end signs out.

JSON input. Session cookie and same-origin requests only. Reject malformed inputs, missing sessions, disallowed roles, unavailable resources and conflicting state with 400, 401, 403, 404 and 409 respectively. Respond to server faults with a safe message, never SQL. No live external calls.
