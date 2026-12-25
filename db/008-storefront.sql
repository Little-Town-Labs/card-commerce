SET CONSTRAINTS ALL IMMEDIATE;
ALTER TABLE members ADD COLUMN service_actor boolean NOT NULL DEFAULT false;
ALTER TABLE members ADD CONSTRAINT disabled_service CHECK(NOT service_actor OR (status='disabled' AND role='fulfillment'));
SET CONSTRAINTS ALL DEFERRED;

CREATE TABLE shops (
 retailer_id uuid PRIMARY KEY DEFAULT current_retailer() REFERENCES retailers,
 slug text NOT NULL UNIQUE CHECK(slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
 name text NOT NULL,
 theme text NOT NULL,
 headline text NOT NULL,
 location_id uuid NOT NULL,
 actor_id uuid NOT NULL,
 shipping_cents integer NOT NULL CHECK(shipping_cents BETWEEN 0 AND 99999999),
 enabled boolean NOT NULL DEFAULT false,
 version integer NOT NULL CHECK(version>=1),
 FOREIGN KEY(retailer_id,location_id) REFERENCES locations(retailer_id,id),
 FOREIGN KEY(retailer_id,actor_id) REFERENCES members(retailer_id,id)
);
CREATE TABLE shop_items (
 retailer_id uuid NOT NULL DEFAULT current_retailer() REFERENCES shops(retailer_id),
 sku_id uuid NOT NULL,
 PRIMARY KEY(retailer_id,sku_id),
 FOREIGN KEY(retailer_id,sku_id) REFERENCES skus(retailer_id,id)
);
CREATE TABLE guest_orders (
 retailer_id uuid NOT NULL DEFAULT current_retailer() REFERENCES shops(retailer_id),
 order_id uuid NOT NULL,
 verifier text NOT NULL,
 PRIMARY KEY(retailer_id,order_id),
 FOREIGN KEY(retailer_id,order_id) REFERENCES order_records(retailer_id,id)
);
SELECT secure_table(t::regclass) FROM unnest(ARRAY['shops','shop_items','guest_orders']) t;
GRANT SELECT,INSERT,UPDATE ON shops TO card_app;
GRANT SELECT,INSERT,DELETE ON shop_items TO card_app;
GRANT SELECT,INSERT ON guest_orders TO card_app;

CREATE FUNCTION resolve_shop(address text) RETURNS uuid
LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
 SELECT s.retailer_id FROM public.shops s WHERE s.slug=address AND s.enabled
$$;
REVOKE EXECUTE ON FUNCTION resolve_shop(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION resolve_shop(text) TO card_app;
