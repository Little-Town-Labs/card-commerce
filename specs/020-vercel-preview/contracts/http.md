# Preview HTTP contract

Use the original `/api/*` paths on the generated HTTPS deployment host.
Refuse conflicting or missing deployment settings and production before
accessing commerce data. Deny other hosts. Keep API responses uncacheable
and errors free of internal details. Preserve original query parameters
including duplicate keys. Forward raw bodies once. Writes require a matching
HTTPS Origin, JSON and `x-card-action: 1`. Keep the 64 KiB limit and the
1 MiB comparison exception. Deny cross-origin requests.

- GET /api/health reports preview readiness after installation checks.
- POST /api/demo/session cannot authenticate any profile in preview.
- POST /api/invitations/accept takes one code, for operator or staff.
  A successful request consumes it and sets a Secure, HttpOnly, host-only,
  Strict cookie. An expired, used or foreign code cannot create a session.
- GET /api/workspace requires a current session and membership. Switches
  rotate access. POST /api/session/end invalidates it and clears the cookie.
- Existing storefront, reports and till routes keep their role, guest and
  retry contracts. POST /api/reports/export delivers the same JSON snapshot
  with bounded writes and abort handling. Never cache responses in the worker.

A private landing page shows manual entry and test-only context. The
loopback server retains the separate local demo cookie and sample picker.
Vercel Authentication must guard everything including static assets and the
guest storefront before the first preview.
