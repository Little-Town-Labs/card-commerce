# Parallel validation and coordinated rollback

This is a rehearsal guide. The local app uses fictional observations and has
no cutover control. Cart.com, Shopify and Lightspeed remain the real systems
of record. A successful local comparison cannot establish that the store
is ready or authorize a change.

## Exercise the local comparison

Open **Pilot** as the owner and choose the location. The app uses the
retailer's current time zone. It evaluates the 30 complete calendar days
ending yesterday. The current partial day is excluded. Choose a business day
and record a separate dated reference for each source. Values must come from
independently prepared test records. Do not copy store reports into the source
fields to manufacture a match. Use an explicit zero for a known quiet day.

The following source assignments are assumptions for this exercise. Verify
the real mapping and remove mirrored sales before the production pilot.

| Source | Included orders and payments | Closing count |
|---|---|---|
| Cart.com | Amazon, eBay and Walmart combined | Each physical SKU, including zero balances |
| Shopify | Direct web orders for store shipping or pickup | No duplicate stock observation |
| Lightspeed | Counter sales including synchronized offline tickets | No duplicate stock observation |

Count posted orders, including those later returned. Record the day's
captures less refunds and the net tax on sales less reversals. Enter signed
USD amounts. Pending and declined attempts never count as receipts. A later
settlement or cancellation belongs on the day it posted. The supporting
[report](local-reports.md) uses these same definitions.

For Cart.com download the blank count sheet. Fill in the missing quantities
on a synthetic copy. Paste an array like the following in **Closing stock**.

```json
[{"code":"TEST-PACK","quantity":4},{"code":"TEST-BOX","quantity":0}]
```

Include each code once. Use `[]` only when the location has no physical
catalog for that day. Up to 10,000 codes fit the comparison format. This
one endpoint accepts up to 1 MiB of compact JSON. Stock is reconstructed
from posted signed movements and matched to the stable SKU and current
code. The demo has no historical code alias directory. Investigate renames
and any changed identity against the independent source records. Never
substitute a different SKU to make the total agree.

An older counter receipt with no payment journal leaves the Lightspeed
comparison **Unresolved** even if its reported figures agree. Check the
original receipt in the owner's export. A zero observation, a new reference
or the passage of 30 days cannot establish payment. The historical gap
remains in the blocker list for this location.

Open **30-day review**. Inspect every missing, different, unresolved or stale row. Choose
a day to see its local numbers and discrepancies. Correct an observation
under a new source reference. The old one stays in history. A repeated
reference cannot make an older entry current again. A time zone change or
late event can change the result. Revisit the whole period. Open registers,
disputed listings, payment issues and unfulfilled orders need separate
disposition. An empty period cannot prove representative operation.

## Exercise a local boundary

1. Under **Rollback**, create a checkpoint for the selected location. The
   owner and four journal positions are recorded. The checkpoint refuses
   an unexplained difference between stock and its ledger.
2. In the same fictional retailer record a sale and partial return. For a
   shipping exercise, prepare and ship a test order as separate actions.
3. Run **Rehearse rollback**. Inspect the operation IDs, individual journal
   effects, quantities and amounts. Compare them to **Reports** and a fresh
   **Export records** file. Sequence gaps can represent other locations.
4. Add an event such as shipment of a prepared parcel. Reopen Pilot and
   check that the old result is stale. Rehearse from the original checkpoint
   again to cover the additional event. A change of time zone requires a
   new checkpoint. If any comparison fails, retain the evidence and stop.
5. The export includes `pilot_comparisons`, `pilot_checkpoints` and
   `pilot_rehearsals`, including superseded results. Test cases use isolated
   physical, sale, payment and fulfillment journals. This reconstruction
   leaves live records untouched and does not restore a vendor system.

## Prepare an actual pilot separately

Use the [blank store worksheet](pilot-worksheet.md) to record unresolved
equipment questions, staff practice and independent close references.
Before transferring any real data, obtain owner-approved environments,
provider scopes, access controls, retention limits and recovery objectives.
Qualify the real tax rules, seller permissions, channel allocations,
checkout hardware, supported offline payments, printer, scanner, carrier,
returns and customer communication procedures. Confirm the Lightspeed
edition and reader model. Determine the real source of each exported field,
its time zone, event ID, currency, settlement timing and replay method.
The [opening import](local-imports.md) is a small demonstration of new goods.
Real opening stock, historical orders, tax, outstanding balances, existing
listing IDs and returns all need independently tested mappings.

