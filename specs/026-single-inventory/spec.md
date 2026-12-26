# Stage 3 · Individual One Piece inventory

A catalog operator uses the private live picker to identify a printing and confirms the physical copy's language and raw condition. The store retains control over the SKU, barcode, selling price and stock.

- FR1 Create a single from one current printing only. Use group, product ID and finish as the printing key. Distinguish alternate art with the same number, multiple finishes and unnumbered DON!! cards. Never infer language from a name or assign a default condition.
- FR2 Require an explicit language and raw condition (NM, LP, MP, HP or Damaged). One SKU per retailer, printing key, language and condition across locations. Further copies go through receiving. Reject duplicates atomically and isolate retailers.
- FR3 Show the durable identity in private inventory, search, reference details and owner export even when the reference disappears. Price and stock stay independent of market changes. No relabeling or detaching an existing single. No condition-based price estimate.
- FR4 Use existing receipt, count and transfer operations. Keep singles outside register, holds, checkout, bundles, packaging, storefront, channel publication and generic imports. Preserve sealed product workflows and private artwork controls.

No graded cards, scanning, image ingestion, customer artwork, hosted mutation, new source, or live sale.
