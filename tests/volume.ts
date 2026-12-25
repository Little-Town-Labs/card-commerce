import pg from 'pg';
export async function seedLookup(retailer: { id: string }) {
  const socket = process.env.CARD_SOCKET;
  if (
    process.env.CARD_LOCAL !== 'synthetic' ||
    !socket ||
    !/^\/tmp\/card-pg-[A-Za-z0-9]{6}\/socket$/.test(socket)
  )
    throw Error('Isolated test socket required.');
  const client = new pg.Client({
    host: socket,
    user: 'card_app',
    database: 'postgres',
    port: 5432,
    ssl: false,
  });
  await client.connect();
  try {
    await client.query('BEGIN');
    await client.query("SELECT set_config('card.retailer',$1,true)", [retailer.id]);
    const product = await client.query(
      "INSERT INTO products(name,collection,kind) VALUES('Synthetic pack','Lookups','pack') RETURNING id",
    );
    await client.query(
      `WITH variants AS (
    INSERT INTO skus(product_id,variant,price_cents,art)
    SELECT $1::uuid, 'Variant '||i,499,'Violet' FROM generate_series(1,10000) AS i RETURNING id,variant)
    INSERT INTO sku_codes(sku_id,code,barcode)
    SELECT id,'LOAD-'||split_part(variant,' ',2),false FROM variants
    UNION ALL SELECT id,'0000'||split_part(variant,' ',2),true FROM variants`,
      [product.rows[0].id],
    );
    await client.query('COMMIT');
  } finally {
    await client.end();
  }
}
