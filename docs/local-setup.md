# Open a second shop

Use fictional identities, products and amounts. This demonstration stays on
the development machine. Every built-in profile is available without a
password. Keep it separate from real accounts.

## First sale

1. With the **Owner** profile, open the store selector and choose **New retailer**.
   Select a local time zone and name the location. The profile can return to
   its other stores later. A new store starts with an owner and an empty catalog.
2. Use **View setup steps** in the empty catalog or **Setup** in the menu.
   The four first-sale steps come from the database. Store creation completes
   the first one. Check the location name and business time zone in Settings.
3. Add a sealed product with a unique SKU in **Inventory**. Open its details
   and receive units at the selected location. Alternatively use the
   [synthetic import](local-imports.md) in a new store.
4. Open **Register** and record a fictional cash sale. Review its receipt.
   Return to **Setup**. A captured payment and completion of handover are
   required. A pending payment, uncollected pickup or completely canceled
   order does not count. A later return preserves the first sale in history.
5. Select a different location. Products and active staff are shared within
   the retailer. Receiving and first sale follow the location. An active
   colleague counts toward the optional team step. An invitation or the
   shop's internal service identity does not.
6. Use the optional links to try an [offline shift, shop and pickup](local-selling.md)
   and the [rollback rehearsal](parallel-pilot.md). The checklist records
   participation only. Always inspect outstanding items and rehearsal
   freshness in Pilot. Use the store selector to revisit the original retailer.

## Test a subscription

In **Setup → Test subscription**, enter a fictional monthly USD amount
between $0.01 and $999,999.99. This trial has no default price or deadline.
Review the exact amount and choose **Activate test plan**. Check the retailer
name. It covers all locations. Month 1 appears as a paid test invoice.

**Renew one month** creates another simulated invoice. **Simulate decline**
creates one unpaid invoice. Use **Retry invoice** to record its recovery.
The original invoice ID stays the same. Select an invoice or an entry in
**Plan history** to inspect the identifier, time and actor. Month numbers are
simulation steps. Nothing renews automatically or requests payment credentials.

**Cancel test plan** ends this simulation permanently for that fictional
retailer. A pending invoice stays unpaid. Access, offline synchronization,
inventory, sales, returns and exports remain available. Create another
fictional retailer to repeat activation. Owner export includes
`subscription_invoices` and `subscription_events`. Merchandise reporting
excludes these entries. No test amount sets a commercial price or contract.

## Recovery

If a request is interrupted, reopen **Setup** and inspect the latest month and
plan history before starting a new action. An identical retry with the same
operation ID returns the first result. A stale version from a second tab is
refused. Close that dialog, check the retailer and reload. Never issue a
second renewal to resolve an unpaid invoice. For an open shift, retain the
original device, profile and port until the [receipt queue](local-selling.md)
is empty and the drawer has been reconciled.

Production requires a separate decision on pricing, terms, identity, processor,
renewal consent, failed payment handling, refunds, access and data retention.
No part of this demonstration provisions a payment provider.

## Sample screens

[Owner setup](screenshots/setup.png) · [Phone layout](screenshots/setup-mobile.png) ·
[Month 2 with a failed renewal](screenshots/subscription-mobile.png)
