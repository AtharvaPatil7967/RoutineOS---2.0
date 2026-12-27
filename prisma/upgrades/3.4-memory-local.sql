-- Local only. Caller checks the database host and opens a transaction.
DO $$
BEGIN
  IF current_database() NOT IN ('postgres','routineos_test')
     OR inet_server_addr() IS DISTINCT FROM inet '127.0.0.1' THEN
    RAISE EXCEPTION 'Expected the isolated database';
  END IF;
END $$;
CREATE TABLE IF NOT EXISTS public."MemoryControl" (
 "userId" text REFERENCES public."User"(id) ON DELETE CASCADE ON UPDATE CASCADE,
 source text NOT NULL, collection boolean NOT NULL DEFAULT false, "use" boolean NOT NULL DEFAULT false,
 version integer NOT NULL DEFAULT 1, PRIMARY KEY ("userId",source)
);
CREATE TABLE IF NOT EXISTS public."KnowledgeNode" (
 id text PRIMARY KEY, "userId" text NOT NULL REFERENCES public."User"(id) ON DELETE CASCADE ON UPDATE CASCADE,
 source text NOT NULL, kind text NOT NULL, label text NOT NULL, origin text NOT NULL DEFAULT 'author',
 ref text, "uniqueKey" text NOT NULL, state text NOT NULL DEFAULT 'ACTIVE', version integer NOT NULL DEFAULT 1,
 data jsonb NOT NULL DEFAULT '{}', "createdAt" timestamp(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" timestamp(3) NOT NULL,
 UNIQUE ("userId",source,id), UNIQUE ("userId",source,"uniqueKey")
);
CREATE INDEX IF NOT EXISTS "KnowledgeNode_userId_source_kind_idx" ON public."KnowledgeNode" ("userId",source,kind);
CREATE INDEX IF NOT EXISTS "KnowledgeNode_userId_origin_ref_idx" ON public."KnowledgeNode" ("userId",origin,ref);
CREATE TABLE IF NOT EXISTS public."KnowledgeEdge" (
 id text PRIMARY KEY, "userId" text NOT NULL, source text NOT NULL, "fromId" text NOT NULL, "toId" text NOT NULL,
 relation text NOT NULL, proof text NOT NULL, "createdAt" timestamp(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 FOREIGN KEY ("userId",source,"fromId") REFERENCES public."KnowledgeNode"("userId",source,id) ON DELETE CASCADE,
 FOREIGN KEY ("userId",source,"toId") REFERENCES public."KnowledgeNode"("userId",source,id) ON DELETE CASCADE,
 UNIQUE ("userId",source,"fromId","toId",relation)
);
CREATE INDEX IF NOT EXISTS "KnowledgeEdge_userId_source_toId_idx" ON public."KnowledgeEdge" ("userId",source,"toId");
DO $$
DECLARE tbl text; r text;
BEGIN
 FOREACH tbl IN ARRAY ARRAY['MemoryControl','KnowledgeNode','KnowledgeEdge'] LOOP
  EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY',tbl);
  EXECUTE format('REVOKE ALL ON public.%I FROM PUBLIC',tbl);
  FOREACH r IN ARRAY ARRAY['anon','authenticated','service_role'] LOOP
   IF EXISTS (SELECT FROM pg_roles WHERE rolname=r) THEN
    EXECUTE format('REVOKE ALL ON public.%I FROM %I',tbl,r);
   END IF;
  END LOOP;
  IF EXISTS(SELECT FROM pg_roles WHERE rolname='routineos_app') THEN
   EXECUTE format('GRANT SELECT,INSERT,UPDATE,DELETE ON public.%I TO routineos_app',tbl);
  END IF;
  IF NOT EXISTS(SELECT FROM pg_policy WHERE polrelid=format('public.%I',tbl)::regclass AND polname='knowledge_owner') THEN
   EXECUTE format('CREATE POLICY knowledge_owner ON public.%I USING ("userId"=current_setting(''routineos.owner_id'',true)) WITH CHECK ("userId"=current_setting(''routineos.owner_id'',true))',tbl);
  END IF;
 END LOOP;
END $$;

-- Retire evidence and remove its content when the upstream record changes.
CREATE OR REPLACE FUNCTION public.routineos_memory_change()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE x jsonb; uid text; rid text; d text;
BEGIN
 FOREACH x IN ARRAY ARRAY[to_jsonb(OLD),to_jsonb(NEW)] LOOP
  CONTINUE WHEN x IS NULL;
  uid:=x->>'userId'; rid:=x->>'id'; d:=x->>'date';
  IF TG_TABLE_NAME='HabitCheck' THEN
   SELECT "userId" INTO uid FROM public."Habit" WHERE id=x->>'habitId';
  ELSIF TG_TABLE_NAME='GoalRevision' THEN
   rid:=x->>'goalId';
   SELECT "userId" INTO uid FROM public."Goal" WHERE id=rid;
  END IF;
  CONTINUE WHEN uid IS NULL;
  IF TG_OP='DELETE' THEN
   DELETE FROM public."KnowledgeNode" WHERE "userId"=uid AND ref=rid AND (
    (TG_TABLE_NAME='Goal' AND origin='goal') OR (TG_TABLE_NAME='DailyPlan' AND origin='task') OR
    (TG_TABLE_NAME='PersonalExperiment' AND origin='experiment') OR (TG_TABLE_NAME='PlanProposal' AND origin='recovery'));
  END IF;
  UPDATE public."KnowledgeNode" SET state='STALE',label='Evidence changed',data='{}',version=version+1,"updatedAt"=(CURRENT_TIMESTAMP AT TIME ZONE 'UTC')
   WHERE "userId"=uid AND state<>'STALE' AND (
   (origin='twin' AND TG_TABLE_NAME NOT IN ('PersonalExperiment','PlanProposal') AND (d IS NULL OR d BETWEEN data->>'start' AND data->>'end')) OR
   (origin='recovery' AND ((TG_TABLE_NAME='PlanProposal' AND ref=rid) OR (TG_TABLE_NAME IN ('DailyPlan','DailyRoutine') AND d BETWEEN data->>'start' AND data->>'end'))) OR
   (origin='experiment' AND TG_TABLE_NAME='PersonalExperiment' AND ref=rid) OR
   (origin='goal' AND TG_TABLE_NAME IN ('Goal','GoalRevision') AND ref=rid) OR
   (origin='task' AND TG_TABLE_NAME='DailyPlan' AND ref=rid));
 END LOOP;
 RETURN NULL;
END $$;
REVOKE ALL ON FUNCTION public.routineos_memory_change() FROM PUBLIC;
DO $$
DECLARE tbl text;
BEGIN
 FOREACH tbl IN ARRAY ARRAY['DailyRoutine','DailyPlan','Goal','GoalRevision','FocusSession','HabitCheck','Habit','PlanProposal','PersonalExperiment'] LOOP
 EXECUTE format('CREATE OR REPLACE TRIGGER memory_change AFTER INSERT OR UPDATE OR DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.routineos_memory_change()',tbl);
 END LOOP;
END $$;
