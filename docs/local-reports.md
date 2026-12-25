# Check a register day

Use synthetic stores on loopback. The owner and managers can open **Reports**.
Choose the store location in the top bar. Each report covers the selected
dates, including their first and last days, in the retailer time zone. Use
**By channel** to check one channel or **By day** to find a day with
activity. Expand a row for the breakdown. The right-hand summary covers
the whole period. On a narrow screen it follows the rows.

## Follow the money

The operation posting date ties the line items and related stock and payment
changes together. A ticket sold offline appears on the server posting day.
The original device time is also in the register ticket export. For an event
on a later day, use that later day to find its reversal or settlement.
Changing the retailer time zone changes which local day the report assigns
to past activity.

| Measure | Calculation |
|---|---|
| Gross merchandise | Original channel price before line discounts times units sold |
| Discounts | Reductions on the original sales |
| Returned or canceled | Merchandise taken back at the original discounted prices, without tax or shipping |
| Net merchandise | Gross less discounts and returned or canceled merchandise |
| Cost of goods sold | Recorded unit cost at sale times units sold, less original costs on restocked units |
| Gross margin | Net merchandise less cost of goods sold, before fees, shipping, tax and overhead |
| Sales with tax | Net merchandise plus net shipping and net tax |
| Net collected | Captures less refunds posted in the period |
| Offline submissions and declines | Payment attempts posted during the period, including attempts resolved later |

For example, a counter sale of two $4.99 packs with $1.25 cost each and
no tax records $9.98 in sales and $7.48 in gross margin. If a customer
returns one to stock the next day, that second day's net merchandise
decreases by $4.99 and cost decreases by $1.25. A damaged pack that stays
out of stock has no cost reduction. The original sale keeps its original
cost even if the store now buys packs for a different price.

A declined authorization with no sale cannot increase sales or collections.
A delivered offline ticket can contribute to sales before cash or card
settlement. Compare the order's payment history with the posted totals.
A test replacement cash payment counts once. A full cancellation before
shipment can refund shipping. Partial fulfillment does not multiply a
payment. No test payment represents a provider settlement.

### Older receipts without payment details

**Incomplete payment history** identifies counter receipts saved before the
local app tracked tenders. Read each day's count and face value separately.
The stock movement still counts. Only recorded journal entries contribute
to sales and collected payments. Affected periods have unknown margin.
Use the original receipt and an independent payment record to investigate.
Never enter a second sale to recreate a tender. **Pilot** flags the
affected Lightspeed day even when the reported payments agree.

## Inventory valuation

**Stock value** always uses current quantities, including reserved units.
Physical packaging counts until opened. Virtual offers have no separate
asset value. A missing sale cost makes affected margin unavailable. The
stock report shows the known subtotal and an explicit count of units for
which cost is unknown. Zero cost is a known value.

## Take a copy

The owner can choose **Export records** then **Download JSON**. Every export
covers one retailer, all locations and all dates. Check `format`, `retailerId`,
`generatedAt`, `currency` and `counts` against the arrays under `datasets`.
The file uses `card-commerce/v1`. Treat identifiers as opaque values.
Integer USD cents and larger journal positions can appear as decimal strings.
Do not load them through a floating point spreadsheet conversion.

- `catalog`, `packaging`, `components`, `prices`, `tax` and `stock` describe
  products, recipes, costs, store test tax and the physical position.
- `operations`, `movements`, `holds` and `hold_lines` preserve posting
  information. Join an event's `operation_id` to `operations.id`.
- For journaled sales, join `sales.id` to `order_records.id` to find original
  costs, recipes, fictional customers and delivery references. A receipt
  with `checkout` set to `null` predates the journals and has no such order
  record. Order, payment and fulfillment events are separate histories.
- `register_shifts` records the initial float as `opening_cents`. While a
  shift is open, `expected_cents` and `counted_cents` are null. At closing,
  subtract expected cash from counted cash to get the drawer variance.
- Register, store, marketplace, location and staff records preserve the
  business references needed to read these histories. No access sessions,
  invitation or recovery codes, guest proof, device digest or raw operation
  body is exported.

Each file comes from one database snapshot. An audit entry records generation.
If the browser loses the reply, a fresh request produces a fresh snapshot.
Store downloads locally and privately. This portable data file does not
restore a database, authenticate a register or replace a tested backup.

![Local reconciliation of four counter and three marketplace orders](screenshots/reports.png)

The same [report at phone size](screenshots/reports-mobile.png) used 7
fictional purchases. Net merchandise of $197.87 plus $16.50 of shipping
and $14.49 of tax gave $228.86 collected. Orders and amounts may differ in
your local store. The sample is from a separate disposable database.

A committed opening batch also exports its reviewed observations and
[original source links](local-imports.md). A preview or uncommitted review
does not create a committed batch.

The file also includes the [pilot comparison history, checkpoints and
rollback attempts](parallel-pilot.md) and the [test subscription](local-setup.md)
invoices and events. The latter are separate from merchandise receipts and
never contribute to store revenue.
