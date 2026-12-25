# Implementation Plan · Retailer and staff administration

[Specification](spec.md) · 2026-12-24 · 001

## Summary

Retailer setup and a persistent desktop and mobile workspace shell. Loopback-only demonstration with explicit local identity selection, synthetic invite acceptance and an opaque, expiring HttpOnly session. A server-side session selects a member. Re-read its status for every request, including retries. Tenant-owned rows use forced row security and composite references. A narrowly scoped identity directory allows switching among the signed-in actor’s own stores. Do not trust client-supplied role or tenant headers.

## Technical Context

Node 24 and pnpm 11 workspace. TypeScript contracts with strict input validation, NestJS HTTP, Drizzle parameterized SQL against PostgreSQL 17, Next.js with React. UI and API run on loopback. Use a private Unix socket and a non-owner database role. Target the local pilot and synthetic fixtures. Dependencies are the approved constitution and local toolchain.

## Constitution Check

Pre-design and post-design checks pass for local scope. I–IV require atomic inventory, integer cents, tenant policies and retries. V–VII and XII keep provider writes, disconnected POS, complete data migration and cutover deferred to their roadmap stages. VIII–XI require isolated demo identities, keyboard and touch flows, executable checks and a simple shared database. No release or provider claims.

## Project Structure

The API module is apps/api/src/foundation.ts. Shared contracts live in packages/contracts/src/index.ts, storefront administration in apps/web/app and migrations in db. See [data model](data-model.md), [decision](research.md), [HTTP contract](contracts/http.md) and [walkthrough](quickstart.md).

## Verification and recovery

Run pnpm test against a new local fixture, pnpm typecheck and pnpm e2e in desktop and phone viewports. Require correct scoped behavior on success and no partial writes on failures. Keep the demo database separate. Failed migrations must roll back. Stop local processes and preserve existing data on failure. No inherited production state or external rollout.

## Complexity Tracking

No constitutional exceptions.
