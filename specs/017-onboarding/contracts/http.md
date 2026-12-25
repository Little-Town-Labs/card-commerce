# Local HTTP contract

GET /api/setup?locationId=… returns the authenticated owner’s setup steps, test plan status, invoice history and expected version. POST /api/setup/subscription with the version, action, Idempotency-Key and action-specific inputs simulates activation, renewal, resolution or cancellation in that retailer. Reject unknown billing inputs. Keep export, register and data controls independent. Require locationId for the checklist, including store-specific sales and setup details. Subscription history is retailer-wide.

JSON input. Staff requests require a session cookie. Public shop and device requests use their documented narrower routes. State changes require same-origin requests. Reject malformed inputs, missing sessions, disallowed roles, unavailable resources and conflicting state with 400, 401, 403, 404 and 409 respectively. Respond to server faults with a safe message, never SQL. No live external calls.
