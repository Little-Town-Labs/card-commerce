-- One-time local staff codes stay separate from session and invitation secrets.
SET CONSTRAINTS ALL IMMEDIATE;
ALTER TABLE members
 ADD COLUMN reentry_hash text,
 ADD COLUMN reentry_until timestamptz,
 ADD CHECK ((reentry_hash IS NULL)=(reentry_until IS NULL)),
 ADD CHECK (reentry_hash IS NULL OR (status='active' AND role<>'owner'));
CREATE UNIQUE INDEX reentry_token ON members(retailer_id,reentry_hash) WHERE reentry_hash IS NOT NULL;
-- A parcel is recorded once per order, even if its originating browser loses a response.
CREATE UNIQUE INDEX order_parcel ON fulfillment_events(retailer_id,order_id,carrier,upper(tracking)) WHERE kind='ship';
SET CONSTRAINTS ALL DEFERRED;
