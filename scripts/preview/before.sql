BEGIN;
SET LOCAL search_path = pg_catalog, public;
SET LOCAL lock_timeout = '5s';
DO $check$
BEGIN
  IF current_database() <> 'card_preview' OR current_user <> 'card_install'
     OR NOT EXISTS (SELECT FROM pg_database WHERE datname=current_database()
                      AND datdba=current_user::regrole)
     OR current_setting('server_version_num')::int < 170000
     -- Only the standard namespaces of an untouched template0 database.
     -- Namespace dependencies include types and operators as well as
     -- relations and functions. Check before any database-wide revoke.
     OR EXISTS (SELECT FROM pg_namespace
                WHERE nspname NOT IN ('pg_catalog','pg_toast','information_schema','public'))
     OR EXISTS (SELECT FROM pg_depend
                WHERE refclassid='pg_namespace'::regclass AND refobjid='public'::regnamespace)
     OR EXISTS (SELECT FROM pg_largeobject_metadata)
  THEN RAISE EXCEPTION 'Use a fresh dedicated preview database as card_install';
  END IF;
  IF (SELECT count(*) FROM pg_roles
      WHERE rolname IN ('card_app','card_install','card_identity','card_routing')
        AND NOT (rolsuper OR rolbypassrls OR rolcreatedb OR rolcreaterole OR rolreplication OR rolinherit)
        AND rolcanlogin=(rolname IN ('card_app','card_install'))) <> 4
     OR EXISTS (SELECT FROM pg_auth_members a JOIN pg_roles r ON a.member=r.oid
                WHERE r.rolname IN ('card_app','card_identity','card_routing')
                   OR (r.rolname='card_install' AND (a.inherit_option OR a.admin_option
                       OR a.roleid NOT IN ('card_identity'::regrole,'card_routing'::regrole))))
     OR NOT pg_has_role('card_install','card_identity','SET')
     OR NOT pg_has_role('card_install','card_routing','SET')
  THEN RAISE EXCEPTION 'Check preview role permissions';
  END IF;
END;
$check$;
REVOKE ALL ON DATABASE card_preview FROM PUBLIC;
GRANT CONNECT ON DATABASE card_preview TO card_app;
REVOKE CREATE ON SCHEMA public FROM PUBLIC;
DO $check$
BEGIN
  IF has_schema_privilege('card_app','public','CREATE') OR
     has_database_privilege('card_app',current_database(),'CREATE')
  THEN RAISE EXCEPTION 'Unsafe runtime grants';
  END IF;
END;
$check$;
SET LOCAL search_path = public, pg_catalog;
