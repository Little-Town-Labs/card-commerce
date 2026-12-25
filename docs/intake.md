# Pilot inventory · local delivery contract

One store today reconciles three systems. Product creation, web sales, marketplace
publication and counter sales all consume the same goods. Counting sealed boxes and
their packs independently or copying counts between systems can promise missing stock.

The owner selected a single-store pilot with isolation from day one. The implementation
request adopts the 12-principle constitution and a local first milestone. Use the
[roadmap](roadmap.md) for sequencing and the [delivery record](../specs/001-retail-foundation/delivery.md)
for execution evidence. The greenfield project has no existing delivery to inherit.

Extending only the current storefront leaves marketplace and register stock with
other writers. Integrating the incumbent POS indefinitely would retain the replacement
dependency. An integrated ledger makes one component reservation authoritative,
including the case where two bundles draw from the last pack. The tradeoff is that
provider mapping, physical counts, outages and migration need explicit qualification.
Local simulation and a staged parallel run address different parts of that risk.

## Incumbent systems confirmed by the owner

The current inventory service is Cart.com. The web store uses Shopify. The checkout
system is Lightspeed. The exact Lightspeed edition, payment contract, reader and
peripheral models are unconfirmed. Plan an export rehearsal for Cart.com and a
device qualification session for Lightspeed replacement. Keep all three systems
operating until the parallel pilot and a separately authorized simultaneous switch.
