-- Local only. Caller checks the database host and opens a transaction.
DO $$
BEGIN
  IF current_database() NOT IN ('postgres','routineos_test')
     OR inet_server_addr() IS DISTINCT FROM inet '127.0.0.1' THEN
    RAISE EXCEPTION 'Expected the isolated database';
  END IF;
END $$;
CREATE TABLE IF NOT EXISTS public."LearningRecord" (
 id text PRIMARY KEY, "userId" text NOT NULL, source text NOT NULL, "nodeId" text NOT NULL,
 kind text NOT NULL CHECK(kind IN ('activity','quiz','attempt','review')),
 date text NOT NULL, origin text NOT NULL DEFAULT 'author', ref text,
 state text NOT NULL DEFAULT 'current', "uniqueKey" text NOT NULL,
 version integer NOT NULL DEFAULT 1, payload jsonb NOT NULL,
 "createdAt" timestamp(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" timestamp(3) NOT NULL,
 UNIQUE("userId",source,"uniqueKey"),
 FOREIGN KEY ("userId",source,"nodeId") REFERENCES public."KnowledgeNode"("userId",source,id) ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX IF NOT EXISTS "LearningRecord_userId_source_kind_ref_idx" ON public."LearningRecord"("userId",source,kind,ref);
CREATE INDEX IF NOT EXISTS "LearningRecord_userId_source_nodeId_idx" ON public."LearningRecord"("userId",source,"nodeId");
DO $$
DECLARE tbl text; r text;
BEGIN
 FOREACH tbl IN ARRAY ARRAY['LearningRecord'] LOOP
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

CREATE OR REPLACE FUNCTION public.learning_source_change() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 UPDATE public."LearningRecord" SET state='stale', version=version+1, payload='{}', "updatedAt"=now(), "uniqueKey"='stale:'||id
 WHERE "userId"=OLD."userId" AND kind='activity' AND origin=TG_TABLE_NAME AND ref=OLD.id AND state='current';
 RETURN NULL;
END $$;
DROP TRIGGER IF EXISTS learning_change ON public."DailyRoutine";
CREATE TRIGGER learning_change AFTER DELETE OR UPDATE OF "studyHours","studyMinutes",date,status ON public."DailyRoutine"
 FOR EACH ROW EXECUTE FUNCTION public.learning_source_change();
DROP TRIGGER IF EXISTS learning_change ON public."FocusSession";
CREATE TRIGGER learning_change AFTER DELETE OR UPDATE OF minutes,date,state ON public."FocusSession"
 FOR EACH ROW EXECUTE FUNCTION public.learning_source_change();

CREATE OR REPLACE FUNCTION public.learning_result_change() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE rec public."LearningRecord";
BEGIN
 IF TG_OP='DELETE' THEN rec:=OLD; ELSE rec:=NEW; END IF;
 IF rec.kind='attempt' THEN
 UPDATE public."PersonalExperiment" SET report=NULL, version=version+1
 WHERE "userId"=rec."userId" AND source=rec.source AND protocol->>'quiz'=rec.ref AND report IS NOT NULL
 AND sequence @> jsonb_build_array(jsonb_build_object('day',rec.date));
 END IF;
 RETURN NULL;
END $$;
DROP TRIGGER IF EXISTS learning_result ON public."LearningRecord";
CREATE TRIGGER learning_result AFTER INSERT OR UPDATE OR DELETE ON public."LearningRecord"
 FOR EACH ROW EXECUTE FUNCTION public.learning_result_change();
