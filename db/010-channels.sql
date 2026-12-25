-- One mapping per retailer, channel and underlying offer. No real seller identities.
CREATE TABLE channel_listings(
 retailer_id uuid NOT NULL DEFAULT current_retailer(),
 id uuid NOT NULL DEFAULT gen_random_uuid(),
 location_id uuid NOT NULL,
 marketplace text NOT NULL CHECK (marketplace IN ('ebay','amazon','walmart')),
 sku_id uuid NOT NULL,
 external_sku text NOT NULL CHECK(length(external_sku) BETWEEN 1 AND 48),
 profile jsonb NOT NULL,
 version integer NOT NULL DEFAULT 1 CHECK (version>=1),
 verified_revision integer NOT NULL DEFAULT 0 CHECK(verified_revision BETWEEN 0 AND version),
 confirmed integer NOT NULL DEFAULT 0 CHECK(confirmed BETWEEN 0 AND 9999),
 target integer CHECK(target BETWEEN 0 AND 9999),
 snapshot jsonb,
 PRIMARY KEY(retailer_id,id),
 UNIQUE(retailer_id,marketplace,sku_id),
 UNIQUE(retailer_id,marketplace,external_sku),
 UNIQUE(retailer_id,marketplace,location_id,id),
 FOREIGN KEY(retailer_id,location_id) REFERENCES locations(retailer_id,id),
 FOREIGN KEY(retailer_id,sku_id) REFERENCES skus(retailer_id,id),
 CHECK(confirmed=0 OR snapshot IS NOT NULL)
);
CREATE TABLE channel_units(
 retailer_id uuid NOT NULL DEFAULT current_retailer(),
 listing_id uuid NOT NULL,
 sku_id uuid NOT NULL,
 units integer NOT NULL CHECK(units BETWEEN 1 AND 9999),
 PRIMARY KEY(retailer_id,listing_id,sku_id),
 FOREIGN KEY(retailer_id,listing_id) REFERENCES channel_listings(retailer_id,id),
 FOREIGN KEY(retailer_id,sku_id) REFERENCES skus(retailer_id,id)
);

-- Freeze exposure through reductions and uncertain deliveries. A completed
-- purchase decrements the confirmed amount inside its sale transaction.
CREATE OR REPLACE VIEW stock_reservations WITH (security_invoker=true) AS
 SELECT h.location_id,l.sku_id,l.quantity FROM live_holds h
  JOIN hold_lines l ON l.retailer_id=h.retailer_id AND h.id=l.hold_id
 UNION ALL
 SELECT s.location_id,u.sku_id,u.remaining FROM register_shifts s
  JOIN register_units u ON u.retailer_id=s.retailer_id AND u.shift_id=s.id
  WHERE s.closed_at IS NULL AND u.remaining>0
 UNION ALL
 SELECT m.location_id,u.sku_id,u.units * greatest(m.confirmed,coalesce(m.target,0))
  FROM channel_listings m JOIN channel_units u
  ON u.retailer_id=m.retailer_id AND u.listing_id=m.id
  WHERE m.confirmed>0 OR m.target>0;

CREATE TABLE channel_orders(
 retailer_id uuid NOT NULL DEFAULT current_retailer(),
 id uuid NOT NULL,
 location_id uuid NOT NULL,
 marketplace text NOT NULL CHECK(marketplace IN ('ebay','amazon','walmart')),
 order_ref text NOT NULL,
 lines jsonb NOT NULL CHECK(jsonb_array_length(lines)>0),
 node text,
 original jsonb NOT NULL,
 PRIMARY KEY(retailer_id,id),
 UNIQUE(retailer_id,marketplace,order_ref),
 UNIQUE(retailer_id,marketplace,location_id,id),
 FOREIGN KEY(retailer_id,id) REFERENCES order_records(retailer_id,id),
 FOREIGN KEY(retailer_id,location_id) REFERENCES locations(retailer_id,id)
);

