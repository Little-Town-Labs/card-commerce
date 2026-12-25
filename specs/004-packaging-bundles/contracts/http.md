# Local HTTP contract

POST /api/packaging adds a parent-child definition. POST /api/openings consumes intact parents. POST /api/bundles creates a virtual SKU and recipe. POST /api/sales consumes a direct basket or a matching active hold. GET /api/workspace includes definitions, recipes, derived availability and test receipts. All stock actions obey the feature 003 replay contract.

JSON input. Session cookie and same-origin requests only. Reject malformed inputs, missing sessions, disallowed roles, unavailable resources and conflicting state with 400, 401, 403, 404 and 409 respectively. Respond to server faults with a safe message, never SQL. No live external calls.
