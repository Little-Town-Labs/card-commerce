-- USD test amounts only. No provider IDs, credentials or access controls depend on these rows.
CREATE TABLE subscription_invoices (
 retailer_id uuid NOT NULL DEFAULT current_retailer(),
 id uuid NOT NULL,
 period integer NOT NULL CHECK(period > 0),
 amount_cents integer NOT NULL CHECK(amount_cents BETWEEN 1 AND 99999999),
 PRIMARY KEY(retailer_id,id),
 UNIQUE(retailer_id,period),
 FOREIGN KEY(retailer_id,id) REFERENCES operations(retailer_id,id) DEFERRABLE INITIALLY DEFERRED
);
CREATE TABLE subscription_events (
 retailer_id uuid NOT NULL DEFAULT current_retailer(),
 id uuid NOT NULL,
 version integer NOT NULL CHECK(version > 0),
 member_id uuid NOT NULL,
 invoice_id uuid,
 kind text NOT NULL CHECK(kind IN ('activated','renewed','declined','recovered','canceled')),
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 PRIMARY KEY(retailer_id,version),
 UNIQUE(retailer_id,id),
 CHECK((kind='canceled') = (invoice_id IS NULL)),
 CHECK(kind NOT IN ('activated','renewed','declined') OR invoice_id=id),
 CHECK((kind='activated')=(version=1)),
 FOREIGN KEY(retailer_id,invoice_id) REFERENCES subscription_invoices(retailer_id,id),
 FOREIGN KEY(retailer_id,member_id) REFERENCES members(retailer_id,id),
 FOREIGN KEY(retailer_id,id) REFERENCES operations(retailer_id,id) DEFERRABLE INITIALLY DEFERRED
);
CREATE UNIQUE INDEX subscription_recovered_once ON subscription_events(retailer_id,invoice_id) WHERE kind='recovered';
CREATE UNIQUE INDEX subscription_canceled_once ON subscription_events(retailer_id) WHERE kind='canceled';
SELECT secure_table(t::regclass) FROM unnest(ARRAY['subscription_invoices','subscription_events']) t;
GRANT SELECT,INSERT ON subscription_invoices,subscription_events TO card_app;
