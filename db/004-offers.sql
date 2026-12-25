CREATE TABLE packaging (
 retailer_id uuid NOT NULL DEFAULT current_retailer(),
 parent_id uuid NOT NULL,
 child_id uuid NOT NULL,
 units integer NOT NULL CHECK(units BETWEEN 1 AND 1000000),
 PRIMARY KEY(retailer_id,parent_id),
 FOREIGN KEY(retailer_id,parent_id) REFERENCES skus(retailer_id,id),
 FOREIGN KEY(retailer_id,child_id) REFERENCES skus(retailer_id,id),
 CHECK(parent_id<>child_id)
);
CREATE TABLE components (
 retailer_id uuid NOT NULL DEFAULT current_retailer(),
 offer_id uuid NOT NULL,
 sku_id uuid NOT NULL,
 quantity integer NOT NULL CHECK(quantity BETWEEN 1 AND 9999),
 PRIMARY KEY(retailer_id,offer_id,sku_id),
 FOREIGN KEY(retailer_id,offer_id) REFERENCES skus(retailer_id,id),
 FOREIGN KEY(retailer_id,sku_id) REFERENCES skus(retailer_id,id),
 CHECK(offer_id<>sku_id)
);
CREATE TABLE sales (
 retailer_id uuid NOT NULL DEFAULT current_retailer(),
 id uuid NOT NULL,
 location_id uuid NOT NULL,
 member_id uuid NOT NULL,
 hold_id uuid,
 actor text NOT NULL,
 location text NOT NULL,
 lines jsonb NOT NULL CHECK(jsonb_array_length(lines)>0),
 total_cents bigint NOT NULL CHECK (total_cents BETWEEN 0 AND 9007199254740991),
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 PRIMARY KEY(retailer_id,id),
 UNIQUE(retailer_id,hold_id),
 FOREIGN KEY(retailer_id,location_id) REFERENCES locations(retailer_id,id),
 FOREIGN KEY(retailer_id,member_id) REFERENCES members(retailer_id,id),
 FOREIGN KEY(retailer_id,hold_id) REFERENCES holds(retailer_id,id),
 FOREIGN KEY(retailer_id,id) REFERENCES operations(retailer_id,id) DEFERRABLE INITIALLY DEFERRED
);
CREATE INDEX sales_by_location ON sales(retailer_id,location_id,created_at DESC);
SELECT secure_table(t::regclass) FROM unnest(ARRAY['packaging','components','sales']) t;
GRANT SELECT,INSERT ON packaging,components,sales TO card_app;
