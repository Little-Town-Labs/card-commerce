# Design decision

R01 advises reusing once, expand and move under the retailer lock. Perform the confirmed-price check inside the replay boundary. Per-unit tax rounding means the last partial refund matches the original captured total exactly. Record decline attempts with a distinct replay identity. Shared-component reversals must combine demand before the ledger post. Preserve receipt history from 004.

Review basis includes the independent R01 design checks, [pilot boundaries](../../docs/roadmap.md) and feature acceptance examples.
