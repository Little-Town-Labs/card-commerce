import { z } from 'zod';
export const gtin14 = z
  .string()
  .regex(/^[0-9]{14}$/)
  .refine(
    (value) =>
      value !== '00000000000000' &&
      [...value].reduce((sum, n, i) => sum + Number(n) * (i % 2 ? 1 : 3), 0) % 10 === 0,
  );
export const walmartProfile = z.strictObject({
  gtin: gtin14,
  productType: z.string().regex(/^[A-Za-z][A-Za-z0-9 &-]{1,59}$/),
  shipNode: z.string().regex(/^[A-Za-z0-9][A-Za-z0-9_-]{0,47}$/),
});
export const walmartExample: z.infer<typeof walmartProfile> = {
  gtin: '99900000000014',
  productType: 'Trading Cards',
  shipNode: 'TEST-NODE',
};

const itemExample = z.object({
  feedType: z.literal('MP_ITEM'),
  itemSetup: z.object({ MPItem: z.array(z.unknown()).length(1) }),
  nodeInventory: z.record(z.string(), z.unknown()),
});
export function sampleFeed(messages: Record<string, unknown>[]) {
  const rows = messages.map((m) => itemExample.parse(m));
  return {
    simulation: true,
    feedType: 'MP_ITEM',
    currency: 'USD',
    itemSetup: { MPItem: rows.flatMap((r) => r.itemSetup.MPItem) },
    inventory: rows.map((r) => r.nodeInventory),
  };
}
