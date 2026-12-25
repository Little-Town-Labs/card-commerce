-- Reviewed proposals are immutable. Only a separate commit may create merchandise.
CREATE TABLE import_reviews (
 retailer_id uuid NOT NULL DEFAULT current_retailer(),
 id uuid NOT NULL,
 location_id uuid NOT NULL,
 member_id uuid NOT NULL,
 observations jsonb NOT NULL CHECK(jsonb_array_length(observations) BETWEEN 1 AND 96),
 decisions jsonb NOT NULL CHECK(jsonb_typeof(decisions)='array'),
 items jsonb NOT NULL CHECK(jsonb_array_length(items) BETWEEN 1 AND 96),
 reviewed_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 PRIMARY KEY(retailer_id,id),
 UNIQUE(retailer_id,id,location_id),
 FOREIGN KEY(retailer_id,location_id) REFERENCES locations(retailer_id,id),
 FOREIGN KEY(retailer_id,member_id) REFERENCES members(retailer_id,id),
 FOREIGN KEY(retailer_id,id) REFERENCES operations(retailer_id,id) DEFERRABLE INITIALLY DEFERRED
);

CREATE TABLE import_batches (
 retailer_id uuid NOT NULL DEFAULT current_retailer(),
 id uuid NOT NULL,
 review_id uuid NOT NULL,
 location_id uuid NOT NULL,
 member_id uuid NOT NULL,
 applied_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 PRIMARY KEY(retailer_id,id),
 UNIQUE(retailer_id,review_id),
 FOREIGN KEY(retailer_id,review_id,location_id) REFERENCES import_reviews(retailer_id,id,location_id),
 FOREIGN KEY(retailer_id,member_id) REFERENCES members(retailer_id,id),
 FOREIGN KEY(retailer_id,id) REFERENCES operations(retailer_id,id) DEFERRABLE INITIALLY DEFERRED
);

CREATE TABLE import_products (
 retailer_id uuid NOT NULL DEFAULT current_retailer(),
 batch_id uuid NOT NULL,
 product_key text NOT NULL,
 product_id uuid NOT NULL,
 PRIMARY KEY(retailer_id,product_key),
 UNIQUE(retailer_id,product_id),
 FOREIGN KEY(retailer_id,batch_id) REFERENCES import_batches(retailer_id,id),
 FOREIGN KEY(retailer_id,product_id) REFERENCES products(retailer_id,id)
);

CREATE TABLE import_links (
 retailer_id uuid NOT NULL DEFAULT current_retailer(),
 batch_id uuid NOT NULL,
 source text NOT NULL CHECK(source IN ('Cart.com','Shopify','Lightspeed')),
 source_id text NOT NULL,
 sku_id uuid NOT NULL,
 original_code text NOT NULL,
 PRIMARY KEY(retailer_id,source,source_id),
 UNIQUE(retailer_id,source,sku_id),
 FOREIGN KEY(retailer_id,batch_id) REFERENCES import_batches(retailer_id,id),
 FOREIGN KEY(retailer_id,sku_id) REFERENCES skus(retailer_id,id)
);
SELECT secure_table(t::regclass) FROM unnest(ARRAY['import_reviews','import_batches','import_products','import_links']) t;
GRANT SELECT,INSERT ON import_reviews,import_batches,import_products,import_links TO card_app;
