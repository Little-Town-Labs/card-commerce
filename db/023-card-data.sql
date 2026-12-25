-- Shared, non-retailer reference data. No customer, prices charged or stock fields.
CREATE SCHEMA card_reference;
REVOKE ALL ON SCHEMA card_reference FROM PUBLIC;
GRANT USAGE ON SCHEMA card_reference TO card_app;
CREATE TABLE card_reference.publication (
 singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),
 stamp timestamptz NOT NULL, digest text NOT NULL, total integer NOT NULL
);
CREATE TABLE card_reference.items (
 g integer NOT NULL,p integer NOT NULL,finish text NOT NULL,
 name text NOT NULL, code text NOT NULL, number text, kind text NOT NULL,
 cents integer, bps integer,
 PRIMARY KEY(g,p,finish)
);
GRANT SELECT,INSERT,UPDATE ON card_reference.publication TO card_app;
GRANT SELECT,INSERT,DELETE ON card_reference.items TO card_app;

-- A removed source product must not delete its retail history or stock.
CREATE TABLE card_links (
 retailer_id uuid NOT NULL DEFAULT current_retailer(),
 sku_id uuid NOT NULL,
 g integer NOT NULL CHECK(g>0),p integer NOT NULL CHECK(p>0),finish text NOT NULL,
 linked_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 PRIMARY KEY(retailer_id,sku_id),
 FOREIGN KEY(retailer_id,sku_id) REFERENCES skus(retailer_id,id)
);
SELECT secure_table('card_links'::regclass);
GRANT SELECT,INSERT,DELETE ON card_links TO card_app;
