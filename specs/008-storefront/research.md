# Design decision

R01 advises a distinct actor and narrow guest projections. Resolve the slug, enter row security scope, lock for checkout and revalidate shop and offers. Keep guest secret material out of request/result journals, query strings and history, allow the same guest to recover a response after a disconnect, and prevent reusing an operation as a different guest. Use explicit test destinations instead of asking for real addresses.

Review basis includes the independent R01 design checks, [pilot boundaries](../../docs/roadmap.md) and feature acceptance examples.
