import { z } from 'zod';
export const amazonProfile = z.strictObject({
  asin: z.string().regex(/^[A-Z0-9]{10}$/),
  productType: z.string().regex(/^[A-Z][A-Z0-9_]{1,59}$/),
});
export const amazonExample: z.infer<typeof amazonProfile> = {
  asin: 'TEST000001',
  productType: 'COLLECTIBLE_CARD',
};
