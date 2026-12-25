# Sell from the same shelf

Use a synthetic retailer to practice the workflows below. The register, storefront and
order screens share one inventory ledger. Everything on these screens is a local test.
No money moves, no shipping label is purchased and no message is sent. Never enter real
names, payment details, addresses or order numbers. Run a production build with
`pnpm start` before testing an outage. Use a fresh, persistent Chromium profile that
keeps site storage between launches. Keep the original hostname and port throughout.

## 1. Set prices

Choose **Pricing** and select the channel. As a manager or owner, choose a SKU,
set an optional price or promotion and save. Empty override means use the catalog price.
Promotions apply to the chosen price from the start time up to, but excluding, the end.
Amounts are whole US cents. Rounding is half up per unit. A missing cost means unknown.
A free item with an explicit cost of zero has a known cost. Bundle cost comes from its
components. Only management can inspect costs.

Under **Settings**, the owner can set a single synthetic tax rate. It is a test input
and does not determine what a customer owes in a particular jurisdiction. The web
shipping fee is independent of the merchandise tax calculation.

## 2. Compare the two register paths

**Register** lets staff scan a code, press Enter, check quantities and choose
**Checkout**. Confirm the current total. Try a declined test card, then cash and
verify change and the receipt. If price or availability changed, reload the current
basket and review the new total before selling. A lost response puts the original
tender and request in **Resume checkout**. Keep this browser profile and return to
the same retailer, operator and location. Choose **Check the original sale**.
This checks the original operation even after closing its dialog or reloading.
The browser needs local storage and Web Locks for online checkout.

Choose **Open register** while connected for a shift with a cash drawer and an offline
stock limit. Issue three packs to the device. Inventory elsewhere immediately has
three fewer available packs. Bundles using those packs draw on the same quantity.
The register takes a snapshot of its issued offers, prices and test tax for the shift.
Do not change the computer clock or change staff during an open shift.

1. Wait for **Offline reload ready**. Use the browser's network controls to emulate
   an outage. Add two packs, pay with test cash and print the sample receipt if needed.
2. Reload the register while offline. Confirm one pack remains and one sale is unsent.
   A second tab cannot spend those same two packs again.
3. Restore the connection. Keep the original operator and retailer selected until the
   unsent count reaches zero. Verify each receipt under **Orders**.
4. Count cash and close the shift. Unused allocation returns only on acknowledged
   close. Check the expected amount, count and variance.

Offline card simulation is off by default. Only a manager or owner can enable it
when opening. The local UI caps pending sample transactions at $50 each, $100 total
and three attempts. A manager can approve or decline a pending payment in **Orders**.
A decline leaves the items sold and money outstanding. Use the replacement cash
action to reconcile that balance before closing. These figures and actions are test
fixtures. Real offline cards require supported hardware, processor terms and approved
risk limits. The owner identified Lightspeed at checkout. Edition, reader, drawer,
printer and payment agreement still need on-site confirmation.

### Recover an interrupted shift

- If opening lost its response, return to **Register** in the original browser and use
  **Resume opening**. If the shift is active use **Resume shift**. A retry uses the
  original request and device proof.
- If a sale or close is queued, reopen `/till` in the same profile. Restore the local
  server and connectivity. Give the device time to replay its journal in order.
  Check stock, pending tenders, receipt count and drawer status before moving on.
- A denied session or rejected device locks sales. If an invited cashier's local
  session expires, the owner can select that active member in **Team** and choose
  **Issue return code**. In the original staff profile choose **Use a local
  invitation code** and enter the return code within 15 minutes. Restore the
  same membership, resume the shift and sync. A newer code replaces an unused
  one. Disabled staff cannot use return codes. Reconcile outstanding activity
  manually if authorization cannot be restored. New sales stay blocked.
- Keep the browser profile and database together. Clearing site data, private
  browsing, changing host or port, or losing the device can strand an allocation.
  Hold affected inventory for manual reconciliation if the journal is lost.
  There is no remote override to reissue unaccounted units.
- The browser uses IndexedDB for the journal and caches the till shell. The command
  line SQLite harness exercises the same sale rules across process restarts.
  Browser emulation cannot establish reliability of a retail tablet or reader.

## 3. Buy and fulfill a web order

Open [Northstar Cards](http://127.0.0.1:3410/shop/northstar) in a second browser
profile. Or use **Storefront** to select a location, products, shop address and
theme, enable the local preview, save and follow **Open shop**. Only curated offers
appear. Use the built-in buyer and destination choices.

1. Buy two packs for US shipping. The storefront rechecks the price and available
   stock at checkout. An interrupted response can be retried in the same browser.
   **My order** uses a proof kept in that browser for its most recent order. If
   another tab is waiting for confirmation, recover the existing order before
   editing the basket.
2. In the staff workspace select the corresponding location, open **Orders** and
   choose **To fulfill**. Open the order and check **Packing list**. Prepare one
   pack. Record a test shipment with tracking such as `TEST-101`. Select all
   units in a parcel together. The same carrier and tracking number cannot be
   recorded again for this order.
3. As a manager cancel the remaining pack. Check its stock and refund. The first
   shipment retains its fee. A fully canceled unshipped order refunds the fee as
   well. In the guest view choose **Refresh status** to verify quantities and total.
4. Try pickup instead. Prepare the items, check **Ready for pickup** and record
   collection once. A completed handover can be returned. Select whether to restock
   the original components or leave damaged merchandise out of inventory.

Preparation and handover never debit stock a second time. Compare the order history,
test payment history and inventory movements for every reversal.
