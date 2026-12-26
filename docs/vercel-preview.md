# Private Vercel preview

See the [deployment record](../specs/021-neon-login/delivery.md)
for the current project status. This path gives an
invited reviewer a workspace, a test storefront and an offline training
register. Use fictional details throughout. Cart.com, Shopify and Lightspeed
continue running the store. The preview cannot charge a card, post a real
listing, send customer messages or book a shipment. Sign-in emails are real.

## Rehearse without an account

Run from the checkout root on Linux with Node 24, pnpm 11.28.5, OpenSSL,
a local Docker engine, the PostgreSQL 17.7 Alpine image and Chromium.
The checkout's [setup instructions](../README.md#local-setup) cover the
dependencies. No .env, Vercel login or Neon connection is needed.

```sh
pnpm install --frozen-lockfile
pnpm verify
pnpm preview:verify
```

The first suite covers the existing loopback app. The second stages a
fresh copy under your home cache, installs from the local pnpm store,
builds the web app and checks both server traces. It uses an empty database
inside a disposable container and a private socket with a temporary test
certificate. An HTTPS proxy on loopback simulates the access gate. It
exercises the actual Node entry point with warm connections, invalid
settings, concurrent sign-in, a simulated sale, service restarts, a large
owner file and browser recovery on desktop and phone. It leaves the saved
demo database alone. Preserve enough free space in your home cache.

### Optional package check

The following exercise downloads public tooling and packages. It uses the
local Vercel Next.js builder with synthetic settings and no Vercel account.
Use a new directory outside the project. Run the command only with a
trusted install of these tools.

```sh
builder_dir="$(mktemp -d "$HOME/.cache/card-builder.XXXXXX")"
npm install --prefix "$builder_dir" --no-audit --no-fund --ignore-scripts --save-exact \
  @vercel/next@43.0.1 @vercel/build-utils@15.17.0
pnpm preview:package "$builder_dir"
```

