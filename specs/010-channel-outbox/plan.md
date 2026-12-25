# Implementation Plan · Shared marketplace controls

[Specification](spec.md) · 2026-12-24 · 010

## Summary

Add a seller-scoped listing mapping, physical reservations, immutable submission snapshots, attempt events and an inbox to the existing database. Authorize managers through Db.asMember and serialize by retailer. A manual driver applies deterministic marketplace outcomes without network access. Use order posting, cancellation and handover services already exercised by the store. Prevent exposure of costs or staff credentials in previews and example messages. The 009 code and tests are the starting point. Resolve 006 and 007 T010 during foundation work before enabling channel operations.

## Technical Context

Node 24 and pnpm 11 workspace. TypeScript contracts with strict input validation, NestJS HTTP, Drizzle parameterized SQL against PostgreSQL 17, Next.js with React. UI and API run on loopback. Use a private Unix socket and a non-owner database role. Target the local pilot and synthetic fixtures. Dependencies are 001-retail-foundation, 002-product-catalog, 003-stock-ledger, 004-packaging-bundles, 005-pricing, 006-orders, 007-register, 008-storefront, 009-fulfillment.

## Constitution Check

Pre-design and post-design checks pass for local scope. I–IV require atomic inventory, integer cents, tenant policies and retries. V–VII and XII require constrained allocations, durable recovery and tenant exports before adoption. The local implementation uses simulation and excludes live writes, adoption and further roadmap stages. VIII–XI require isolated demo identities, keyboard and touch flows, executable checks and a simple shared database. No release or provider claims.

## Project Structure

The API module is apps/api/src/channels.ts. Shared contracts live in packages/contracts/src/index.ts, marketplace administration in apps/web/app and migrations in db. See [data model](data-model.md), [decision](research.md), [HTTP contract](contracts/http.md) and [walkthrough](quickstart.md).

## Verification and recovery

Run pnpm test against a new local fixture, pnpm typecheck and pnpm e2e in desktop and phone viewports. Require correct scoped behavior on success and no partial writes on failures. Keep the demo database separate. Failed migrations must roll back. Stop local processes and preserve existing data on failure. No inherited production state or external rollout.

## Complexity Tracking

No constitutional exceptions.
