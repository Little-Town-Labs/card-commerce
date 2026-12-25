# Implementation Plan · Parallel operation and rollback rehearsal

[Specification](spec.md) · 2026-12-24 · 016

## Summary

Compare a 30-day window of completed local business days. Link operations, order, payment and movement history through the same posting date rules as reports. Compare inventory by stable SKU identity, with a full dated reference per source. Preserve immutable observations, corrections, checkpoints and simulation results. Verify a local reconstruction using ordered journal deltas after the checkpoint and compare against current stock and financial positions. Re-evaluate open commitments and stale evidence. This service has no switch, scheduler or external calls.

## Technical Context

Node 24 and pnpm 11 workspace. TypeScript contracts with strict input validation, NestJS HTTP, Drizzle parameterized SQL against PostgreSQL 17, Next.js with React. UI and API run on loopback. Use a private Unix socket and a non-owner database role. Target the local pilot and synthetic fixtures. Dependencies are 001-retail-foundation, 002-product-catalog, 003-stock-ledger, 004-packaging-bundles, 005-pricing, 006-orders, 007-register, 008-storefront, 009-fulfillment, 010-channel-outbox, 011-ebay, 012-amazon, 013-walmart, 014-reporting, 015-legacy-import.

## Constitution Check

Pre-design and post-design checks pass for local scope. I–IV require atomic inventory, integer cents, tenant policies and retries. V–VII and XII require constrained allocations, durable recovery and tenant exports before adoption. The local implementation uses simulation and excludes live writes, a real switch and subsequent card singles work. VIII–XI require isolated demo identities, keyboard and touch flows, executable checks and a simple shared database. No release or provider claims.

## Project Structure

The API module is apps/api/src/pilot.ts. Shared contracts live in packages/contracts/src/index.ts, staff views in apps/web/app and migrations in db. See [data model](data-model.md), [decision](research.md), [HTTP contract](contracts/http.md) and [walkthrough](quickstart.md).

## Verification and recovery

Run pnpm test against a new local fixture, pnpm typecheck and pnpm e2e in desktop and phone viewports. Require correct scoped behavior on success and no partial writes on failures. Keep the demo database separate. Failed migrations must roll back. Stop local processes and preserve existing data on failure. No inherited production state or external rollout.

## Complexity Tracking

No constitutional exceptions.
