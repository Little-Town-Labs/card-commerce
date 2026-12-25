-- Evidence only. No write permission on operational records is added here.
CREATE TABLE pilot_comparisons (
 retailer_id uuid NOT NULL DEFAULT current_retailer(),
 id uuid NOT NULL,
 sequence bigint GENERATED ALWAYS AS IDENTITY,
 location_id uuid NOT NULL,
 member_id uuid NOT NULL,
 source text NOT NULL CHECK(source IN ('Cart.com','Shopify','Lightspeed')),
 day date NOT NULL,
 timezone text NOT NULL,
 reference text NOT NULL,
 observation jsonb NOT NULL,
 identities jsonb NOT NULL,
 recorded_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 PRIMARY KEY(retailer_id,id),
 UNIQUE(retailer_id,location_id,source,reference),
 FOREIGN KEY(retailer_id,location_id) REFERENCES locations(retailer_id,id),
 FOREIGN KEY(retailer_id,member_id) REFERENCES members(retailer_id,id),
 FOREIGN KEY(retailer_id,id) REFERENCES operations(retailer_id,id) DEFERRABLE INITIALLY DEFERRED
);
CREATE INDEX comparison_days ON pilot_comparisons(retailer_id,location_id,day,source,sequence DESC);

CREATE TABLE pilot_checkpoints (
 retailer_id uuid NOT NULL DEFAULT current_retailer(),
 id uuid NOT NULL,
 sequence bigint GENERATED ALWAYS AS IDENTITY,
 location_id uuid NOT NULL,
 member_id uuid NOT NULL,
 timezone text NOT NULL,
 boundary jsonb NOT NULL,
 position jsonb NOT NULL,
 recorded_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 PRIMARY KEY(retailer_id,id),
 UNIQUE(retailer_id,location_id,id),
 FOREIGN KEY(retailer_id,location_id) REFERENCES locations(retailer_id,id),
 FOREIGN KEY(retailer_id,member_id) REFERENCES members(retailer_id,id),
 FOREIGN KEY(retailer_id,id) REFERENCES operations(retailer_id,id) DEFERRABLE INITIALLY DEFERRED
);
CREATE TABLE pilot_rehearsals (
 retailer_id uuid NOT NULL DEFAULT current_retailer(),
 id uuid NOT NULL,
 sequence bigint GENERATED ALWAYS AS IDENTITY,
 location_id uuid NOT NULL,
 member_id uuid NOT NULL,
 checkpoint_id uuid NOT NULL,
 boundary jsonb NOT NULL,
 position jsonb NOT NULL,
 operations jsonb NOT NULL,
 differences jsonb NOT NULL,
 recorded_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 PRIMARY KEY(retailer_id,id),
 FOREIGN KEY(retailer_id,location_id,checkpoint_id) REFERENCES pilot_checkpoints(retailer_id,location_id,id),
 FOREIGN KEY(retailer_id,member_id) REFERENCES members(retailer_id,id),
 FOREIGN KEY(retailer_id,id) REFERENCES operations(retailer_id,id) DEFERRABLE INITIALLY DEFERRED
);
SELECT secure_table(t::regclass) FROM unnest(ARRAY['pilot_comparisons','pilot_checkpoints','pilot_rehearsals']) t;
GRANT SELECT,INSERT ON pilot_comparisons,pilot_checkpoints,pilot_rehearsals TO card_app;