CREATE TABLE channel_inbox(
 retailer_id uuid NOT NULL DEFAULT current_retailer(),
 id uuid NOT NULL,
 marketplace text NOT NULL CHECK(marketplace IN ('ebay','amazon','walmart')),
 location_id uuid NOT NULL,
 event_id text NOT NULL,
 fingerprint text NOT NULL,
 event jsonb NOT NULL,
 state text NOT NULL CHECK(state IN ('waiting','applied','duplicate','conflict','excluded')),
 reviewable boolean NOT NULL DEFAULT false CHECK(NOT reviewable OR (state='waiting' AND event->>'kind'='purchase')),
 note text NOT NULL,
 order_id uuid,
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 PRIMARY KEY(retailer_id,id),
 UNIQUE(retailer_id,marketplace,event_id,fingerprint),
 FOREIGN KEY(retailer_id,id) REFERENCES operations(retailer_id,id) DEFERRABLE INITIALLY DEFERRED,
 FOREIGN KEY(retailer_id,location_id) REFERENCES locations(retailer_id,id),
 FOREIGN KEY(retailer_id,marketplace,location_id,order_id) REFERENCES channel_orders(retailer_id,marketplace,location_id,id)
);
-- The first purchase owns its reference even before it can be posted.
-- Cancellation messages and rejected event-ID collisions own no reference.
CREATE UNIQUE INDEX channel_purchase_claim ON channel_inbox(retailer_id,marketplace,(event->>'orderRef'))
 WHERE event->>'kind'='purchase' AND state IN ('waiting','applied','excluded');
CREATE INDEX channel_queue ON channel_inbox(retailer_id,location_id,state,created_at DESC);
CREATE TABLE channel_jobs(
 retailer_id uuid NOT NULL DEFAULT current_retailer(),
 id uuid NOT NULL DEFAULT gen_random_uuid(),
 location_id uuid NOT NULL,
 marketplace text NOT NULL CHECK(marketplace IN ('ebay','amazon','walmart')),
 listing_id uuid,
 order_id uuid,
 kind text NOT NULL CHECK(kind IN ('listing','acknowledge','shipment','cancellation','return')),
 reference text NOT NULL,
 operation_id uuid NOT NULL,
 revision integer NOT NULL CHECK(revision>=1),
 version integer NOT NULL DEFAULT 1 CHECK(version>=1),
 message jsonb NOT NULL,
 proposal jsonb,
 target integer CHECK(target BETWEEN 0 AND 9999),
 observed integer CHECK(observed BETWEEN 0 AND 9999),
 batch uuid,
 state text NOT NULL DEFAULT 'queued' CHECK(state IN ('queued','failed','submitted','blocked','disputed','confirmed','discarded')),
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 PRIMARY KEY(retailer_id,id),
 UNIQUE(retailer_id,operation_id,kind),
 UNIQUE(retailer_id,listing_id,revision),
 UNIQUE(retailer_id,order_id,revision),
 CHECK((kind='listing')=(listing_id IS NOT NULL) AND (kind='listing')=(order_id IS NULL)),
 CHECK((kind='listing')=(target IS NOT NULL) AND (kind='listing')=(proposal IS NOT NULL)),
 FOREIGN KEY(retailer_id,marketplace,location_id,listing_id) REFERENCES channel_listings(retailer_id,marketplace,location_id,id),
 FOREIGN KEY(retailer_id,marketplace,location_id,order_id) REFERENCES channel_orders(retailer_id,marketplace,location_id,id),
 FOREIGN KEY(retailer_id,operation_id) REFERENCES operations(retailer_id,id) DEFERRABLE INITIALLY DEFERRED
);
CREATE UNIQUE INDEX pending_listing_job ON channel_jobs(retailer_id,listing_id)
 WHERE listing_id IS NOT NULL AND state NOT IN ('confirmed','discarded');
CREATE INDEX order_job_history ON channel_jobs(retailer_id,order_id,created_at);
CREATE TABLE channel_attempts(
 retailer_id uuid NOT NULL DEFAULT current_retailer(),
 job_id uuid NOT NULL,
 version integer NOT NULL,
 member_id uuid NOT NULL,
 operation_id uuid NOT NULL,
 state text NOT NULL,
 batch uuid,
 note text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 PRIMARY KEY(retailer_id,job_id,version),
 FOREIGN KEY(retailer_id,job_id) REFERENCES channel_jobs(retailer_id,id),
 FOREIGN KEY(retailer_id,member_id) REFERENCES members(retailer_id,id),
 FOREIGN KEY(retailer_id,operation_id) REFERENCES operations(retailer_id,id) DEFERRABLE INITIALLY DEFERRED
);
SELECT secure_table(t::regclass) FROM unnest(ARRAY['channel_listings','channel_units','channel_orders','channel_inbox','channel_jobs','channel_attempts']) t;
GRANT SELECT,INSERT ON channel_listings,channel_units,channel_orders,channel_inbox,channel_jobs,channel_attempts TO card_app;
GRANT UPDATE(version,verified_revision,confirmed,target,snapshot,profile) ON channel_listings TO card_app;
GRANT UPDATE(version,observed,batch,state) ON channel_jobs TO card_app;
GRANT UPDATE(state,note,order_id,reviewable) ON channel_inbox TO card_app;
