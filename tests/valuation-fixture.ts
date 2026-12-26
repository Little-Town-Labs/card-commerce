import { standardRule } from '@card/contracts';
import { fixtureEdit, type Client } from './support.ts';
export async function seedValues(owner: Client, locationId: string) {
  if (!process.env.CARD_SOCKET?.startsWith('/') || process.env.CARD_LOCAL !== 'synthetic')
    throw Error('Disposable local database required');
  await fixtureEdit(
    `
 INSERT INTO card_reference.publication(singleton,stamp,total,digest,version) VALUES(true,now(),4,repeat('a',64),2) ON CONFLICT(singleton) DO UPDATE SET stamp=excluded.stamp;
 INSERT INTO card_reference.items(g,p,finish,name,code,number,kind,cents,bps) VALUES
 (881,801,'Foil','Horizon','OP12','OP12-009','printing',2750,425),
 (881,801,'Normal','Horizon','OP12','OP12-009','printing',400,20),
 (882,802,'Normal','Ocean Tide','OP13','OP13-014','printing',950,-360),
 (882,803,'Normal','DON!!','OP13',null,'printing',null,null) ON CONFLICT DO NOTHING;
 INSERT INTO card_reference.daily_prices SELECT (now() AT TIME ZONE 'UTC')::date-d,g,p,finish,cents-d*2+round(55*sin(d*.5))::int
 FROM card_reference.items CROSS JOIN generate_series(1,89) d WHERE g IN (881,882) AND cents>0 AND NOT (p=802 AND d=4) ON CONFLICT DO NOTHING;`,
    [],
  );
  const ids: string[] = [];
  for (const [g, p, finish, condition, quantity, costCents, priceCents] of [
    [881, 801, 'Foil', 'NM', 4, 1500, 3000],
    [882, 802, 'Normal', 'LP', 3, null, 1200],
    [882, 803, 'Normal', 'NM', 1, 0, 200],
  ] as const) {
    const { id } = await owner.post('/products/single', {
      reference: { g, p, finish, language: 'EN', condition },
      code: 'SINGLE' + p,
      art: 'Ocean',
      priceCents,
      barcode: null,
    });
    await owner.post('/stock', { locationId, skuId: id, action: 'receive', quantity });
    if (costCents !== null)
      await owner.post('/pricing', {
        skuId: id,
        version: 0,
        channel: 'web',
        costCents,
        rule: standardRule,
      });
    ids.push(id);
  }
  return ids;
}
