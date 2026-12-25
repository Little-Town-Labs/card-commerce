CREATE TABLE operations (
 retailer_id uuid NOT NULL DEFAULT current_retailer(),
 id uuid NOT NULL,
 member_id uuid NOT NULL,
 request jsonb NOT NULL,
 result jsonb NOT NULL,
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 PRIMARY KEY(retailer_id,id),
 FOREIGN KEY(retailer_id,member_id) REFERENCES members(retailer_id,id)
);

CREATE TABLE balances (
 retailer_id uuid NOT NULL DEFAULT current_retailer(),
 location_id uuid NOT NULL,
 sku_id uuid NOT NULL,
 on_hand integer NOT NULL DEFAULT 0 CHECK(on_hand BETWEEN 0 AND 1000000),
 PRIMARY KEY(retailer_id,location_id,sku_id),
 FOREIGN KEY(retailer_id,location_id) REFERENCES locations(retailer_id,id),
 FOREIGN KEY(retailer_id,sku_id) REFERENCES skus(retailer_id,id)
);
CREATE TABLE movements (
 retailer_id uuid NOT NULL DEFAULT current_retailer(),
 id bigint GENERATED ALWAYS AS IDENTITY,
 operation_id uuid NOT NULL,
 member_id uuid NOT NULL,
 location_id uuid NOT NULL,
 sku_id uuid NOT NULL,
 code text NOT NULL,
 name text NOT NULL,
 action text NOT NULL CHECK(action IN ('receive','count','transfer','open','sale')),
 delta integer NOT NULL CHECK(delta<>0),
 reason text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 PRIMARY KEY(retailer_id,id),
 UNIQUE(retailer_id,operation_id,location_id,sku_id),
 FOREIGN KEY(retailer_id,location_id) REFERENCES locations(retailer_id,id),
 FOREIGN KEY(retailer_id,sku_id) REFERENCES skus(retailer_id,id),
 FOREIGN KEY(retailer_id,member_id) REFERENCES members(retailer_id,id),
 FOREIGN KEY(retailer_id,operation_id) REFERENCES operations(retailer_id,id) DEFERRABLE INITIALLY DEFERRED
);
CREATE INDEX history_by_location ON movements(retailer_id,location_id,id DESC);

-- Only the journal trigger may change a balance in the application.
CREATE FUNCTION post_movement() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
BEGIN
 IF NOT EXISTS (SELECT 1 FROM public.catalog WHERE retailer_id=NEW.retailer_id AND id=NEW.sku_id AND kind<>'bundle') THEN
  RAISE EXCEPTION 'Physical SKU required' USING ERRCODE='23514';
 END IF;
 INSERT INTO public.balances(retailer_id,location_id,sku_id) VALUES(NEW.retailer_id,NEW.location_id,NEW.sku_id) ON CONFLICT DO NOTHING;
 UPDATE public.balances SET on_hand=on_hand+NEW.delta
 WHERE retailer_id=NEW.retailer_id AND location_id=NEW.location_id AND sku_id=NEW.sku_id;
 RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION post_movement() FROM PUBLIC;
CREATE TRIGGER record_balance AFTER INSERT ON movements FOR EACH ROW EXECUTE FUNCTION post_movement();

CREATE TABLE holds (
 retailer_id uuid NOT NULL DEFAULT current_retailer(),
 id uuid NOT NULL DEFAULT gen_random_uuid(),
 location_id uuid NOT NULL,
 member_id uuid NOT NULL,
 items jsonb NOT NULL,
 state text NOT NULL DEFAULT 'open' CHECK(state IN ('open','released','sold')),
 expires_at timestamptz NOT NULL DEFAULT current_setting('card.decision_time')::timestamptz+interval '15 minutes',
 PRIMARY KEY(retailer_id,id),
 FOREIGN KEY(retailer_id,location_id) REFERENCES locations(retailer_id,id),
 FOREIGN KEY(retailer_id,member_id) REFERENCES members(retailer_id,id)
);
CREATE INDEX unexpired_holds ON holds(retailer_id,location_id,expires_at) WHERE state='open';
CREATE TABLE hold_lines (
 retailer_id uuid NOT NULL DEFAULT current_retailer(),
 hold_id uuid NOT NULL,
 sku_id uuid NOT NULL,
 quantity integer NOT NULL CHECK(quantity BETWEEN 1 AND 1000000),
 PRIMARY KEY(retailer_id,hold_id,sku_id),
 FOREIGN KEY(retailer_id,hold_id) REFERENCES holds(retailer_id,id),
 FOREIGN KEY(retailer_id,sku_id) REFERENCES skus(retailer_id,id)
);
SELECT secure_table(t::regclass) FROM unnest(ARRAY['operations','holds','hold_lines','movements','balances']) t;
GRANT SELECT ON balances TO card_app;
GRANT SELECT,INSERT ON operations,movements,holds,hold_lines TO card_app;
GRANT UPDATE(state) ON holds TO card_app;

CREATE VIEW live_holds WITH (security_invoker=true) AS
 SELECT * FROM holds WHERE state='open' AND expires_at>current_setting('card.decision_time',true)::timestamptz;
GRANT SELECT ON live_holds TO card_app;
