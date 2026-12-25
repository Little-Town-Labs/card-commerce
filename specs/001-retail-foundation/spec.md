# Feature Specification · 001 Retailer and staff administration

Created 2026-12-24 · Local inventory milestone

Establish the retailer, staff, role and location boundary before touching stock.

## User Scenarios & Testing

### User Story 1 — Set up a retailer (Priority P1)

An owner creates a separate retailer with a first location, then manages its settings and locations.

**Independent acceptance test**

From the sample owner, create Sunrise Cards with Downtown as its initial store. Rename the store, select a time zone and add West. Reopen the workspace and find both with USD pricing.

### User Story 2 — Give staff limited access (Priority P2)

An owner issues an invitation, onboards a staff member locally and changes or revokes permissions.

**Independent acceptance test**

Invite a cashier. Accept the invitation once, demonstrate that the cashier cannot change a store, then disable access and retry with the old session.

### User Story 3 — Keep businesses separate (Priority P3)

An operator sees only the active membership and an owner can explain administrative changes.

**Independent acceptance test**

Change between two sample identities. Neither can retrieve the other’s locations, staff or activity by substituting an identifier. Confirm the original owner can see the actor and action.

### Edge Cases

Reject blank names, invalid time zones, duplicate locations within a business and reused invitations. A revoked user must lose access even with an old session. Current owners cannot demote or disable themselves.

## Requirements

### Functional Requirements

- **FR-001** A local owner can create a retailer with one location and update its name and time zone. The pilot uses USD. Owners and managers can add named locations and switch the active view.
- **FR-002** An owner can issue a single-use local invitation for a unique staff email with manager, inventory, cashier or fulfillment access. Owners can change or disable non-owner memberships. No external mail is sent.
- **FR-003** Only the owner manages staff or changes retailer settings. Managers may manage locations, products and stock. Inventory staff may manage products and stock. Cashiers may sell and reserve. Fulfillment can view products and availability. Owners and managers may sell and reserve. All accesses require active membership.
- **FR-004** Each read and change must remain within one retailer, including guessed identifiers and reuse of a connection after failure. Record administrative changes with time, actor and subject. Store no invitation secret in activity.
- **FR-005** A new local session must clearly disclose the synthetic workspace. Provide touch and keyboard navigation, explicit failure feedback, and no live provider access.

### Key Entities

Retailer owns locations, memberships, invitations and activity. A session selects one membership. A location belongs to one retailer.

## Success Criteria

### Measurable Outcomes

Two independent retailers can reuse a location name. All five roles see their allowed operations and every tested cross-retailer request is refused or empty. A redeemed invitation cannot be reused and a disabled employee is denied on the next action.

## Assumptions

One US store to pilot. A second fictional retailer proves separation. An on-device invitation preview and a local identity switch simulate provider flows. Paid accounts, real sign-in, external invitations and commerce operations are out of this feature.

## Clarifications

### Session 2026-12-24

One pilot with isolation from day one. Use one owner per locally created retailer and fixed roles for the pilot. A blank workspace must be usable without importing records. No critical scope ambiguity remains for the local demonstration.
