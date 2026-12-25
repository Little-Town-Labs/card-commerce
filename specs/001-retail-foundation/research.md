# Design decision

The local synthetic identity adapter avoids real credentials and permits two isolated browser contexts. Application filtering alone can miss a query. Use a non-owner runtime role, transaction-local scope, restrictive views and database checks. No pool connection retains tenant state after commit or rollback. Use a private network-disabled PostgreSQL fixture. Neon and managed authentication remain deployment qualification work.

Review basis includes the independent R01 design checks, [pilot boundaries](../../docs/roadmap.md) and feature acceptance examples.
