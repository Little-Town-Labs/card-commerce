CREATE TABLE products (
 retailer_id uuid NOT NULL DEFAULT current_retailer() REFERENCES retailers,
 id uuid NOT NULL DEFAULT gen_random_uuid(),
 name text NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 90),
 collection text NOT NULL,
 kind text NOT NULL CHECK (kind IN ('pack','box','case','deck','sleeves','accessory','bundle')),
 PRIMARY KEY (retailer_id,id)
);

CREATE TABLE skus (
 retailer_id uuid NOT NULL DEFAULT current_retailer(),
 id uuid NOT NULL DEFAULT gen_random_uuid(),
 product_id uuid NOT NULL,
 variant text NOT NULL,
 price_cents integer NOT NULL CHECK(price_cents BETWEEN 0 AND 99999999),
 art text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 PRIMARY KEY (retailer_id,id),
 FOREIGN KEY (retailer_id,product_id) REFERENCES products(retailer_id,id)
);
CREATE UNIQUE INDEX unique_variants ON skus(retailer_id,product_id,lower(variant));

-- A code can never resolve to two SKUs, even across the barcode/SKU boundary.
CREATE TABLE sku_codes (
 retailer_id uuid NOT NULL DEFAULT current_retailer(),
 sku_id uuid NOT NULL,
 code text NOT NULL CHECK(code ~ '^[A-Z0-9._/-]{1,48}$'),
 barcode boolean NOT NULL,
 PRIMARY KEY (retailer_id,code),
 UNIQUE(retailer_id,sku_id,barcode),
 FOREIGN KEY (retailer_id,sku_id) REFERENCES skus(retailer_id,id)
);
SELECT secure_table(t::regclass) FROM unnest(ARRAY['products','skus','sku_codes']) t;
GRANT SELECT,INSERT ON products,skus,sku_codes TO card_app;
GRANT UPDATE(name,collection) ON products TO card_app;
GRANT UPDATE(variant,art,price_cents) ON skus TO card_app;
GRANT DELETE ON sku_codes TO card_app;

CREATE VIEW catalog WITH (security_invoker=true) AS
 SELECT s.retailer_id,s.id,s.product_id AS "productId",p.name,p.collection,p.kind,s.variant,s.art,
 c.code,b.code AS barcode,s.price_cents AS "priceCents",s.created_at
 FROM skus s JOIN products p ON p.retailer_id=s.retailer_id AND p.id=s.product_id
 JOIN sku_codes c ON c.retailer_id=s.retailer_id AND c.sku_id=s.id AND NOT c.barcode
 LEFT JOIN sku_codes b ON b.retailer_id=s.retailer_id AND b.sku_id=s.id AND b.barcode;
GRANT SELECT ON catalog TO card_app;
