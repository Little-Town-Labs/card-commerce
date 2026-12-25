# Marketplace qualification notes

Reviewed on 2026-12-24 for planning US seller-fulfilled orders. All adapter
examples in this project use invented product references. They do not assert
that the pilot has a seller account, permissions, matching products, compliant
assets or valid marketplace categories.

## eBay

The [offer publication fields](https://developer.ebay.com/api-docs/sell/static/inventory/publishing-offers.html)
separate the inventory item and offer. Keep merchant location, SKU, category,
condition, aspects, image references, fixed price, quantity and policy references
explicit. Creation of the offer alone is insufficient evidence that a buyer can
purchase it. The [Inventory API overview](https://developer.ebay.com/api-docs/sell/inventory/overview.html)
also describes inventory groups. The local adapter models one SKU per fixed-price
offer. Qualify multi-variation listing groups, existing listing identity,
category requirements and business policy opt-in before use. Keep auctions
separate. Rehearse [order retrieval](https://developer.ebay.com/develop/api/sell/fulfillment_api/order/getOrders)
and [line-level fulfillment](https://developer.ebay.com/api-docs/sell/static/orders/handling-unfulfilled-lineitems.html)
with a separately authorized test seller.

## Amazon

The [Listings Items API](https://developer-docs.amazon/sp-api/docs/listings-items-api)
uses product types and can accept an update for processing before later issues
appear. Keep submission, issues and listing verification distinct. An existing
catalog match needs identity and seller eligibility checks. Treat a local offer
mapping as a candidate. The [putListingsItem reference](https://developer-docs.amazon/sp-api/reference/putlistingsitem)
documents validation preview. A real preview would still require explicitly
authorized credentials and a request. Verify the product type definitions for
that seller and marketplace and check for existing attributes that a replacement
could remove. Review the [Orders API](https://developer-docs.amazon/sp-api/docs/orders-api)
for incremental order discovery, pagination and cancellations. Test any
[shipment confirmation](https://developer-docs.amazon/sp-api/lang-us/docs/confirm-the-shipment-status)
against the seller’s chosen fulfillment workflow.

## Walmart

The test GTIN check follows the [GS1 check digit calculation](https://ref.gs1.org/standards/genspecs/15.0.0/#page=465).
A valid check digit alone cannot establish that a product is registered.
The US [item setup guide](https://developer.walmart.com/us-marketplace/docs/create-a-new-item-full-item-setup)
describes the MP_ITEM feed and separate feed and item outcomes. Do not interpret
a processed feed as confirmation of every item. Qualify the current schema and
product type, identifier eligibility, item status and any exemption case. The
[inventory guide](https://developer.walmart.com/us-marketplace/docs/single-item-inventory-by-ship-node)
distinguishes quantities reported for a node from its available quantity. Inspect
both when reconciling. Confirm fulfillment node identity before updating stock.
The [order lifecycle](https://developer.walmart.com/us-marketplace/docs/order-management-api-overview)
includes acknowledgment and shipment. Correlate [shipping updates](https://developer.walmart.com/us-marketplace/docs/ship-an-order)
to the correct purchase order and lines.

## Before a real adapter runs

With owner-approved access, confirm the application and seller identities, scope,
token rotation, event verification, private data handling, feed limits, rate
limits and outage behavior. Confirm each carrier and refund mapping. Establish
a read-only inventory and order baseline, retain external listing identities and
review differences. Compare a replayed order and a delayed cancellation against
settlements. Verify that consumer-visible quantity agrees with the reserved
physical stock before publishing. Preserve the existing writer through the
parallel period and rehearse disabling it before the coordinated cutover.

The local outbox uses manual steps and scripted outcomes. It has no transport,
seller credentials or customer data. These exercises cannot substitute for
provider tests, commercial agreements or the 30-day pilot.
