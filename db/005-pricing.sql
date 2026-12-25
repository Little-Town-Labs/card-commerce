CREATE TABLE sku_pricing (
 retailer_id uuid NOT NULL DEFAULT current_retailer(),
 sku_id uuid NOT NULL,
 version integer NOT NULL CHECK(version>0),
 cost_cents integer CHECK(cost_cents BETWEEN 0 AND 99999999),
 rules jsonb NOT NULL DEFAULT '{}' CHECK (jsonb_typeof(rules)='object'),
 PRIMARY KEY(retailer_id,sku_id),
 FOREIGN KEY(retailer_id,sku_id) REFERENCES skus(retailer_id,id)
);
SELECT secure_table('sku_pricing');
GRANT SELECT,INSERT,UPDATE ON sku_pricing TO card_app;
