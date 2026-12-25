import type { Line, Sku } from './index.js';
export function capacity(parts: Line[], items: Map<string, Sku>) {
  if (parts.length === 0) return 0;
  return Math.min(...parts.map((c) => Math.floor((items.get(c.skuId)?.available ?? 0) / c.quantity)));
}
export function demand(lines: Line[], items: Map<string, Sku>) {
  const sums = new Map<string, number>();
  for (const line of lines) {
    const offer = items.get(line.skuId);
    if (!offer) throw Error('Unknown product.');
    const parts = offer.kind === 'bundle' ? offer.components : [{ skuId: line.skuId, quantity: 1 }];
    if (!parts.length) throw Error('This bundle has no components.');
    for (const part of parts) {
      const sum = (sums.get(part.skuId) ?? 0) + part.quantity * line.quantity;
      if (!Number.isSafeInteger(sum) || sum <= 0) throw Error('Invalid quantity.');
      sums.set(part.skuId, sum);
    }
  }
  return Array.from(sums, ([skuId, quantity]) => ({ skuId, quantity })).sort((a, b) =>
    a.skuId.localeCompare(b.skuId),
  );
}
