# Card Commerce

Retail workspace, storefront and training register for a trading card store.
[Sign in to the private test store](https://card-commerce-preview.vercel.app/) with
an approved email address. Open the emailed link in the same browser.
Use fictional store data and test transactions only.

- **Local demo** opens with sample staff and merchandise. Anyone with access
  can assume any sample role. Keep the demo on loopback. Do not use a tunnel or LAN.
- **[Private Vercel preview](docs/vercel-preview.md)** uses a dedicated
  store, restricted access and a dedicated PostgreSQL database. Run
  `pnpm preview:verify` to rehearse it locally. See the
  [deployment record](specs/021-neon-login/delivery.md) for hosted status.

The [GitHub repository](https://github.com/Little-Town-Labs/card-commerce)
deploys changes to `main` through Vercel's Git integration. Production hosts
a private test store. See [Git and Vercel](docs/vercel-preview.md#git-and-vercel)
for local service testing and deployment checks.

## Local setup

Use Linux, Node 24, pnpm 11.28.5 and a local Docker engine. Run from the repository root.

```sh
pnpm install --frozen-lockfile
pnpm exec playwright install chromium --only-shell
pnpm build
pnpm start
```

Open http://127.0.0.1:3410 on the development machine. The first visit opens Northstar Cards.
Use the profile button at the bottom of the sidebar to try another role. On a phone-sized
screen use the menu in the upper left. The shop selector switches retailers and creates
empty workspaces. The location control in the top right selects which stock to display.

The app binds one port. If another local server is using 3410, run
`CARD_PORT=3412 pnpm start`. For development, `pnpm dev` compiles the API and contracts
and runs the Next development server. Restart after API or shared contract changes.
Use one persistent server per checkout.

## Start with one trading day

[Follow a case of Astral Rift](docs/trading-day.md) through a package opening,
a shared three-pack offer, a register sale, website pickup and an eBay order.
The walkthrough gives expected balances at every step. A disposable preview
lets you practice without changing your saved store.

[Inventory](docs/screenshots/inventory.png) · [Register](docs/screenshots/register.png) ·
[Website](docs/screenshots/shop.png) · [Phone checkout](docs/screenshots/tender-mobile.png)

## Set up another retailer

Choose **New retailer** in the shop selector. The **Setup** checklist links
the first product, stock receipt and completed sale. **Test subscription**
lets an owner rehearse an amount, renewal, decline, retry and cancellation.
No fees, automatic renewals or access restrictions apply. Check the history
before repeating an action. See [setup and recovery](docs/local-setup.md).

## Try a sale

Use the [selling walkthrough](docs/local-selling.md) for prices, checkout, the offline
register, order recovery, shipping and pickup. Use a second local browser profile at
http://127.0.0.1:3410/shop/northstar to try the guest storefront. The register and shop
share stock. Use only the built-in test payment options. Preserve the original browser
profile and port while a register shift is open. Wait for zero unsent receipts and
confirm close before retiring a device.

## Try marketplace sales

Owners and managers can use **Marketplaces** to preview fictional eBay, Amazon and
Walmart offers. Queue an update, simulate submission and verify it in Outbox. Use
Inbox to replay a test purchase or cancellation. The [marketplace walkthrough](docs/local-marketplaces.md)
explains reserved quantities, failed jobs and order recovery. No external
listings, seller accounts or orders are touched.

## Reports and owner export

**Reports** shows posted sales, reversals and payments by channel and day at the
active location. The retailer's time zone determines the dates. **Stock value**
always reflects current physical units and costs. The owner can choose **Export
records** to download a versioned JSON file for all locations and dates.
Keep the download private. A failed download leaves business data unchanged.
Check the store activity and request a new file if necessary. See the
[report definitions and file contents](docs/local-reports.md).

## Rehearse an opening import

Choose an empty retailer and its receiving location. In **Imports**, select
**Use sample**. Choose one source for the disputed box count and give a
fictional reason. Review the proposed quantities before applying. **Committed
batches** records the original source IDs and the choice. Follow the
[sample format and recovery guide](docs/local-imports.md). Keep vendor files
and real business records outside this local app.

## Test a parallel close

Owners can open **Pilot** to compare each of the last 30 completed days with
fictional observations, capture a checkpoint and rehearse later transactions.
Use the [store worksheet](docs/pilot-worksheet.md) to identify the Lightspeed
edition and devices and plan the cashier and fulfillment trials. Follow the
[parallel operation and rollback guide](docs/parallel-pilot.md).
The demo cannot switch any provider or establish real production readiness.

## Data and recovery

The launcher starts postgres:17.7-alpine with no network and uses a private Unix socket.
It requires a local Docker context with a Linux Unix socket and no DOCKER_HOST override.
Images and packages require network access on first install. No Neon account or .env is needed.
The app uses a restricted role. The launcher owns schema installation and migration metadata.

Stop with Ctrl+C. Local demo data stays in the ignored .local/db directory between runs.
Never copy live customer information there. If the launcher is interrupted, confirm ownership
with `docker ps --filter label=io.card-commerce.task=card-commerce-pilot-01`. Only the container
named card-commerce-pilot-01-demo is the persistent local demo. Stop that specific container
before restarting the launcher. Leave the database files intact. On a migration checksum
failure, preserve the files and original migration. Add a follow-up migration after investigation.
Tests create their own new disposable clusters with independent socket directories.

## Verification

- `pnpm typecheck` compiles contracts and the API and checks the web and test projects.
- `pnpm test` exercises the HTTP API against a fresh PostgreSQL database.
  Pass suite names for a subset, for example `pnpm test channels ebay amazon walmart`.
- `pnpm build` builds the application. `pnpm e2e` exercises that build with Chromium.
- `pnpm verify` runs all four in order. It never uses the persistent database.
- `pnpm preview:verify` checks isolated installation, secure access, a clean Next build, simulated checkout, offline recovery and large exports. It also requires OpenSSL.
- `pnpm preview:stage /path/to/new-directory` prepares only the source required by Vercel.
  Follow the [operator guide](docs/vercel-preview.md) for the optional package rehearsal and hosted checks.

Review the [verification record](docs/verification.md) for test conditions and limitations.

## Project records

See the [constitution](.specify/memory/constitution.md), [roadmap](docs/roadmap.md),
[architecture and Neon qualification](docs/architecture.md),
[inventory record](specs/001-retail-foundation/delivery.md), [selling record](specs/005-pricing/delivery.md),
[marketplace record](specs/010-channel-outbox/delivery.md),
[reporting and adoption record](specs/014-reporting/delivery.md), [readiness review](docs/readiness.md) and
[preview preparation](specs/020-vercel-preview/delivery.md).
The local milestone has no real customer identity, payment, email, marketplace or production
connection. A passing local test does not authorize a cutover.
