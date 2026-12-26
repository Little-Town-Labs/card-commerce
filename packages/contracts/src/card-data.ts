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

const positiveId = z.int().positive().max(2147483647);
const text = z
  .string()
  .min(1)
  .max(180)
  .regex(/^[^\p{Cc}]+$/u);
export const liveKey = z.strictObject({ g: positiveId, p: positiveId, finish: text.max(48) });
export const legacyItem = liveKey.extend({
  name: text,
  code: text.max(64),
  number: text.nullable(),
  kind: z.enum(['sealed', 'printing']),
  cents: z.int().nonnegative().max(2147483647).nullable(),
  bps: z.int().min(-10000).max(2147483647).nullable(),
});
export function catalogUrl(p: number) {
  return 'https://tcgplayer-cdn.tcgplayer.com/product/' + p + '_200w.jpg';
}
export const liveItem = legacyItem
  .extend({ imageUrl: z.string().nullable() })
  .refine((row) => row.imageUrl === null || row.imageUrl === catalogUrl(row.p));
export type StaffImage = { p: number; imageUrl: string };
export const cardLanguages = {
  EN: 'English',
  JA: 'Japanese',
  FR: 'French',
  'ZH-CN': 'Simplified Chinese',
  'ZH-TW': 'Traditional Chinese',
  KO: 'Korean',
  TH: 'Thai',
  ID: 'Indonesian',
} as const;
export const cardConditions = {
  NM: 'Near Mint',
  LP: 'Lightly Played',
  MP: 'Moderately Played',
  HP: 'Heavily Played',
  DMG: 'Damaged',
} as const;
export const singleKey = liveKey.extend({
  language: z.enum(Object.keys(cardLanguages) as (keyof typeof cardLanguages)[]),
  condition: z.enum(Object.keys(cardConditions) as (keyof typeof cardConditions)[]),
});
export type SingleKey = z.infer<typeof singleKey>;
export function singleVariant(key: SingleKey) {
  return [key.finish, key.language, key.condition, 'ID ' + key.p].join(' · ');
}
export type LiveKey = z.infer<typeof liveKey>;
export type LiveItem = z.infer<typeof liveItem>;
export type MarketPage = {
  stamp: string | null;
  stale: boolean;
  items: LiveItem[];
  more: boolean;
  total: number;
};
export function retailKind(item: Pick<LiveItem, 'kind' | 'name'>) {
  if (item.kind !== 'sealed' || item.name.length > 90) return null;
  // A display, mixed listing or multiple pack must never become one unit.
  const title = item.name.replace(/\bBooster (Box Case|Box|Pack)$/i, '');
  if (
    !title.trim() ||
    /(?:\d\s*[x×]|[x×]\s*\d|\b\d+\s*[-:]?\s*$|\b(?:pair|triple|double|multiple|multi|two|three|four|five|six|ten)\b)/i.test(
      title,
    )
  )
    return null;
  if (
    /[+&\/\[\]]|\b(?:or|and|deck|bundle|display|case|box|pack|packs|booster|lot|set of|x\d+)\b/i.test(
      title,
    )
  )
    return null;
  if (/\bBooster Box Case$/i.test(item.name)) return 'case';
  if (/\bBooster Box$/i.test(item.name)) return 'box';
  if (/\bBooster Pack$/i.test(item.name)) return 'pack';
  return null;
}
