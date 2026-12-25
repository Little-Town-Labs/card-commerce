# Local HTTP contract

GET /api/channels?locationId=… returns only manager-visible listing, reconciliation and work data. POST /api/channels/preview validates a candidate without writes. POST /api/channels/listings queues a proposal with the expected version and unit price. POST /api/channels/decisions advances one or several jobs with expected versions. POST /api/channels/events records one normalized purchase or full cancellation. POST /api/channels/events/:id/retry retries an unresolved event. Every write uses an Idempotency-Key. A rejected envelope has no business effects. A recognized event awaiting reconciliation returns an explicit exception with a reason. Incoming events have a marketplace, location, immutable event ID and external order number. Paid events carry unique external SKU and line references, verified offer revision, units, confirmed unit price, test tax rate and shipping cents. A cancellation is full, before shipment only. Decline unsupported external schemas. Reject an event ID reused with different content. A payment against the prior version while a change is outstanding opens a dispute. To resolve, explicitly attest in simulation that the prior offer was retained, reprocess the purchase and submit any further change afresh. Do not mix multiple nodes for one purchase.

JSON input. Staff requests require a session cookie. Public shop and device requests use their documented narrower routes. State changes require same-origin requests. Reject malformed inputs, missing sessions, disallowed roles, unavailable resources and conflicting state with 400, 401, 403, 404 and 409 respectively. Respond to server faults with a safe message, never SQL. No live external calls.

## Reconciliation of waiting events (FR-003 to FR-005)

A waiting purchase claims its original marketplace order reference. Matching
copies have no effect. Changed copies conflict. A cancellation by itself
does not claim a purchase. A verified revision with a pending change
remains protected during price or quantity disputes. If the original stock
cannot fit a reversal, queue the cancellation and prevent shipping.

The retry body includes `locationId`. A failed retry may return
`reviewable: true` on a still-unreconciled simulated purchase. An authorized
operator who established that no test sale occurred can then send a fresh
request to the same endpoint with `confirmNoSale` equal to the original
order reference. Reinspect the purchase at the time of the request. Reject
if now valid or still disputing a previous allocation. Otherwise audit it
as `excluded`, retaining the reference. No stock movement or order is
created by this acknowledgment. Later releases require a fresh listing
revision with its own verification.
