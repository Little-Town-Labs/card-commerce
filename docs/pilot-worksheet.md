# Store pilot worksheet

Use this blank worksheet during a walk-through with the manager, a cashier
and the person who packs orders. Keep a completed copy in the store's
approved system. Use only fictional merchandise and transactions in this
app. Leave account details, device serial numbers, access codes, payment
data and customer records out of this worksheet.

## Confirm the equipment and source systems

| Item | Known now | Confirm with the store |
|---|---|---|
| Inventory and marketplace listings | Cart.com | Product edition, export formats, location keys, external SKU and listing identifiers, which events are mirrored |
| Website | Shopify | Store and pickup locations, variant keys, incomplete checkouts, unfulfilled orders, discounts, refunds and gift balances |
| Register | Lightspeed | Exact product and edition, operating system, browser or app, original order IDs, receipts and shift exports |
| Card payments | Lightspeed named at checkout | Processor, reader model and firmware, ownership, replacement-app compatibility, supported offline behavior and risk limits |
| Cash and receipts | Unknown models | Drawer, printer, connection to register, refund procedure and cash counts |
| Products | Sealed goods and accessories first | Scanner interface, barcode formats, case quantities, pack and bundle recipes, duplicate identifiers |
| Fulfillment | US store ships and offers pickup | Carriers, shipping services, handoff checks, cancellation deadline and who releases reservations |

For each line record a role, date, observed result and an evidence reference.
Use **Unknown** until a responsible person confirms the answer. An edition
or brand alone cannot establish device compatibility.

## Run a staff practice session

First rehearse [one trading day](trading-day.md) locally. Repeat the
following on separately approved test equipment before relying on the
behavior in the store. Choose a representative workload with staff.

| Staff task | What to verify | Result or open issue |
|---|---|---|
| Open one case and one box | Count intact packages and loose units independently. Inspect availability of a bundle sharing those packs. | |
| Scan, sell and retry a ticket | Check the price, tax, change and receipt. A second submission must leave one sale. Measure lookup p95 against the 300 ms target. | |
| Lose connectivity and restart | Previously issued stock stays exclusive. Cash tickets survive the restart and synchronize once. Count the drawer and verify unused stock after close. | |
| Try an offline test card | Use only a provider-supported test procedure. Check limits, deferred decline, recovery and final settlement. Leave card acceptance offline disabled until verified. | |
| Sell the last available pack twice | Only one competing channel gets the unit. Check the losing buyer's result and the next listing quantity. | |
| Pack a partial order and cancel the remainder | Compare packed, shipped, canceled, restocked and refunded units with the original receipt and tracking. | |
| Collect a website pickup | Verify the correct order, operator and handoff. A second attempt must leave the same stock. | |
| Close and reopen the day | Compare orders, tax, refunds, actual tenders, unsettled payments, holds and closing units by SKU and location. Explain every discrepancy. | |

Keep failed trials alongside any successful retests. A simulated decline
or network loss on a developer machine cannot qualify a reader or prove
that a real ticket settled.

## Record each parallel close

Preserve the following for each business date, location and time zone.
Use a separate line per source and record source timestamps and the last
event included. Keep supporting records in the approved store environment.

| Field | Record |
|---|---|
| Date, location, source, reviewer, independent reference | |
| Order IDs and counts, returned quantities, late or duplicate events | |
| Captures, refunds, net tax, drawer variance and settlement timing | |
| Physical count and reservations by SKU, outstanding deliveries and pickups | |
| Difference, cause, corrective entry, owner and retest result | |
| Day reconciled, current consecutive day count, reason for any restart | |

Follow the [parallel testing and rollback guide](parallel-pilot.md). A
missing day or unresolved difference breaks the qualifying run. Keep
Cart.com, Shopify and Lightspeed active until the required 30 consecutive
days, staff checks, recovery rehearsal and explicit owner decision support
a single coordinated switch. The worksheet cannot authorize that switch.
