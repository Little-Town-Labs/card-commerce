import { z } from 'zod';
const policy = z.string().regex(/^[A-Z0-9_-]{1,48}$/);
export const ebayProfile = z.strictObject({
  marketplaceId: z.literal('EBAY_US'),
  format: z.literal('FIXED_PRICE'),
  categoryId: z.string().regex(/^[1-9][0-9]{0,9}$/),
  merchantLocationKey: policy,
  paymentPolicyId: policy,
  fulfillmentPolicyId: policy,
  returnPolicyId: policy,
});
export const ebayExample: z.infer<typeof ebayProfile> = {
  marketplaceId: 'EBAY_US',
  format: 'FIXED_PRICE',
  categoryId: '10001',
  merchantLocationKey: 'DEMO-STORE',
  paymentPolicyId: 'PAY-101',
  fulfillmentPolicyId: 'SHIP-102',
  returnPolicyId: 'RET-103',
};