Assign the following people before starting and name an alternate for each.

| Owner | Evidence to retain within the approved store environment |
|---|---|
| Store operations | Physical inventory, register close, pending offline tickets, pickup and shipment obligations |
| Channel operator | Listing identities, available quantities, order IDs, transfer offsets, retries and cancellations |
| Finance | Tax basis, register and processor reconciliation, refunds, fees, disputes, settlement timing |
| Technical lead | Verified backup restore, clocks, event boundaries, access changes, tested forward and reverse mappings |
| Retailer owner | Accepted staff drills, stop criteria, authorized time window and decision record |

Operate the incumbents normally for at least 30 consecutive reconciled
days. The candidate receives approved read-only copies and simulates
business effects in isolation. Block all outbound customer messages,
listings, orders, financial actions, labels and shipments from the shadow
system. Compare at every local close. Match SKU, location and external
order lines individually before comparing totals. Keep corrections,
explanations, signed daily controls and actual processor records.
A gap or unresolved difference breaks the qualifying sequence.
Exercise real volume and outages under agreed test conditions.

## One coordinated switch

Proceed only after all owners have supplied their evidence and the retailer
owner explicitly authorizes a single cutover and rollback window. Use the
approved store production procedure. The steps below describe what it must
cover. No step is executed by this demo.

1. Freeze sales and inventory writers together. Put ordering on hold and
   protect marketplace exposure. Sync every register, reconcile physical
   drawers and include outstanding offline authorizations. An unreachable
   device or an unknown listing state stops the switch.
2. Capture dated read-only exports, restorable backups, last accepted event
   IDs, watermarks and all pending work for each system. Record physical and
   held stock, unpaid orders, unshipped items, pickup holds, refunds, pending
   notifications and late events by source. Keep original identifiers.
3. In a closed candidate, apply the final reviewed differences once using
   those IDs. Recheck all daily controls, listing quantities, current orders
   and real tender/settlement balances. A mismatch or a failed restore drill
   means stay with or restore the incumbent set.
4. Disable the old writers as a coordinated group. Confirm no old worker or
   device can resume in the background. Assign exactly one new writer per
   channel and payment path. Validate routing and monitor a controlled first
   order through fulfillment. If any system cannot transition, keep intake
   paused and invoke the approved rollback decision.
5. Monitor late acknowledgments and the first real settlement. Keep incumbent
   access and protected recovery copies through the agreed observation
   window. Retirement is a separate decision.

## If a switch has to be reversed

Stop on a stock or payment mismatch, a lost event boundary, duplicate
writers, unreconciled register activity or a failed provider handoff.
The store lead freezes intake and the technical lead disconnects new
writers. Account for registers and orders still in transit. Preserve
both checkpoints, the candidate journals and a new end boundary.

Construct a replay register for **every** operation between the boundaries.
Include the original operation ID, source and destination identity, status
observed at the provider, amount or units, reversal link and responsible
reviewer. For each effect decide whether it is already reflected, missing,
rejected or unknown. Never infer success from a queued job.

| Effect | Rollback treatment |
|---|---|
| Stock change, transfer, opening or return | Compare physical units and holds, account for both transfer legs and the original bundle recipe. Transfer only a confirmed missing delta. |
| Order, payment, refund or pending card | Match the external order, processor event and settlement. Carry the accounting record. Never recharge or re-refund to recreate history. Escalate uncertain outcomes to finance. |
| Label, shipment or pickup | Carry parcel, tracking and customer handoff status. Do not send another box, duplicate a pickup or buy another label. |
| Marketplace change | Read the actual listing, reconcile cancellations, unresolved orders and acknowledgments. Map each seller SKU to the old writer before re-enabling it. |
| Customer notification | Record what the recipient was already sent. Preserve confirmation IDs and suppress duplicate delivery. |

Restore and verify the incumbent set in isolation using approved mechanisms.
Reconcile the replay register, complete physical counts, check each tender
and order line, and compare outstanding work with both end boundaries.
Leave any unknown outcome stopped for independent review. Resume Cart.com,
Shopify and Lightspeed together only under the approved recovery authority,
with one writer for each responsibility. Observe through settlement, preserve
the incident record and requalify any changed assumptions before another
attempt.

## Sample screens

[Daily comparison](screenshots/pilot.png) ·
[Phone layout](screenshots/pilot-mobile.png) ·
[Rollback after a fictional sale and return](screenshots/rehearsal-mobile.png)
