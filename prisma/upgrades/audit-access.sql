\set ON_ERROR_STOP on
BEGIN READ ONLY;
SELECT current_user, session_user, current_database(), current_setting('server_version') AS server_version;
SELECT rolname, rolsuper, rolbypassrls FROM pg_roles WHERE rolname = current_user;
SELECT c.relname, pg_get_userbyid(c.relowner) AS owner, c.relrowsecurity AS rls,
       c.relforcerowsecurity AS force_rls,
       row_security_active(c.oid) AS rls_active_for_connection,
       r.rolname AS role,
       has_schema_privilege(r.oid, n.oid, 'USAGE') AS schema_usage,
       has_table_privilege(r.oid, c.oid, 'SELECT') AS table_select,
       has_any_column_privilege(r.oid, c.oid, 'SELECT') AS column_select
FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
CROSS JOIN pg_roles r
WHERE n.nspname = 'public' AND c.relname IN (
  'User','UserSettings','DailyRoutine','DailyPlan','Goal',
  'AIConversation','AIMessage','Habit','HabitCheck','FocusSession'
) AND r.rolname IN ('anon','authenticated','service_role',current_user)
ORDER BY c.relname, r.rolname;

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
