# Data model

Extend sales through a one-to-one order record with channel, method, tax and delivery breakdown and immutable purchase lines including recipe, cost if known and quantities. order_events, payment_events and fulfillment_events keep append-only facts. Failed attempts can exist without an order. Compose quantities from events under the tenant lock. Receipt amounts use safe integer cents. Movement reversals aggregate the original recipe per physical SKU. Old test receipts remain readable.
