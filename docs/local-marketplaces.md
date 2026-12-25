# Try marketplace sales locally

Start the [local demo](../README.md) and use an owner or manager profile.
The screens use in-process simulations and a local database. They do not
read a seller account or publish an offer. Use only invented product, policy,
seller, order and shipping references. Check the [qualification notes](marketplaces.md)
before considering any real integration.

## List a bundle

1. In Northstar Cards at Main store, open **Marketplaces** and choose eBay.
   Choose **New listing**, filter for `NS-RIFT-3` and enter four.
2. Leave the example policies in place. Choose **Preview listing**.
   The [phone view](screenshots/listing-mobile.png) shows four offers at
   $12.49 apiece and 12 packs to hold. Inspect **Example payload**.
   Preview leaves inventory untouched.
3. Choose **Queue update**. Check Inventory. Available `ARC-RFT-PK` stock
   has fallen by 12 but the count on the shelf is unchanged. The shop,
   register and all other offers use the remaining capacity.
4. Open **Outbox** and the queued update. Choose **Simulate submission**.
   Reopen it and enter four as the observed quantity. **Verify result**
   confirms the simulated offer. Check [Listings](screenshots/marketplaces.png)
   for the verified quantity and the held quantity.

A location, marketplace, internal SKU and seller SKU identify one mapping.
Keep those identifiers stable. To change other channel details, queue zero,
verify the withdrawal, then edit. An item with a lower target holds the
previous quantity until verified. A larger target immediately holds the
increase. An updated channel price appears next to the verified price.
Queue and verify a new request to apply it.

| Simulator | What to try |
|---|---|
| eBay | Inspect the separate inventory item and fixed-price offer. The example excludes auctions. |
| Amazon | Supply a sample ten-character ASIN and product type. Inspect the offer-only example. A later issue can still be recorded after acceptance for processing. |
| Walmart | Queue two products with different sample GTINs such as `99900000000014` and `99900000000021`. In Outbox choose **Create feed**. Verify one item with the displayed node and reject the other. Compare feed references before and after retrying the rejected item. |

## Handle an order

In **Inbox** choose **Test event**. Give a paid order a fictional order
reference and event ID, select quantities and enter test tax and shipping.
The form uses the verified price and revision. A purchase can include several
lines from the same node. The simulator records one test marketplace payment
and decreases both the physical count and the verified listing quantity.
The same external order under a different event ID has no second effect.
A conflicting reference stays visible for review.

Look up the order reference in **Orders**. Prepare and ship one or more
items with a test carrier and tracking number. The store ships the goods.
Updates appear in Outbox. Submit and verify the acknowledgment before the
shipment. Later updates follow the same order. A return uses the original
price, components and tax. A refund and any returned stock do not republish
a listing.

## Recover a delayed event

| Situation | Staff action |
|---|---|
| Connection failed | Open the same update, retry and check History. A new listing is unnecessary. |
| Listing rejected | Retry the same proposal or discard the rejected revision to keep the previous offer. |
| Quantity mismatch | Check the simulated offer and location. Recheck the observed count. Stock stays held through the discrepancy. |
| Unmapped or stale purchase | Confirm the correct original mapping and revision. Retry the waiting event. The simulator leaves unresolved discrepancies visible. It cannot fix outside records. |
| Sale while a revision is pending | Check that the previous offer stayed in effect. In Outbox confirm the previous quantity only if the proposed change failed. Retry the sale in Inbox. Submit any remaining change afresh. |
| Cancellation before sale | Record the purchase with the same order number and a distinct event ID. Retry the cancellation before shipping. The remaining unshipped order is refunded once, including the shipping fee if nothing shipped. |
| Cancellation after shipment | Review the exception in Inbox. Handle returns against the shipped lines in Orders. |
| A canceled order will not fit back into inventory | Review the physical counts and correct them with a recorded reason when necessary. The cancellation waits and blocks shipment. Retry after all the original components fit. |

For a disputed price or quantity, keep the original order and event IDs.
A new message with the same order number cannot replace an unresolved
purchase. Reconcile any pending listing change, then choose **Retry event**
on the original purchase. If the issue remains and you can establish that
no test sale occurred, reopen that event, tick the verification box and type
the original order reference. **Confirm no test sale** permanently excludes
the simulated purchase and preserves its history. This action will fail if
the purchase now matches a verified offer. It cannot free any units by
itself. Verify a separate listing change to withdraw units. Never use this
exercise to reconcile a real order.

Tests can be rerun on empty, temporary databases with `pnpm test channels ebay amazon walmart`.
Use `pnpm build` followed by `pnpm e2e channels.spec.ts` for both browser sizes.
Keep the original systems active through an authorized parallel pilot.
