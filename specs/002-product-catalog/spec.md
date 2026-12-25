# Feature Specification · 002 Sealed goods and accessories

Created 2026-12-24 · Local inventory milestone

Create and maintain products once, then find the exact physical SKU quickly.

## User Scenarios & Testing

### User Story 1 — Create a product (Priority P1)

Staff create sealed merchandise or an accessory with a first variant.

**Independent acceptance test**

Add a box, its SKU, optional barcode, illustration, collection and $89.95 price. Find it after refresh with zero stock.

### User Story 2 — Distinguish variants (Priority P2)

Staff add another color or configuration and edit its label and price.

**Independent acceptance test**

Add red and blue sleeves to one parent. Changing the blue price leaves red unchanged.

### User Story 3 — Find an item (Priority P3)

Cashiers search, filter and scan products.

**Independent acceptance test**

Scan a barcode, search by a partial title or SKU and filter by category. Clear an empty result to recover the list.

### Edge Cases

Do not collapse leading zeroes in a barcode. Reject repeated SKU or barcode identities within a retailer, invalid money and a variant under a different retailer. Editing a price must never change units.

## Requirements

### Functional Requirements

- **FR-001** Owners, managers and inventory staff can create a product with a name, category, collection, local illustration choice and one sellable SKU. Initial stock is zero.
- **FR-002** Each sellable variant has a stable identifier, a distinguishing name, a retailer-unique normalized SKU, optional unique barcode and nonnegative exact USD price. Other retailers may reuse these codes.
- **FR-003** Staff with catalog rights can add variants and edit descriptions and prices without rewriting stock or historical sale prices.
- **FR-004** All active staff can browse, filter by kind and search by name, SKU or barcode using keyboard or touch. A matching scan must identify one item unambiguously.

### Key Entities

Product groups related variants. A physical SKU can participate in inventory movements. Virtual offers receive distinct SKUs in feature 004.

## Success Criteria

### Measurable Outcomes

A two-color product yields two independently priced results. All matching scans select one variant, including a barcode starting with zero. Duplicate codes are refused without a partial product.

## Assumptions

The product illustration library is local. No provider images, individual collectible cards, remote pricing or marketplace publication.

## Clarifications

### Session 2026-12-24

Individually sold sealed packs are in scope. Collectible card singles, grading and TCGplayer follow the pilot. No critical scope ambiguity remains for the local demonstration.
