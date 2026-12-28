DO $verify$
BEGIN
 IF (SELECT count(*) FROM pg_proc WHERE pronamespace='routineos_private'::regnamespace AND prorettype='trigger'::regtype AND proowner='routineos_owner'::regrole AND 'search_path=pg_catalog'=ANY(proconfig))<>9
 OR (SELECT count(*) FROM pg_constraint WHERE connamespace='public'::regnamespace AND contype='f' AND convalidated)<>25
 OR (SELECT count(*) FROM pg_class WHERE relnamespace='public'::regnamespace AND relkind='r' AND has_table_privilege('routineos_runtime',oid,'SELECT') AND has_table_privilege('routineos_runtime',oid,'INSERT') AND has_table_privilege('routineos_runtime',oid,'DELETE'))<>24
 OR has_table_privilege('routineos_runtime','public."User"','UPDATE')
 OR (SELECT count(*) FROM pg_class WHERE relnamespace='public'::regnamespace AND relkind='r' AND has_table_privilege('routineos_runtime',oid,'UPDATE'))<>23
 OR EXISTS (SELECT FROM pg_index i JOIN pg_class c ON c.oid=i.indrelid WHERE c.relnamespace='public'::regnamespace AND NOT i.indisvalid)
 OR EXISTS (SELECT FROM pg_class WHERE relnamespace='public'::regnamespace AND relkind='r' AND has_table_privilege('routineos_runtime',oid,'TRUNCATE,TRIGGER,REFERENCES,MAINTAIN'))
 OR EXISTS (SELECT FROM pg_proc WHERE pronamespace='routineos_private'::regnamespace AND (has_function_privilege('anon',oid,'EXECUTE') OR has_function_privilege('authenticated',oid,'EXECUTE')))
 OR NOT pg_has_role('routineos_deploy','routineos_owner','SET')
 OR (SELECT count(*) FROM pg_class WHERE relnamespace='public'::regnamespace AND relkind='r'
     AND relrowsecurity AND relowner='routineos_owner'::regrole)<>24
 OR (SELECT count(*) FROM pg_policies WHERE schemaname='public')<>28
 OR (SELECT count(*) FROM pg_indexes WHERE schemaname='public')<>57
 OR (SELECT count(*) FROM pg_constraint WHERE connamespace='public'::regnamespace
     AND contype IN ('p','c','u','f') AND convalidated)<>57
 OR (SELECT count(*) FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid
     WHERE c.relnamespace='public'::regnamespace AND NOT t.tgisinternal AND t.tgenabled='O')<>37
 OR EXISTS (SELECT FROM pg_roles WHERE rolname IN ('routineos_runtime','routineos_owner','routineos_deploy')
     AND (rolsuper OR rolbypassrls OR rolcreaterole OR rolcreatedb OR rolcanlogin OR rolinherit))
 OR has_schema_privilege('routineos_runtime','public','CREATE')
 OR pg_has_role('routineos_runtime','routineos_owner','MEMBER')
 OR EXISTS (SELECT FROM pg_class t CROSS JOIN pg_roles r WHERE t.relnamespace='public'::regnamespace AND t.relkind='r'
 AND r.rolname IN ('anon','authenticated','service_role')
 AND (has_table_privilege(r.oid,t.oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER,MAINTAIN')
 OR has_any_column_privilege(r.oid,t.oid,'SELECT,INSERT,UPDATE,REFERENCES')))
 THEN RAISE EXCEPTION 'Staging permissions or catalog mismatch'; END IF;
END $verify$;
