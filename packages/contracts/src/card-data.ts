import { z } from 'zod';

const label = z.string().trim().min(1).max(90);
const product = z.strictObject({
  id: label,
  set: z.literal('OP18'),
  language: z.literal('en'),
  name: label,
  finish: label,
  variant: label,
  marketCents: z.int().positive().nullable(),
  change7dBps: z.int().min(-10000).nullable(),
  stale: z.boolean(),
});

export const cardPage = z
  .strictObject({
    version: z.literal(1),
    source: z.literal('fixture'),
    game: z.literal('one-piece'),
    currency: z.literal('USD'),
    asOf: z.iso.date(),
    nextCursor: z.null(),
    products: z
      .array(
        z.discriminatedUnion('kind', [
          product.extend({ kind: z.literal('sealed'), number: z.null() }),
          product.extend({
            kind: z.literal('printing'),
            number: label.nullable(),
            cardType: z.enum(['DON!!', 'Leader']).optional(),
          }),
        ]),
      )
      .max(100),
  })
  .refine(({ products }) => new Set(products.map((p) => p.id)).size === products.length);
export type CardPage = z.infer<typeof cardPage>;
export type CardPack = Extract<CardPage['products'][number], { kind: 'sealed' }>;
