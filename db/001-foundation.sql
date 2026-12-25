CREATE ROLE card_app LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOBYPASSRLS;
REVOKE CREATE ON SCHEMA public FROM PUBLIC;

CREATE FUNCTION current_retailer() RETURNS uuid LANGUAGE sql STABLE
AS $$ SELECT nullif(current_setting('card.retailer',true),'')::uuid $$;

CREATE TABLE retailers (
 retailer_id uuid PRIMARY KEY DEFAULT current_retailer(),
 name text NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 90),
 timezone text NOT NULL,
 currency text NOT NULL DEFAULT 'USD' CHECK(currency='USD')
);
CREATE TABLE locations (
 retailer_id uuid NOT NULL DEFAULT current_retailer() REFERENCES retailers,
 id uuid NOT NULL DEFAULT gen_random_uuid(),
 name text NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 90),
 PRIMARY KEY (retailer_id,id)
);
CREATE UNIQUE INDEX location_names ON locations(retailer_id,lower(name));

CREATE TABLE members (
 retailer_id uuid NOT NULL DEFAULT current_retailer() REFERENCES retailers,
 id uuid NOT NULL DEFAULT gen_random_uuid(),
 identity_id uuid NOT NULL DEFAULT gen_random_uuid(),
 name text NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 90),
 email text NOT NULL,
 role text NOT NULL CHECK(role IN ('owner','manager','inventory','cashier','fulfillment')),
 status text NOT NULL DEFAULT 'active' CHECK(status IN ('invited','active','disabled')),
 invite_hash text,
 invite_until timestamptz,
 PRIMARY KEY(retailer_id,id),
 UNIQUE(retailer_id,identity_id),
 UNIQUE(retailer_id,email),
 CHECK ((status='invited')=(invite_hash IS NOT NULL)),
 CHECK (role<>'owner' OR status='active')
);
CREATE UNIQUE INDEX one_owner ON members(retailer_id) WHERE role='owner';

-- The session index is an identity boundary. Only scoped functions can access it.
CREATE TABLE sessions (
 digest text PRIMARY KEY,
 identity_id uuid NOT NULL,
 retailer_id uuid NOT NULL DEFAULT current_retailer(),
 valid_until timestamptz NOT NULL DEFAULT now()+interval '12 hours',
 FOREIGN KEY(retailer_id,identity_id) REFERENCES members(retailer_id,identity_id)
);
CREATE INDEX session_expiry ON sessions(valid_until);
CREATE TABLE activity (
 retailer_id uuid NOT NULL DEFAULT current_retailer(),
 id bigint GENERATED ALWAYS AS IDENTITY,
 member_id uuid NOT NULL,
 action text NOT NULL,
 subject text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 PRIMARY KEY(retailer_id,id),
 FOREIGN KEY(retailer_id,member_id) REFERENCES members(retailer_id,id)
);

-- Install tenant policies as part of each transactional migration.
CREATE FUNCTION secure_table(target regclass) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
 EXECUTE format('ALTER TABLE %s ENABLE ROW LEVEL SECURITY',target);
 EXECUTE format('ALTER TABLE %s FORCE ROW LEVEL SECURITY',target);
 EXECUTE format('CREATE POLICY scope ON %s USING (retailer_id = current_retailer()) WITH CHECK (retailer_id = current_retailer())',target);
END $$;
REVOKE EXECUTE ON FUNCTION secure_table(regclass) FROM PUBLIC;
SELECT secure_table(t::regclass) FROM unnest(ARRAY['retailers','locations','members','activity','sessions']) t;
GRANT SELECT,INSERT,UPDATE ON retailers,locations,members TO card_app;
GRANT SELECT,INSERT ON activity TO card_app;
GRANT INSERT,DELETE ON sessions TO card_app;
GRANT SELECT(digest, valid_until) ON sessions TO card_app;

-- Narrow bootstrap lookup, never accepting a target tenant or role from a header.
CREATE FUNCTION resolve_session(token text)
RETURNS TABLE(retailer_id uuid,identity_id uuid)
LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
 SELECT s.retailer_id,s.identity_id FROM public.sessions s WHERE s.digest=token AND s.valid_until>clock_timestamp()
$$;
CREATE FUNCTION my_retailers(token text)
RETURNS TABLE(id uuid,name text)
LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
 SELECT r.retailer_id,r.name FROM public.sessions s
 JOIN public.members m ON m.identity_id=s.identity_id AND m.status='active'
 JOIN public.retailers r ON r.retailer_id=m.retailer_id
 WHERE s.digest=token AND s.valid_until>clock_timestamp() ORDER BY r.name
$$;
REVOKE EXECUTE ON FUNCTION resolve_session(text),my_retailers(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION resolve_session(text),my_retailers(text) TO card_app;
