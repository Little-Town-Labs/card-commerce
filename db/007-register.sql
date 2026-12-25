CREATE TABLE register_shifts (
 retailer_id uuid NOT NULL DEFAULT current_retailer(),
 id uuid NOT NULL,
 location_id uuid NOT NULL,
 member_id uuid NOT NULL,
 device_digest text NOT NULL,
 name text NOT NULL,
 issued jsonb NOT NULL,
 frozen_prices jsonb NOT NULL,
 opened_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 closed_at timestamptz,
 counted_cents bigint CHECK(counted_cents BETWEEN 0 AND 9007199254740991),
 expected_cents bigint,
 PRIMARY KEY(retailer_id,id),
 FOREIGN KEY(retailer_id,location_id) REFERENCES locations(retailer_id,id),
 FOREIGN KEY(retailer_id,member_id) REFERENCES members(retailer_id,id),
 FOREIGN KEY(retailer_id,id) REFERENCES operations(retailer_id,id) DEFERRABLE INITIALLY DEFERRED,
 CHECK((closed_at IS NULL)=(counted_cents IS NULL) AND (closed_at IS NULL)=(expected_cents IS NULL))
);
CREATE UNIQUE INDEX one_shift_per_device ON register_shifts(retailer_id,device_digest) WHERE closed_at IS NULL;
CREATE UNIQUE INDEX one_shift_per_operator ON register_shifts(retailer_id,member_id) WHERE closed_at IS NULL;

CREATE TABLE register_units (
 retailer_id uuid NOT NULL DEFAULT current_retailer(),
 shift_id uuid NOT NULL,
 sku_id uuid NOT NULL,
 issued integer NOT NULL CHECK(issued BETWEEN 1 AND 9999),
 remaining integer NOT NULL CHECK(remaining BETWEEN 0 AND issued),
 PRIMARY KEY(retailer_id,shift_id,sku_id),
 FOREIGN KEY(retailer_id,shift_id) REFERENCES register_shifts(retailer_id,id),
 FOREIGN KEY(retailer_id,sku_id) REFERENCES skus(retailer_id,id)
);
CREATE TABLE register_tickets (
 retailer_id uuid NOT NULL DEFAULT current_retailer(),
 shift_id uuid NOT NULL,
 sequence integer NOT NULL CHECK(sequence>0),
 order_id uuid NOT NULL,
 local_at timestamptz NOT NULL,
 PRIMARY KEY(retailer_id,shift_id,sequence),
 UNIQUE(retailer_id,order_id),
 FOREIGN KEY(retailer_id,shift_id) REFERENCES register_shifts(retailer_id,id),
 FOREIGN KEY(retailer_id,order_id) REFERENCES order_records(retailer_id,id)
);
SELECT secure_table(t::regclass) FROM unnest(ARRAY['register_shifts','register_units','register_tickets']) t;
GRANT SELECT,INSERT ON register_shifts,register_units,register_tickets TO card_app;
GRANT UPDATE(remaining) ON register_units TO card_app;
GRANT UPDATE(closed_at,counted_cents,expected_cents) ON register_shifts TO card_app;

CREATE VIEW stock_reservations WITH (security_invoker=true) AS
 SELECT h.location_id,l.sku_id,l.quantity FROM live_holds h
  JOIN hold_lines l ON l.retailer_id=h.retailer_id AND h.id=l.hold_id
 UNION ALL
 SELECT s.location_id,u.sku_id,u.remaining FROM register_shifts s
  JOIN register_units u ON u.retailer_id=s.retailer_id AND u.shift_id=s.id
  WHERE s.closed_at IS NULL AND u.remaining>0;
GRANT SELECT ON stock_reservations TO card_app;
