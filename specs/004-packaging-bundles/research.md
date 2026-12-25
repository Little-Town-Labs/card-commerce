# Design decision

A sealed case and a loose pack are independently countable. Immediate conversion supports multiple packaging levels and avoids unwarranted assembly. A virtual bundle computes min(floor(component availability / required units)). Selling multiple offers atomically requires aggregation before availability checks, even if each displayed offer would individually fit.

Review basis includes the independent R01 design checks, [pilot boundaries](../../docs/roadmap.md) and feature acceptance examples.
