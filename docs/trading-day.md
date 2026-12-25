# Try one trading day

This walkthrough follows one physical product sold in three ways. Use
fictional data. To start with a fresh copy without changing the saved
store, run these commands in the installed checkout after `pnpm build`.

```sh
node scripts/run.mjs preview
```

Open the printed loopback URL. The port changes on every run. Stop this
preview with Ctrl+C to discard its database. Keep any persistent register
on its original server and profile. Use **Northstar Cards → Main store**
with the owner role, the default prices and a zero test tax rate.

## What should happen

The Astral Rift case contains six boxes. Each box contains 36 packs.
The three-pack is an offer on the loose packs. It owns no separate units.

| After this action | Cases | Boxes | Packs on hand | Packs reserved | Packs available | Three-packs available |
|---|---:|---:|---:|---:|---:|---:|
| Start | 6 | 24 | 85 | 0 | 85 | 28 |
| Open one case and one box | 5 | 29 | 121 | 0 | 121 | 40 |
| List four three-packs in the eBay simulator | 5 | 29 | 121 | 12 | 109 | 36 |
| Sell one pack and one three-pack at the counter | 5 | 29 | 117 | 12 | 105 | 35 |
| Take a website pickup order for two packs | 5 | 29 | 115 | 12 | 103 | 34 |
| Hand over the pickup | 5 | 29 | 115 | 12 | 103 | 34 |
| Sell one of the four eBay offers | 5 | 29 | 112 | 9 | 103 | 34 |
| Receive the same eBay order again and ship it once | 5 | 29 | 112 | 9 | 103 | 34 |

**Why there are still 103 available** · The eBay buyer used three units
already set aside. Both on-hand and reserved stock fell by three. The
three remaining listings still need nine packs. The 34 three-packs and
103 loose packs draw from the same supply.

## Walk through it

1. In **Pilot → Rollback**, choose **Create checkpoint** and save.
2. Open **Inventory**. Search for `ARC-RFT-CS`, press Enter and choose
   **Open package**. Confirm one case. Do the same for `ARC-RFT-BX`.
   Inspect `ARC-RFT-PK` and the `NS-RIFT-3` offer in **Bundles**.
3. Follow [List a bundle](local-marketplaces.md#list-a-bundle) to reserve
   four three-packs on eBay. Submit and verify in the simulator.
4. In **Register**, enter `ARC-RFT-PK` and press Enter. Repeat for
   `NS-RIFT-3`. Choose **Checkout**. The test total is $16.98.
   Enter $20 as test cash. Check the $3.02 change and confirm the test sale.
5. In another browser profile, open the same URL with `/shop/northstar`
   appended. Buy two individual Astral Rift packs for $8.98 using pickup.
   In the owner window open **Orders**. Prepare both and collect the pickup.
6. In **Marketplaces → Inbox**, create a fictional eBay purchase for one
   three-pack at $12.49. Use a unique order reference, zero shipping and
   zero test tax. Repeat the same purchase with another event ID and
   keep the order reference. The second event should show as a duplicate.
   Prepare and ship the first order in **Orders** with a sample tracking
   reference. No message or shipment goes to a provider.
7. In **Stock history**, select **Reconcile**. In **Reports**, verify
   three orders and $38.45 collected for the day. If your time zone crossed
   midnight during the exercise, select both days. In **Pilot**, rehearse
   rollback and inspect the nine operations after the checkpoint. Outstanding
   acknowledgments and unwithdrawn offers still need attention before a
   real change of systems.

The 2026-12-25 local exercise used the application API and a disposable
database. It verified each row above, the duplicate order result, a matched
rehearsal, three orders and 3,845 cents. Separate browser tests cover the
screen interactions. This is a local stock exercise only.
