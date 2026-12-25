# Data model

packaging specifies an acyclic parent, immediate child and yield. components links an offer SKU to unique physical SKUs with integer quantities. Each sale snapshots its offered lines, actor, location and total. Movements refer to consumed physical components. Hold redemption must validate actor, basket, location and active expiry, accounting for the matching reservation once.
