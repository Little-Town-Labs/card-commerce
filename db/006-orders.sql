CREATE TABLE checkout_settings (
 retailer_id uuid PRIMARY KEY DEFAULT current_retailer() REFERENCES retailers,
 tax_bps integer NOT NULL CHECK(tax_bps BETWEEN 0 AND 10000)
);
-- Resolve deferred checks from earlier seed migrations before altering the tables.
SET CONSTRAINTS ALL IMMEDIATE;
ALTER TABLE sales ADD COLUMN checkout jsonb;
ALTER TABLE movements DROP CONSTRAINT movements_action_check;
ALTER TABLE movements ADD CONSTRAINT movements_action_check CHECK(action IN ('receive','count','transfer','open','sale','return','cancel'));

SET CONSTRAINTS ALL DEFERRED;
-- Immutable financial and stock snapshots are distinct from the public receipt.
CREATE TABLE order_records (
 retailer_id uuid NOT NULL DEFAULT current_retailer(),
 id uuid NOT NULL,
 buyer text,
 destination text,
 snapshots jsonb NOT NULL CHECK(jsonb_array_length(snapshots)>0),
 PRIMARY KEY(retailer_id,id),
 FOREIGN KEY(retailer_id,id) REFERENCES sales(retailer_id,id)
);
CREATE TABLE order_events (
 retailer_id uuid NOT NULL DEFAULT current_retailer(),
 id bigint GENERATED ALWAYS AS IDENTITY,
 order_id uuid NOT NULL,
 operation_id uuid NOT NULL,
 member_id uuid NOT NULL,
 kind text NOT NULL CHECK(kind IN ('placed','returned','canceled')),
 items jsonb NOT NULL CHECK(jsonb_array_length(items)>0),
 restock boolean NOT NULL DEFAULT false,
 reason text NOT NULL DEFAULT '',
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 PRIMARY KEY(retailer_id,id),
 UNIQUE(retailer_id,operation_id),
 FOREIGN KEY(retailer_id,member_id) REFERENCES members(retailer_id,id),
 FOREIGN KEY(retailer_id,order_id) REFERENCES order_records(retailer_id,id),
 FOREIGN KEY(retailer_id,operation_id) REFERENCES operations(retailer_id,id) DEFERRABLE INITIALLY DEFERRED
);
CREATE TABLE payment_events (
 retailer_id uuid NOT NULL DEFAULT current_retailer(),
 id bigint GENERATED ALWAYS AS IDENTITY,
 order_id uuid,
 location_id uuid NOT NULL,
 operation_id uuid NOT NULL,
 member_id uuid NOT NULL,
 kind text NOT NULL CHECK(kind IN ('capture','pending','decline','refund')),
 method text NOT NULL CHECK(method IN ('cash','card','test','marketplace')),
 amount_cents bigint NOT NULL CHECK(amount_cents BETWEEN 0 AND 9007199254740991),
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 CHECK(order_id IS NOT NULL OR kind='decline'),
 PRIMARY KEY(retailer_id,id),
 UNIQUE(retailer_id,operation_id),
 FOREIGN KEY(retailer_id,location_id) REFERENCES locations(retailer_id,id),
 FOREIGN KEY(retailer_id,member_id) REFERENCES members(retailer_id,id),
 FOREIGN KEY(retailer_id,order_id) REFERENCES order_records(retailer_id,id),
 FOREIGN KEY(retailer_id,operation_id) REFERENCES operations(retailer_id,id) DEFERRABLE INITIALLY DEFERRED
);
CREATE UNIQUE INDEX single_capture ON payment_events(retailer_id,order_id) WHERE kind='capture';
CREATE TABLE fulfillment_events (
 retailer_id uuid NOT NULL DEFAULT current_retailer(),
 id bigint GENERATED ALWAYS AS IDENTITY,
 order_id uuid NOT NULL,
 member_id uuid NOT NULL,
 operation_id uuid NOT NULL,
 kind text NOT NULL CHECK(kind IN ('counter','prepare','ship','collect')),
 items jsonb NOT NULL CHECK(jsonb_array_length(items)>0),
 carrier text,
 tracking text,
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 PRIMARY KEY(retailer_id,id),
 UNIQUE(retailer_id,operation_id),
 FOREIGN KEY(retailer_id,member_id) REFERENCES members(retailer_id,id),
 FOREIGN KEY(retailer_id,order_id) REFERENCES order_records(retailer_id,id),
 FOREIGN KEY(retailer_id,operation_id) REFERENCES operations(retailer_id,id) DEFERRABLE INITIALLY DEFERRED
);
CREATE INDEX order_history ON order_events(retailer_id,order_id,id);
CREATE INDEX payment_history ON payment_events(retailer_id,order_id,id);
CREATE INDEX handover_history ON fulfillment_events(retailer_id,order_id,id);
SELECT secure_table(t::regclass) FROM unnest(ARRAY['checkout_settings','order_records','order_events','payment_events','fulfillment_events']) t;
GRANT SELECT,INSERT,UPDATE ON checkout_settings TO card_app;
GRANT SELECT,INSERT ON order_records,order_events,payment_events,fulfillment_events TO card_app;
