# Rehearse an opening count

This tool creates new physical merchandise and opening balances. Use a new
demo retailer and fictional data. Leave Cart.com, Shopify and Lightspeed
in operation. Native vendor exports are outside the local file format.
It does not import accounts, customers, old orders, payments, tax settings,
costs, active listings or staff identities.

## Run the example

1. Choose an empty test retailer and select the receiving location.
   As its owner open **Imports**. Download **Sample file** or select
   **Use sample** to load the same rows into the editor.
2. Choose **Preview import**. The nine rows describe three SKUs. Prism
   booster boxes have two reported quantities. The Nimbus sleeve variants
   have separate physical balances. A preview changes no products or units.
3. In the example, use Shopify's five boxes and supply a fictional reason,
   such as a second person verifying five on the shelf. This example does
   not imply that any vendor is always authoritative.
4. Choose **Review opening stock**. Five boxes plus 20 mint sleeves and 15
   black sleeves give 40 units at this location. Choosing one of the two
   six-box observations instead gives 41 units. One source supplies both
   quantity and price for a SKU. Review does not change stock.
5. Check the location and total, then apply. Open **Committed batches** to
   compare the decisions with the original records. In **Reports**, use
   **Stock value** to check on-hand quantities. Record costs in **Pricing**
   when available. A price does not establish cost.

While a review or application is in progress the file and decision controls
stay locked. If the reply is lost, check the original location's committed
batches before starting over.

## Local JSON format

Use a UTF-8 array with 1 to 96 rows, up to 40 KiB for the file and its
normalized rows. Each row has only the fields below. The API accepts up
to 64 KiB for the request including decisions. Reduce the batch size if
needed and keep entire product families together.

| Field | Required value |
|---|---|
| `source` | Exactly `Cart.com`, `Shopify` or `Lightspeed` |
| `sourceId` | Fictional, stable source ID within that system. Up to 70 letters, digits and allowed punctuation as in the sample. Keep exact case. |
| `productKey` | Shared key for a new product. All its variants use the same name, collection and kind. |
| `code` | SKU for this variant. Use the same SKU across all three sources. |
| `barcode` | Code or JSON `null`. A barcode cannot duplicate a SKU or another barcode. |
| `name`, `collection`, `variant` | Nonempty labels of up to 90 characters. Use distinct variant names within a product. |
| `kind` | `pack`, `box`, `case`, `deck`, `sleeves` or `accessory` |
| `priceCents` | Whole USD cents between 0 and 99,999,999 |
| `quantity` | Whole physical units between 0 and 1,000,000 |

SKUs, barcodes and product keys accept up to 48 ASCII letters, digits,
periods, underscores, slashes and hyphens. They normalize to uppercase.
Use plain text for labels and reasons. The importer rejects embedded or
surrounding control characters, including tabs and line breaks inside a
field, and incomplete Unicode characters. Ordinary spaces around a valid
label are trimmed. Use fictional references only. Never paste secrets into any field.

## Respond to a discrepancy

| Situation | Action |
|---|---|
| Missing source, different price or count | Inspect each row. Choose a supplied source and record why it is the best observation. Never add several balances for the same unit. |
| Duplicate ID or repeated source row | Correct it at the source of the sample and run a new preview. |
| Conflicting product key, name, kind, collection, variant or barcode | Establish a single physical identity before proceeding. Separate unrelated merchandise. |
| Existing product, code or source link | Stop and review existing history. This tool only adds new products. It cannot replace or merge balances. |
| Stale review or failed application | Review the latest catalog and run a new preview. A failed transaction rolls back the products, balances and source links together. |
| Connection lost during apply | Check **Committed batches** at the original location first. Verify the ledger and source IDs. Repeating the confirmed input cannot add the stock a second time. |
| Wrong count discovered after apply | Count the physical goods again. Make a reasoned stock correction in Inventory. Keep the original records. |

A zero-count item has a catalog and source record with no stock movement.
The full owner export includes `import_batches` with decisions and source
observations, `import_products` with product keys, and `import_links` with
the original codes. Match the batch ID with the ledger operation ID.

## Before any real migration

Work with the store and each incumbent on approved mappings and access
outside this demo. Confirm the Cart.com and Lightspeed editions and the
authority for every location, catalog ID, variant, price and on-hand count.
Compare open orders, held stock, returns, refunds, marketplace identifiers,
unfulfilled pickups, gift balances, tax and settlement boundaries. Resolve
historical imports, multi-location transfers and outstanding obligations in
the approved migration procedure. Verify opening inventory against a
physical count and settled balances. Preserve a dated independent copy of
each source. This demonstration does not complete that qualification.

## Walkthrough images

![The three source quantities for the fictional booster box](screenshots/imports.png)

The [review at phone size](screenshots/import-review-mobile.png) shows which
observations supply the opening quantities and the matching unit prices.
