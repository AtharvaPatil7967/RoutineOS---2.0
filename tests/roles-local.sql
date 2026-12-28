-- Rehearsal only. Never run this fixture against an existing application database.
DO $guard$
BEGIN
 IF current_database() <> 'routineos_test' OR inet_server_addr() IS DISTINCT FROM '127.0.0.1'::inet THEN
   RAISE EXCEPTION 'Disposable loopback fixture required';
 END IF;
END $guard$;
CREATE ROLE routineos_migrator NOLOGIN NOSUPERUSER NOBYPASSRLS;
REVOKE CREATE ON SCHEMA public FROM routineos_app;
GRANT USAGE, CREATE ON SCHEMA public TO routineos_migrator;
ALTER DEFAULT PRIVILEGES FOR ROLE routineos_migrator IN SCHEMA public
 REVOKE ALL ON TABLES FROM PUBLIC,anon,authenticated,service_role;
ALTER DEFAULT PRIVILEGES FOR ROLE routineos_app IN SCHEMA public
 REVOKE ALL ON TABLES FROM PUBLIC,anon,authenticated,service_role;
DO $setup$
DECLARE t text; condition text;
BEGIN
 FOREACH t IN ARRAY ARRAY['User','UserSettings','DailyRoutine','Goal','DailyPlan','FocusSession',
 'Habit','HabitCheck','AIConversation','AIMessage','RoutineTemplate','GoalRevision',
 'CalendarCommitment','SyncReceipt','HistoryImport'] LOOP
   EXECUTE format('ALTER TABLE public.%I OWNER TO routineos_migrator',t);
   EXECUTE format('GRANT SELECT,INSERT,DELETE ON public.%I TO routineos_app',t);
   IF t <> 'User' THEN EXECUTE format('GRANT UPDATE ON public.%I TO routineos_app',t); END IF;
   condition := CASE t
     WHEN 'User' THEN 'id'
     WHEN 'AIMessage' THEN '(SELECT c."userId" FROM public."AIConversation" c WHERE c.id="conversationId")'
     WHEN 'HabitCheck' THEN '(SELECT h."userId" FROM public."Habit" h WHERE h.id="habitId")'
     WHEN 'GoalRevision' THEN '(SELECT g."userId" FROM public."Goal" g WHERE g.id="goalId")'
     ELSE '"userId"' END || ' = nullif(current_setting(''routineos.owner_id'',true),'''')';
   EXECUTE format('CREATE POLICY scoped_actor ON public.%I TO routineos_app USING (%s) WITH CHECK (%s)', t, condition, condition);
 END LOOP;
END $setup$;
-- FK cascades execute in the owning role. Keep the related triggers and
-- intelligence tables under the same non-login owner as their source tables.
DO $intelligence$
DECLARE t text; f regprocedure;
BEGIN
 FOREACH t IN ARRAY ARRAY['IntelligenceSnapshot','SimulationScenario','PlanProposal',
 'PersonalExperiment','MemoryControl','KnowledgeNode','KnowledgeEdge','LearningRecord','LifeRecord'] LOOP
   EXECUTE format('ALTER TABLE public.%I OWNER TO routineos_migrator',t);
 END LOOP;
 FOR f IN SELECT oid::regprocedure FROM pg_proc
   WHERE pronamespace='public'::regnamespace AND prorettype='trigger'::regtype LOOP
   EXECUTE format('ALTER FUNCTION %s OWNER TO routineos_migrator',f);
   EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC,anon,authenticated,service_role',f);
 END LOOP;
END $intelligence$;
CREATE POLICY login_lookup ON public."User" FOR SELECT TO routineos_app
 USING (email = nullif(current_setting('routineos.login_email',true),''));
CREATE POLICY signup ON public."User" FOR INSERT TO routineos_app
 WITH CHECK (email = nullif(current_setting('routineos.login_email',true),''));
CREATE POLICY signup_settings ON public."UserSettings" FOR INSERT TO routineos_app
 WITH CHECK (EXISTS (SELECT 1 FROM public."User" u WHERE u.id="userId"
 AND u.email=nullif(current_setting('routineos.login_email',true),'')));
CREATE POLICY signup_settings_read ON public."UserSettings" FOR SELECT TO routineos_app
 USING (EXISTS (SELECT 1 FROM public."User" u WHERE u.id="userId"
 AND u.email=nullif(current_setting('routineos.login_email',true),'')));
