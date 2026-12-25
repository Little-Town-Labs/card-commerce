import { z } from 'zod';
import { id, label } from './identity.js';
import { selectedUnits } from './orders.js';
const base = z.strictObject({ locationId: id, items: selectedUnits });
export const carriers = ['USPS', 'UPS', 'FedEx', 'Test carrier'] as const;
export const fulfillmentInput = z.discriminatedUnion('action', [
  base.extend({ action: z.literal('prepare') }),
  base.extend({ action: z.literal('collect') }),
  base.extend({
    action: z.literal('ship'),
    carrier: z.enum(carriers),
    tracking: z
      .string()
      .trim()
      .min(3)
      .max(50)
      .regex(/^[A-Za-z0-9-]+$/),
  }),
  base.extend({ action: z.literal('cancel'), reason: label }),
]);
export type Fulfill = z.infer<typeof fulfillmentInput>;
