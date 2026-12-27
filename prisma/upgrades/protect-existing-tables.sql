-- Run after 2.0.sql in the release transaction to protect all ten tables.
-- It also supports approved pre-release containment on the five legacy tables.
-- The Prisma role must retain access with RLS enabled. Shared defaults stay in place.
DO $$
DECLARE
  relation_name text;
  client_role text;
  column_names text;
  relation_oid oid;
BEGIN
  FOREACH relation_name IN ARRAY ARRAY[
    'User','UserSettings','DailyRoutine','DailyPlan','Goal',
    'AIConversation','AIMessage','Habit','HabitCheck','FocusSession'
  ] LOOP
    relation_oid := to_regclass(format('public.%I', relation_name));
    IF relation_oid IS NULL THEN
      IF relation_name IN ('User','UserSettings','DailyRoutine','DailyPlan','Goal') THEN
        RAISE EXCEPTION 'Expected legacy table public.% is absent', relation_name;
      END IF;
      CONTINUE;
    END IF;
    SELECT string_agg(quote_ident(attname), ', ' ORDER BY attnum) INTO column_names
      FROM pg_attribute WHERE attrelid = relation_oid AND attnum > 0 AND NOT attisdropped;

    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', relation_name);
    EXECUTE format('REVOKE ALL PRIVILEGES ON TABLE public.%I FROM PUBLIC', relation_name);
    EXECUTE format('REVOKE ALL PRIVILEGES (%s) ON TABLE public.%I FROM PUBLIC', column_names, relation_name);

    FOREACH client_role IN ARRAY ARRAY['anon','authenticated','service_role'] LOOP
      IF EXISTS (SELECT FROM pg_roles WHERE rolname = client_role) THEN
        EXECUTE format('REVOKE ALL PRIVILEGES ON TABLE public.%I FROM %I', relation_name, client_role);
        EXECUTE format('REVOKE ALL PRIVILEGES (%s) ON TABLE public.%I FROM %I', column_names, relation_name, client_role);
        IF has_table_privilege(client_role, relation_oid, 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
           OR has_any_column_privilege(client_role, relation_oid, 'SELECT,INSERT,UPDATE,REFERENCES')
           OR (current_setting('server_version_num')::integer >= 170000
               AND has_table_privilege(client_role, relation_oid, 'MAINTAIN'))
        THEN
          RAISE EXCEPTION 'Residual privileges on % for %. Review inherited grants and ownership.', relation_name, client_role;
        END IF;
      END IF;
    END LOOP;
  END LOOP;
END $$;
