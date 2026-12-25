import { randomBytes, randomUUID } from 'node:crypto';
import { quote, testBuyers, testDestinations, type ShopConfig, type Shop } from '@card/contracts';
import { stockItem, type Client } from './support.ts';

export const guestCode = () => randomBytes(32).toString('hex');
export async function shopFixture(
  api: { store(): Promise<{ owner: Client; locationId: string }> },
  quantity = 10,
) {
  const { owner, locationId } = await api.store();
  const skuId = await stockItem(owner, locationId, 'SKY', quantity);
  const slug = 'shop-' + randomUUID();
  const config: ShopConfig = {
    slug,
    locationId,
    name: 'Sky Cards',
    theme: 'forest',
    headline: 'Shop the new collection',
    shippingCents: 550,
    skuIds: [skuId],
    enabled: true,
    version: 0,
  };
  const site = '/shops/' + slug;
  await owner.post('/storefront', config);
  const shop: Shop = await owner.get(site);
  const buyer = guestCode();
  return { owner, locationId, skuId, config, site, shop, buyer };
}
export function guestOrder(
  shop: Shop,
  lines: { skuId: string; quantity: number }[],
  delivery: 'shipping' | 'pickup' = 'pickup',
) {
  const quoted = lines.map((l) => ({
    ...l,
    priceCents: shop.items.find((i) => i.id === l.skuId)?.priceCents ?? 499,
  }));
  return {
    delivery,
    items: lines,
    buyer: testBuyers[0],
    destination: delivery === 'pickup' ? null : testDestinations[0],
    version: shop.version,
    quote: quote(quoted, shop.taxBps, delivery === 'pickup' ? 0 : shop.shippingCents),
  };
}
export async function guest(
  url: string,
  path: string,
  proof: string,
  body?: unknown,
  operation: string = randomUUID(),
) {
  const response = await fetch(url + path, {
    method: body ? 'POST' : 'GET',
    headers: {
      'x-card-action': '1',
      'x-order-proof': proof,
      'content-type': 'application/json',
      'idempotency-key': operation,
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: response.status, data: await response.json() };
}
