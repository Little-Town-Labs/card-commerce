# Design decision

R01 requires non-expiring allocations rather than temporary holds, immutable price snapshots, strictly ordered replay, no automatic restock on later decline and checks for lost acknowledgments. Test pure sale and shift transitions, SQLite recovery, browser storage serialization across tabs, the central ledger and recovery after disconnection. Browser device qualification is limited to isolated synthetic data. Test reader mode starts off. Never promise offline support for the current Lightspeed hardware.

Review basis includes the independent R01 design checks, [pilot boundaries](../../docs/roadmap.md) and feature acceptance examples.
