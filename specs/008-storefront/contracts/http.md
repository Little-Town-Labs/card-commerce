# Local HTTP contract

GET and POST /api/storefront read and set owner configuration. GET /api/shops/:slug returns only public fields from enabled shops. POST /api/shops/:slug/checkout accepts selected merchandise, a confirmed quote, a fictional alias, test shipping destination or pickup choice and an operation ID header. GET /api/shops/:slug/orders/:id returns only one safe order summary with a matching guest proof. Guest requests need no staff cookies. No browser session is created for a shopper in administration.

JSON input. Staff requests require a session cookie. Public shop and device requests use their documented narrower routes. State changes require same-origin requests. Reject malformed inputs, missing sessions, disallowed roles, unavailable resources and conflicting state with 400, 401, 403, 404 and 409 respectively. Respond to server faults with a safe message, never SQL. No live external calls.