This check runs the install and build commands from
[vercel.json](../tests/preview/standalone.json), extracts three functions and invokes
their generated Node launchers with locally supplied routing headers. It
checks that the export function supports streaming. The temporary build is
removed on exit. You can retain the tools directory to repeat the check.
This cannot establish hosted routing, protection, pooler behavior, quotas,
latency or recovery. See [hosted acceptance](#hosted-acceptance).

## Prepare the upload

This standalone packaging exercise is for local verification only. Skip to [Git and Vercel](#git-and-vercel) for the hosted project.

```sh
umask 077
work="$(mktemp -d "$HOME/card-preview.XXXXXX")"
pnpm preview:stage "$work/source"
```

Review `$work/source`. It should contain only the workspace manifests,
lockfile, source for the three packages, build check, ignore rules and
web settings. It excludes .local, .env files, provider metadata, SQL,
operator tools, tests, the demo server and generated builds. Stage anew
after any code change. Use this directory as the upload root. Keep all
operator files in a **different directory**. The
[ignore rules](../.vercelignore) provide a second precaution for CLI uploads.
Never point a deployment at the running demo or send its data directory.

**Stop here for local preparation.** The remaining steps need an approved
team, project, budget, region, test operators and permission to change
hosted resources. Use a dedicated Vercel project with protected Git settings and isolated test data. Use one isolated database per exercise. No
other app, production branch or untrusted contribution should have access.

## Git and Vercel

The source of record is [Little-Town-Labs/card-commerce](https://github.com/Little-Town-Labs/card-commerce)
on `main`. The Vercel project is
[card-commerce-preview](https://vercel.com/poorlyordereds-projects/card-commerce-preview).
The linked repository is public. Keep operator files and credentials outside it.
The [root configuration](../vercel.json) enables automatic builds from
`main` only. Enable automatic domain assignment for the approved
[login address](https://card-commerce-preview.vercel.app/) after verifying
the application access controls. Retain standard Vercel protection on
generated deployment URLs. The stable URL uses Neon Auth and store membership.

With Docker running and the Vercel CLI installed, run `pnpm services:dev`
and then `node tests/services.mjs` in a second terminal. The launcher
uses `vercel dev` with local synthetic data. Stop with Ctrl+C.

## Configure the approved project

Use the repository root, framework preset Other, Node 24 and default
project commands. The two services install and build independently.
Next.js handles `/api/reports/export` and all non-API paths. NestJS handles
other `/api/*` requests. Vercel injects `CARD_API_URL` into web functions
for streaming exports. Never configure this variable manually.

Keep Vercel Authentication on for every generated deployment URL.
Check for sharing links, bypasses and domain exceptions. Use only the
existing Neon test installation. Skip initialization for an existing store.

## Initialize the isolated database once

1. Record the approved project ID in a local shell variable named
   `card_project`. Generate a separate identifier and keep it with the
   installation record. The UUID is a binding value, never a login secret.

   ```sh
   card_id="$(node -p 'crypto.randomUUID()')"
   ```

2. Have the authorized database administrator create the following
   SQL roles in a blank, dedicated PostgreSQL 17 project using a **direct**
   connection. Keep these names exclusive to the exercise. Confirm the
   administrator can create databases and set the new database owner role.
   [Neon role defaults](https://neon.com/docs/manage/roles) can grant
   elevated access to roles created in the console. The app must have no
   privileged membership. Review the [role grants](https://www.postgresql.org/docs/17/sql-grant.html).

   ```sql
   CREATE ROLE card_app LOGIN NOINHERIT;
   CREATE ROLE card_install LOGIN NOINHERIT;
   CREATE ROLE card_identity NOLOGIN NOINHERIT;
   CREATE ROLE card_routing NOLOGIN NOINHERIT;
   GRANT card_identity, card_routing TO card_install WITH INHERIT FALSE, SET TRUE;
   GRANT card_install TO CURRENT_USER WITH INHERIT FALSE, SET TRUE;
   CREATE DATABASE card_preview OWNER card_install TEMPLATE template0;
   ```

   Run database creation outside any transaction. Use a private
   administrative client over verified TLS to assign distinct strong
   login credentials. [Neon role setup](https://neon.com/docs/manage/roles#manage-roles-with-sql)
   requires server-side password processing. Client-generated verifiers
   can fail at commit. Keep credentials out of query history. On the
   dedicated preview, the operator checked statement tracking and logging
   first and used transaction-local bound values through the direct endpoint.
   Keep the installer credential outside Vercel. Configure an operator-only libpq
   service named `card_preview_install` for `card_install` on `card_preview`,
   the direct endpoint, `sslmode=verify-full` and trusted roots. Keep
   connection secrets out of command lines, repository files, logs and chat.

3. From the **original checkout** generate the installation SQL and inspect
   it before applying. Check the database, project ID and UUID. The original
   migrations remain unchanged. The generator checks all 21 file digests and
   applies 16 schema files, omitting the demo role statement and five
   fixture files. The [preconditions](../scripts/preview/before.sql) and
   [lookup roles](../scripts/preview/after.sql) are part of the same
   transaction. The installer requires the four standard namespaces of
   a fresh template0 database, an empty public schema and no large objects.
   If a provider has added other objects, stop and review that environment.
   Never remove existing data or broaden permissions to pass this check.

   ```sh
   node scripts/preview/operator.mjs install "$card_id" "$card_project" > "$work/install.sql"
   ```

   After inspection, run with stop-on-error on the approved empty database.

   ```sh
   psql -X 'service=card_preview_install' -v ON_ERROR_STOP=1 -f "$work/install.sql"
   ```

   Expect one fictional retailer, one active owner, one location and zero
   stock. No entry code exists yet. A second installation must fail.
   The app will never migrate on startup. If a migration changes, review
   a new schema revision before continuing. Never edit an applied script
   or rerun installation over existing data.

## Set Preview variables

Use the approved project’s **Preview** and **Production** scopes. Limit who may
upload source to that project. The build process has access to these
values. Use [write-only secrets](https://vercel.com/docs/environment-variables/sensitive-environment-variables)
for the database URL. Do not prefix any of these names with `NEXT_PUBLIC_`.

| Variable | Value |
|---|---|
| `CARD_PREVIEW_ID` | Installation UUID used above |
| `CARD_PREVIEW_DATABASE_URL` | Restricted pooled Neon URL for `card_app` on `card_preview` |
| `CARD_PREVIEW_PROTECTION` | `vercel-authentication` after the administrator has confirmed the actual protection setting |

Use this URL shape with the real password URL-encoded in the provider's
secret field. The host comes from the project's
[pooled endpoint](https://neon.com/docs/connect/connection-pooling).
Use `sslmode=verify-full` as the only query option. The driver verifies the
certificate and hostname and offers channel binding. Do not paste an
administrator URL or a generic connection string with additional options.

```text
postgresql://card_app:<encoded-password>@ep-<endpoint>-pooler.<region>.aws.neon.tech/card_preview?sslmode=verify-full
```

The [validator](../apps/api/src/preview-config.ts) also accepts the provider's
optional `c-<number>` host segment and Azure region suffix. It rejects
overrides and local demo settings. Never set `CARD_LOCAL` or `CARD_SOCKET`.
Vercel supplies [system values](https://vercel.com/docs/environment-variables/system-environment-variables)
`VERCEL=1`, matching `VERCEL_ENV` and `VERCEL_TARGET_ENV` (preview or production), `VERCEL_URL`
and `VERCEL_PROJECT_ID`. Enable automatic exposure of these values. The
app checks the project and installation against the database. The protection
variable records operator intent. Only a signed-out test can establish that
the platform gate works.

## Publish an approved test build

Push an approved revision to GitHub on `main`. Verify the Vercel
Production deployment reports the same Git SHA, repository and branch.
Check that the stable URL offers email sign-in. Signed-out API requests,
including storefront and export data, must be denied. The two login
endpoints accept same-origin POSTs only. Keep unrelated aliases blocked.

## Open the workspace

Use the [test store](https://card-commerce-preview.vercel.app/). Request a
link using your registered address. Open it within 15 minutes in the same
browser. Signing out ends your store session. Sessions last up to 12 hours.
Only the legacy protected Preview rehearsal uses the operator code flow.

Set `NEON_AUTH_BASE_URL`, `CARD_OWNER_EMAIL` and `CARD_OWNER_ID` in Production
as sensitive server variables. Use the Neon Auth user UUID and normalized
email. Never publish these values or put them in a browser bundle. The owner
identity maps to the existing owner in the installation's retailer.

Neon Auth runs in the default database on the same branch. The restricted
store role remains in `card_preview`. Disable password sign-in, localhost and
magic-link signups. Allow only the stable HTTPS origin. Configure Resend
SMTP in Neon with a domain-restricted sending key. The app exposes only
the email-link flow. Never place the SMTP key in the app.

For a staff invitation, pre-create the email in Neon Auth, then invite that
address in the initial store with the required role. Share the stable URL
privately. The invitation expires in 24 hours. Disable membership to end
access. The application sends no automatic staff invitations.

## Hosted acceptance

Record the deployment ID, redacted settings, browser and device versions,
time, results and exceptions. Keep codes, cookies, connection information
and customer records out of evidence. The following checks remain open.

- [ ] Verify signed-out denial on data routes, then authorized health and
  private entry. Confirm the local sample session endpoint cannot issue a
  cookie. Test expired access, a separate retailer, a cashier, revocation,
  sign-out and access on an incorrect host.
- [ ] Check the actual Neon roles, transaction pooling, reconnect, peak
  traffic, role isolation, cold starts and restoration of an independent
  test backup. Each warm function can use up to three connections.
  Concurrent functions and deployments multiply that limit.
- [ ] Receive ten packs. Place a two-pack shipping order and retry the same
  confirmation. Expect one receipt and eight available. Place a one-pack
  pickup in another protected browser. Confirm seven remain.
- [ ] Open a shift with two packs. Wait for **Offline reload ready**. Record
  one test cash sale disconnected. Reload, reconnect and close the shift.
  Expect one new receipt, no unsent tickets, zero variance and six available.
  Use the original browser, device, operator and deployment URL throughout.
- [ ] On a separate test shift, expire platform access while checking the
  register and again while sending a saved ticket. Expect **Sales locked**
  through an offline reload, with the ticket still on the device. Restore
  access on the original URL. Verify one receipt and zero unsent tickets.
- [ ] Download and parse an owner export over 4.5 MB and compare every
  dataset count. Test the normal workspace at the target catalog size.
  [Function limits](https://vercel.com/docs/functions/limitations) still
  apply to buffered responses. The streamed export retains a complete
  snapshot in memory. Check duration and memory at the intended volume.
- [ ] Verify no real charge, seller listing, shipment or customer communication
  occurred. Limit real messages to approved authentication emails.

## Failure and rollback

| Symptom | Action |
|---|---|
| Build refused | Check Node, Root Directory, workspace access, environment target and project variables. Never disable a guard to make the build pass. |
| API returns 403 | Use the exact deployment URL and a same-origin browser action. Check platform access first. |
| API returns 503 | Check role grants, installation and project IDs, schema revision, pooled hostname, TLS and connection pressure. No fallback to local data exists. |
| Link expired or already used | Request another email from the sign-in page. |
| Sales locked after a sign-in redirect | Restore access in a separate tab on the original deployment with the same operator. In the register, select **Sync**. Check for unsent tickets before taking another payment. |
| Register cannot reload offline | Keep the original tab open. Restore platform access and sync before closing the shift. Do not clear browser data or reissue stock. |

Stop new sales. Keep the original deployment restricted and available to
operators until every device is synchronized and counted. Reconcile issued
stock, open orders, payment simulations and the ledger. Save an independent
backup and owner export. If access may be compromised, restrict it first
and keep devices and records intact for recovery.

Return reviewers only to an approved, compatible private deployment, and
verify sign-in on its approved URL. Retire the failed deployment's access.
Do not rely on an alias change to move cookies or IndexedDB. A code rollback
does not rewind a database. If storage must be restored, use a separate
isolated target and reconcile every event after the backup before reopening.
Do not overwrite a working database or discard unsent transactions.

A live launch still requires managed identity, real payment and hardware
qualification, verified seller and shipping integrations, migration,
staff acceptance, tested recovery and the
[coordinated 30-day parallel pilot](parallel-pilot.md).

## One Piece reference lookup

Choose Inventory → Add product → Find in Card Data. Catalog staff can search
the synthetic OP18 records by name, number, set, finish, variant or reference ID.
Only the supported sealed booster pack can populate the form. Verify the four
copied fields before saving. Staff control the SKU, price, barcode and sample
illustration. The lookup creates no inventory or permanent source link. The
existing Add product action creates a zero-stock test SKU. Singles are read-only.

The default uses the sample generated by Card Data scripts/commerce-sample.ts.
No provider settings are needed. For a separately approved fixture server, set
both CARD_DATA_ORIGIN (bare HTTPS origin without trailing slash) and
CARD_DATA_TOKEN (server-only bearer value) on the API service. Leave both
unset for the bundled sample. Never use a browser-visible variable, the
private dashboard address or a live retailer feed. OP18 must fit in one
100-row page with a unique ID per finish. The endpoint accepts only v1
one-piece USD fixture responses. Values marked stale, future-dated or 48 hours
past the UTC reference date are withheld. Network and configuration errors
leave manual entry available. No fallback to a different source during outages.

Run pnpm verify and pnpm preview:verify with no provider variables. Test access
denials and the product picker before assigning a hosted build. Roll back to the
previous protected build if needed. No database migration is involved.

## Live One Piece pilot

Use Inventory → Add product → Search live One Piece catalog. The signed-in
pilot replaces the synthetic picker above with this staff-only search.
Catalog staff can link a supported sealed unit at creation or from product
details. Selecting a product copies its name, set code, type and finish.
Staff verify the configuration and set the SKU, barcode, price and palette.
Removing a sealed selection leaves editable fields intact. Mixed products
remain research-only. The Stage 3 exception for individual cards is described below. Product details refresh the dated USD reference. Missing
products keep their identity and stale prices are hidden after 48 hours.
Links never reprice, reserve or sell inventory. They are part of the owner export.

Migration 023 is additive on the existing 020.1 pilot baseline. Review and apply
only db/023-card-data.sql in one transaction as card_install on card_preview.
Verify forced row security on card_links and schema grants. Keep the installation
binding unchanged for compatibility with the previous build. No new app
credentials for Neon. Fresh installations use the updated migration manifest.

The server-only production secret CARD_CATALOG_SYNC authenticates one POST
route /api/card-data/sync. Use a random 32-byte value encoded as lowercase
hex. No browser origin, cookies, redirect, credential logging or public client
variable. Aegis pushes only the current approved fields. Catalog staff query a
paged mirror in Neon, never the source host. Reject duplicate identities, older
or conflicting snapshots and unexpected size changes. Only the current snapshot
is stored, separate from the retailer-scoped links. No image files or
historical series are included. This is for private evaluation only.

To pause, disable the publisher timer and leave the last good snapshot intact.
For rollback promote the previous protected build and preserve the additive
tables. A later deployment can resume against the retained links.

## Stage 1 staff artwork

Apply db/024-staff-artwork.sql after 023 in a single pilot transaction as
card_install. Deploy the reader before enabling version 2 publication. A
same-time v1 upgrade must match the existing snapshot after removing URLs.
Once upgraded, keep v1 publishers paused even during rollback.

Catalog staff load TCGCSV imageUrl values directly from the TCGplayer CDN.
The CDN sees the browser IP and requested product. Requests omit the referrer.
Missing or rejected images leave the text and inventory workflow available.
No images enter the storefront, checkout, SKU export or application storage.

## Stage 3 private staff singles

The live picker accepts an exact printing in Add
product. Compare alternate artwork first, then choose **Use One Piece single**.
Confirm the language and raw condition from the physical card. Both are
required. Use the store's own SKU and USD price. The catalog reference does
not account for condition or language.

Each retailer has one SKU per group, product, finish, language and condition
across locations. Search Inventory → Singles for the card number, ID or SKU.
Receive additional copies there. An unnumbered card retains its source ID.
Stock starts at zero. Receipt, count and transfer use the inventory ledger.
Single identity stays fixed, including if the mirror drops the printing.
The owner export includes the physical attributes. Sealed links remain editable.

Migration 026 follows 024. It widens the product kind constraint, adds nullable
physical attributes and enforces unique single identities on retailer-scoped
links. Existing products require no conversion. The publisher is unchanged.
For the authorized pilot upgrade apply 026 once as the installer while the
old build still serves sealed products. At promotion, lock preview.installation
to drain old transactions, verify the pilot binding and migration, then change
only the installation revision from 020.1 to 026.1 in one transaction. This
fences previous builds even on warm connections. Older
readers lack the private inventory restrictions. If recovery is required after
creating singles, pause access and use a compatible build that retains these
restrictions and all ledger entries.

## Stage 4A private valuation

Owners and managers use Insights → Valuation. The chart reprices today's on-hand
singles using past quotes for the same group, product and finish. It does not
reconstruct prior stock counts. Gain requires both a known cost and a current
quote. Language and condition do not change the quote.

For the approved private pilot, verify the installation at 026.1 and the
recovery window. As card_install apply 027 once. Load only positive daily
printing quotes from the same published Aegis catalog for the 90 UTC days
ending on the mirror date. Verify every latest key and price, date coverage,
row counts and exact totals before committing. Serialize against publication.
No publisher change on Aegis is needed. Keep historical rows out of Git.

At promotion, verify the deployment SHA and change the matching installation
to 027.1 under lock. Earlier readers fail closed. For recovery restore the
previous singles-compatible deployment and 026.1 together, preserving stock
and history. Reconcile any intervening publications before retrying. Do not
restore a pre-singles reader. Pruning occurs on successful publication.
