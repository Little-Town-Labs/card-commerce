# Private Vercel preview

See the [deployment record](../specs/020-vercel-preview/deployment.md)
for the current project status. This path gives an
invited reviewer a workspace, a test storefront and an offline training
register. Use fictional details throughout. Cart.com, Shopify and Lightspeed
continue running the store. The preview cannot charge a card, post a real
listing, send a message or book a shipment.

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
[vercel.json](../apps/web/vercel.json), extracts three functions and invokes
their generated Node launchers with locally supplied routing headers. It
checks that the export function supports streaming. The temporary build is
removed on exit. You can retain the tools directory to repeat the check.
This cannot establish hosted routing, protection, pooler behavior, quotas,
latency or recovery. See [hosted acceptance](#hosted-acceptance).

## Prepare the upload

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
hosted resources. Use a dedicated Vercel project with automatic Git deployments
and production domain assignment disabled. Use one isolated database per exercise. No
other app, production branch or untrusted contribution should have access.

## Git and Vercel

The source of record is [poorlyordered/card-commerce](https://github.com/poorlyordered/card-commerce)
on `main`. The Vercel project is
[card-commerce-preview](https://vercel.com/poorlyordereds-projects/card-commerce-preview).
Keep the repository private. Check that **Settings → Git** points to this
exact repository and that **Root Directory** is `apps/web`. Use
[Git connect](https://vercel.com/docs/cli/git) on the existing project
if the connection needs to be established. Importing a repository as a
new Vercel project can trigger its first build.

A Git push stores the revision on GitHub. [Automatic Git deployments](https://vercel.com/docs/project-configuration/git-configuration#git.deploymentenabled)
are disabled by `git.deploymentEnabled` in [the web configuration](../apps/web/vercel.json).
That setting keeps a push to the default branch from publishing anything.
Keep it disabled during initialization. The build and API independently
require the Preview environment. Never move Preview credentials to Production.

To deploy an approved Git revision, start from a clean checkout. Confirm
`git rev-parse HEAD` matches the approved SHA on GitHub, use the staging
step above and [check the deployment history](#publish-an-approved-test-build).
Record the source SHA and deployment ID together. The checkout includes
operator tools and test fixtures that must stay out of the staged upload.
Access to the private repository alone grants no store login.

## Configure the approved project

| Setting | Required value |
|---|---|
| Source / Root Directory | Staged source tree / `apps/web` |
| Framework / Node | Next.js / 24.x |
| Include source files outside Root Directory | Enabled so the service and contracts are available |
| Build / install / output | Keep the commands in `apps/web/vercel.json` and the Next.js output default |
| Deployment environment | Preview only. Enable system environment variables at build and runtime |
| Access | Vercel Authentication covering every preview URL. Restrict project access to named testers and remove exceptions, automatic sharing and bypasses |
| Data | Dedicated test database. Choose a nearby function region and check the account's connection limits |

Confirm the [monorepo settings](https://vercel.com/docs/monorepos),
[Node runtime](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions)
and [deployment protection](https://vercel.com/docs/deployment-protection)
before allowing the first upload. The [web setup](../apps/web/next.config.mjs)
traces the workspace. The service uses the framework's Node functions. No
Docker daemon or custom web server runs on Vercel.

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
   migrations remain unchanged. The generator checks all 18 file digests and
   applies 13 schema files, omitting the demo role statement and five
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

Use the approved project's **Preview** scope exclusively. Limit who may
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
`VERCEL=1`, `VERCEL_ENV=preview`, `VERCEL_TARGET_ENV=preview`, `VERCEL_URL`
and `VERCEL_PROJECT_ID`. Enable automatic exposure of these values. The
app checks the project and installation against the database. The protection
variable records operator intent. Only a signed-out test can establish that
the platform gate works.

## Publish an approved test build

Use an authorized, signed-in Vercel CLI from the staged source root.
Confirm `card_team` is the intended team slug and `card_project` is the
existing approved ID. Check the target after [linking](https://vercel.com/docs/cli/link).
If either identifier differs, stop.

```sh
cd "$work/source"
vercel link --project "$card_project" --scope "$card_team"
vercel project inspect --scope "$card_team" --non-interactive
```

Linking can create a local environment file containing a short-lived
credential. Move it outside the upload tree and verify the staged manifest
again. Retain the CLI project link only in the private working directory.

**Check the project's deployment history first.** Vercel assigns the
[first deployment](https://vercel.com/docs/deployments/environments#first-deployment)
to Production even when Preview was requested. The CLI may stop without
creating any deployment. If the project has no deployments, stop before
uploading Card Commerce. Do not set Preview credentials in Production.
Any Production-targeted initialization requires separate authorization.
A failed or canceled deployment counts while it remains in the history.
A successful production deployment is unnecessary. Verify that the
production domain serves no application before continuing.

Only after target verification and deployment approval, use the
[Preview deployment command](https://vercel.com/docs/cli/deploy).

```sh
vercel deploy --environment preview --scope "$card_team"
```

Use the unique HTTPS deployment address. The API rejects production,
branch and custom aliases. Never promote this build. In an unapproved
browser with no cookies or bypass link, verify access is blocked on the
root, `/api/health`, `/till`, `/till-worker.js`, shop paths and static assets.
If a path is exposed, stop the exercise and restrict access before issuing
any code. With Vercel access, health must show `ready` and `preview`.
The workspace should require an access code.

## Open the workspace

Back in the original checkout, set `card_host` to the exact generated
hostname **without** scheme, slash or port. Keep code files outside the
upload tree. Use a new filename each time.

```sh
umask 077
entry="$(mktemp -d "$work/entry.XXXXXX")"
node scripts/preview/operator.mjs owner "$card_id" "$card_project" "$card_host" "$entry/code" > "$entry/issue.sql"
```

Inspect the SQL for the correct target. It contains a digest, never the
raw code. Apply it as the installer on the same direct connection.

```sh
psql -X 'service=card_preview_install' -v ON_ERROR_STOP=1 -f "$entry/issue.sql"
```

Privately transfer the code from the owner-only file into **Access code**.
It expires 15 minutes after issuance and works once on that deployment.
Retire the file after use. If the SQL failed, discard the unusable code.
Issuing another replaces any unredeemed owner code. It does not revoke an
already issued session. Sign out to invalidate the current session.
Sessions last up to 12 hours. Keep reviewer access time-limited on Vercel.

Use **Team** for fictional staff invitations, role changes and revocation.
A staff member needs access to the protected deployment too. Invitations
last 24 hours. Staff return codes last 15 minutes. Return codes cannot
grant owner access. For an owner session after sign-out, repeat the
operator issuance on the current URL. Start with **Setup** to create a
product, receive units and open a test storefront.

## Hosted acceptance

Record the deployment ID, redacted settings, browser and device versions,
time, results and exceptions. Keep codes, cookies, connection information
and customer records out of evidence. The following checks remain open.

- [ ] Verify signed-out denial on every surface, then authorized health and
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
- [ ] Verify no provider, real charge, seller listing, actual shipment or
  outbound communication occurred.

## Failure and rollback

| Symptom | Action |
|---|---|
| Build refused | Check Node, Root Directory, workspace access, environment target and project variables. Never disable a guard to make the build pass. |
| API returns 403 | Use the exact deployment URL and a same-origin browser action. Check platform access first. |
| API returns 503 | Check role grants, installation and project IDs, schema revision, pooled hostname, TLS and connection pressure. No fallback to local data exists. |
| Entry expired or already used | Issue a new code for that deployment. Confirm membership and operator identity privately. |
| Sales locked after a sign-in redirect | Restore access in a separate tab on the original deployment with the same operator. In the register, select **Sync**. Check for unsent tickets before taking another payment. |
| Register cannot reload offline | Keep the original tab open. Restore platform access and sync before closing the shift. Do not clear browser data or reissue stock. |

Stop new sales. Keep the original deployment restricted and available to
operators until every device is synchronized and counted. Reconcile issued
stock, open orders, payment simulations and the ledger. Save an independent
backup and owner export. If access may be compromised, restrict it first
and keep devices and records intact for recovery.

Return reviewers only to an approved, compatible private deployment, and
issue new access for its exact URL. Retire the failed deployment's access.
Do not rely on an alias change to move cookies or IndexedDB. A code rollback
does not rewind a database. If storage must be restored, use a separate
isolated target and reconcile every event after the backup before reopening.
Do not overwrite a working database or discard unsent transactions.

A live launch still requires managed identity, real payment and hardware
qualification, verified seller and shipping integrations, migration,
staff acceptance, tested recovery and the
[coordinated 30-day parallel pilot](parallel-pilot.md).
