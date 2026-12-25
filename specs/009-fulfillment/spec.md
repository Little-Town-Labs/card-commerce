# Feature Specification · 009 Shipping and local pickup

Created 2026-12-24 · Local selling milestone

Give staff an accurate queue of what remains to pack, ship or hand over without reducing the same stock twice.

## User Scenarios & Testing

### User Story 1 — Ship part of an order (Priority P1)

A fulfillment worker can prepare and ship one or more outstanding units and record tracking.

**Independent acceptance test**

Buy three items for shipping, prepare and ship two with fictional tracking. Confirm that one remains and that neither preparation nor shipping reduces stock again.

### User Story 2 — Hand over local pickup (Priority P2)

A fulfillment worker stages the order for pickup before handing it over.

**Independent acceptance test**

Create a pickup order. Reject shipping and early collection. Mark it ready, collect it once, and reject repeated collection. Check the buyer's status.

### User Story 3 — Cancel remaining quantities (Priority P3)

A manager cancels unfulfilled units and reconciles stock and tender.

**Independent acceptance test**

Cancel the remaining item in the partially shipped order. Refund its original taxable amount and return its components. In a fully canceled unshipped order also refund the delivery fee. Check the quantity and payment histories.

### Edge Cases

Handle competing cancellation and handover, duplicate tracking submissions, missing carrier details, partial returns after shipment, wrong location, unrelated order references and forbidden roles. Never cancel an item already handed over.

## Requirements

### Functional Requirements

- **FR-001** Owners, managers and fulfillment workers may see and advance the fulfillment queue within their store. Other roles cannot ship or hand over. Display method, outstanding line quantities and fictional pickup or shipment information.
- **FR-002** Require preparation before shipment or collection. Permit partial handover and retain carrier and tracking details for each simulated shipment. Require the correct method and reject actions above remaining quantities.
- **FR-003** Permit owners and managers to cancel only unfulfilled quantities with a reason. Reverse their recorded tender and restore the original components. Return the delivery fee once when the entire unshipped order is canceled.
- **FR-004** Track fulfillment and financial changes separately and idempotently. Never deduct stock again on fulfillment. Include status in staff and guest views. A new return applies only to quantities handed over.
- **FR-005** Every action must be attributable to the retailer, order and operator. Concurrent actions cannot cancel and hand over the same unit. Preserve a reconciled timeline on retries.

### Key Entities

An order line has ordered, prepared, handed-over, canceled and returned quantities. Fulfillment steps refer to actual order lines with a method. Shipment details belong only to that order. Cancellation and refunds are separate recorded events.

## Success Criteria

### Measurable Outcomes

The three-item shipment reconciles to two shipped and one canceled. Stock and net payment match only the two shipped lines and the delivery fee. A fully canceled order leaves no merchandise or fee charged. Repeated pickup has no effect.

## Assumptions

The US pilot ships from one selected location and also offers pickup. Simulate fulfillment only. No labels purchased, customer messages, carrier bookings, international or split-location fulfillment.

## Clarifications

### Session 2026-12-24

Shipping and pickup use the same ledger. Staging is reversible through cancellation before handover. Partial returns after handover follow the return rules in 006. Built-in tracking is illustrative. No critical scope ambiguity remains for the local demonstration.
