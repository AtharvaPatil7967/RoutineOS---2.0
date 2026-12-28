\set ON_ERROR_STOP on
BEGIN READ ONLY;
SET LOCAL statement_timeout = '10s';
SET LOCAL lock_timeout = '1s';
SET LOCAL search_path = pg_catalog;
SELECT current_user, session_user, current_database(), current_setting('server_version') AS server_version;
SELECT rolname, rolsuper, rolbypassrls, rolcreaterole, rolcreatedb, rolcanlogin,
       rolinherit, rolconnlimit, has_schema_privilege(oid,'public','CREATE') AS can_create
FROM pg_roles WHERE rolname IN (current_user,'anon','authenticated','service_role','routineos_app');
SELECT member.rolname AS member, parent.rolname AS granted_role, m.admin_option
FROM pg_auth_members m JOIN pg_roles member ON m.member=member.oid
JOIN pg_roles parent ON m.roleid=parent.oid
WHERE member.rolname IN (current_user,'anon','authenticated','service_role','routineos_app');
SELECT current_setting('max_connections') AS server_limit,
       current_setting('superuser_reserved_connections') AS superuser_reserved;
SELECT c.relname, pg_get_userbyid(c.relowner) AS owner, c.relrowsecurity AS rls,
       c.relforcerowsecurity AS force_rls,
       row_security_active(c.oid) AS rls_active_for_connection,
       r.rolname AS role,
       has_schema_privilege(r.oid, n.oid, 'USAGE') AS schema_usage,
       has_table_privilege(r.oid, c.oid, 'SELECT') AS table_select,
       has_any_column_privilege(r.oid, c.oid, 'SELECT') AS column_select,
       has_any_column_privilege(r.oid,c.oid,'INSERT,UPDATE,REFERENCES') AS column_write_or_reference,
       has_table_privilege(r.oid,c.oid,'INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER') AS mutation_or_ddl,
       has_table_privilege(r.oid,c.oid,'DELETE') AS can_delete
FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
CROSS JOIN pg_roles r
WHERE n.nspname = 'public' AND c.relkind IN ('r','p','f')
AND r.rolname IN ('anon','authenticated','service_role','routineos_app',current_user)
ORDER BY c.relname, r.rolname;

-- Metadata only. Exclude column defaults, function bodies and policy expressions.
SELECT c.relname, a.attname, format_type(a.atttypid,a.atttypmod) AS data_type,
       a.attnotnull, a.atthasdef
FROM pg_class c JOIN pg_attribute a ON a.attrelid=c.oid
WHERE c.relnamespace='public'::regnamespace AND c.relkind IN ('r','p')
AND a.attnum>0 AND NOT a.attisdropped ORDER BY 1,2;
SELECT conrelid::regclass, conname, contype, convalidated, confrelid::regclass,
       confupdtype, confdeltype, conkey, confkey
FROM pg_constraint WHERE connamespace='public'::regnamespace ORDER BY 1,2;
SELECT i.indrelid::regclass, i.indexrelid::regclass, i.indisunique,
       i.indisvalid, i.indisready, i.indkey
FROM pg_index i JOIN pg_class c ON c.oid=i.indrelid
WHERE c.relnamespace='public'::regnamespace ORDER BY 1,2;
SELECT t.tgrelid::regclass, t.tgname, t.tgenabled, t.tgfoid::regprocedure
FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid
WHERE c.relnamespace='public'::regnamespace AND NOT t.tgisinternal ORDER BY 1,2;
SELECT c.relname,r.rolname FROM pg_class c CROSS JOIN pg_roles r
WHERE c.relnamespace='public'::regnamespace AND c.relkind='S'
AND r.rolname IN ('anon','authenticated','service_role','routineos_app',current_user)
AND has_sequence_privilege(r.oid,c.oid,'USAGE,SELECT,UPDATE') ORDER BY 1,2;

SELECT pg_get_userbyid(d.defaclrole) AS object_creator,
       COALESCE(n.nspname, '(global)') AS schema_name, d.defaclobjtype,
       COALESCE(r.rolname, 'PUBLIC') AS grantee, a.privilege_type
FROM pg_default_acl d LEFT JOIN pg_namespace n ON n.oid = d.defaclnamespace
CROSS JOIN LATERAL aclexplode(d.defaclacl) a LEFT JOIN pg_roles r ON r.oid = a.grantee
WHERE (n.nspname = 'public' OR d.defaclnamespace = 0)
AND (a.grantee = 0 OR r.rolname IN ('anon','authenticated','service_role'))
ORDER BY 1,2,3,4,5;

SELECT schemaname, tablename, policyname, roles, cmd
FROM pg_policies WHERE schemaname = 'public' ORDER BY tablename, policyname;

-- Repeat the namespace filter for any other schema exposed by the Data API.
-- Return metadata only. An operator must review callable bodies and dependencies.
SELECT n.nspname, c.relname, c.relkind, r.rolname
FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
CROSS JOIN pg_roles r
WHERE n.nspname = 'public' AND c.relkind IN ('v', 'm')
  AND r.rolname IN ('anon','authenticated','service_role')
  AND has_schema_privilege(r.oid, n.oid, 'USAGE')
  AND has_any_column_privilege(r.oid, c.oid, 'SELECT')
ORDER BY 1,2,4;

SELECT n.nspname, p.proname, pg_get_function_identity_arguments(p.oid) AS arguments,
       p.prosecdef AS security_definer, r.rolname
FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
CROSS JOIN pg_roles r
WHERE n.nspname = 'public' AND p.prokind IN ('f','p')
  AND r.rolname IN ('anon','authenticated','service_role')
  AND has_schema_privilege(r.oid, n.oid, 'USAGE')
  AND has_function_privilege(r.oid, p.oid, 'EXECUTE')
ORDER BY 1,2,3,5;
ROLLBACK;
