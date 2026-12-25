import { z } from 'zod';
import { code, id, label } from './identity.js';
import { unitAmount } from './pricing.js';

export const sourceSystems = ['Cart.com', 'Shopify', 'Lightspeed'] as const;
export const sourceSystem = z.enum(sourceSystems);
export type SourceSystem = z.infer<typeof sourceSystem>;
export const externalId = z
  .string()
  .min(1)
  .max(70)
  .regex(/^[a-zA-Z0-9_][a-zA-Z0-9_.:/-]*$/);
export const importLimit = 40 * 1024;
// Reject controls and unpaired surrogates on the raw sample. Trimming may
// otherwise hide them before validation or send malformed text to JSONB.
const rawText = z.string().regex(/^[^\p{Cc}\p{Cs}]*$/u);
const importLabel = rawText.pipe(label);
const importCode = rawText.pipe(code);
export const observation = z.strictObject({
  source: sourceSystem,
  sourceId: externalId,
  productKey: importCode,
  code: importCode,
  barcode: importCode.nullable(),
  name: importLabel,
  collection: importLabel,
  variant: importLabel,
  kind: importLabel,
  quantity: z.number().int().min(0).max(1000000),
  priceCents: unitAmount,
});
export const importRows = z.array(observation).min(1).max(96);
export type Observation = z.infer<typeof observation>;
export const importPreview = z.strictObject({ locationId: id, rows: importRows });
export const importChoice = z.strictObject({
  code: importCode,
  source: sourceSystem,
  reason: importLabel,
});
export const importReview = importPreview.extend({
  preview: z.string().regex(/^[a-f0-9]{64}$/),
  choices: z.array(importChoice).max(96),
});
export const applyImport = z.strictObject({ locationId: id, reviewId: id });
export type Batch = z.infer<typeof importPreview>;
export type Choice = z.infer<typeof importChoice>;
export type ReviewRequest = z.infer<typeof importReview>;
export type ProposedGroup = { code: string; rows: Observation[]; issues: string[]; blockers: string[] };
export type ImportPreview = { groups: ProposedGroup[]; blocked: boolean; preview: string };
export type SelectedItem = Observation & { reason: string; differences: string[] };
export type ReviewedImport = {
  reviewId: string;
  locationId: string;
  items: SelectedItem[];
  rows: Observation[];
};
export type CommittedImport = ReviewedImport & { id: string; appliedAt: string; actor: string };

function examples(
  productKey: string,
  code: string,
  name: string,
  variant: string,
  kind: string,
  priceCents: number,
  quantity: number,
  barcode: string,
): Observation[] {
  return sourceSystems.map((source, index) => ({
    source,
    sourceId: ['CRT', 'WEB', 'POS'][index] + '-' + code,
    productKey,
    code,
    name,
    variant,
    kind,
    collection: 'Sample series',
    priceCents,
    quantity,
    barcode,
  }));
}
export function sampleImport(): Observation[] {
  const rows = [
    ...examples('PRISM', 'PRISM-BX', 'Prism booster box', 'Standard', 'box', 8999, 6, '990001'),
    ...examples('NIMBUS', 'NIMBUS-M', 'Nimbus sleeves', 'Mint', 'sleeves', 899, 20, '990002'),
    ...examples('NIMBUS', 'NIMBUS-B', 'Nimbus sleeves', 'Black', 'sleeves', 899, 15, '990003'),
  ];
  rows[1]!.quantity = 5;
  return rows;
}
