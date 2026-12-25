-- An installer subject to forced RLS cannot perform pre-tenant lookups.
-- Transfer just the lookup functions to dedicated read-only, non-login
-- roles. Neither the installer nor card_app inherits those policies.
GRANT USAGE, CREATE ON SCHEMA public TO card_identity, card_routing;
GRANT SELECT(identity_id,retailer_id,digest,valid_until) ON sessions TO card_identity;
GRANT SELECT(identity_id,retailer_id,status) ON members TO card_identity;
GRANT SELECT(retailer_id,name) ON retailers TO card_identity;
GRANT SELECT(retailer_id,slug,enabled) ON shops TO card_routing;
CREATE POLICY identity_lookup ON sessions FOR SELECT TO card_identity USING (valid_until>clock_timestamp());
CREATE POLICY identity_lookup ON members FOR SELECT TO card_identity USING (status='active');
CREATE POLICY identity_lookup ON retailers FOR SELECT TO card_identity USING (true);
CREATE POLICY shop_lookup ON shops FOR SELECT TO card_routing USING (enabled);
ALTER FUNCTION resolve_session(text) OWNER TO card_identity;
ALTER FUNCTION my_retailers(text) OWNER TO card_identity;
ALTER FUNCTION resolve_shop(text) OWNER TO card_routing;
REVOKE CREATE ON SCHEMA public FROM card_identity, card_routing;

CREATE SCHEMA preview;
REVOKE ALL ON SCHEMA preview FROM PUBLIC;
GRANT USAGE ON SCHEMA preview TO card_app;
CREATE TABLE preview.installation (
 singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),
 installation uuid NOT NULL,
 project text NOT NULL,
 revision text NOT NULL
);
GRANT SELECT ON preview.installation TO card_app;

CREATE TABLE preview.owner_entry (
 retailer_id uuid PRIMARY KEY DEFAULT current_retailer(),
 member_id uuid NOT NULL,
 digest text NOT NULL,
 valid_until timestamptz NOT NULL,
 FOREIGN KEY(retailer_id,member_id) REFERENCES members(retailer_id,id)
);
SELECT secure_table('preview.owner_entry'::regclass);
GRANT SELECT, DELETE ON preview.owner_entry TO card_app;
