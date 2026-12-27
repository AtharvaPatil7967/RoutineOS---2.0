-- Local only. Caller checks the database host and opens a transaction.
DO $$
BEGIN
  IF current_database() NOT IN ('postgres','routineos_test')
     OR inet_server_addr() IS DISTINCT FROM inet '127.0.0.1' THEN
    RAISE EXCEPTION 'Expected the isolated database';
  END IF;
END $$;
CREATE TABLE IF NOT EXISTS public."LifeRecord"(
 id text PRIMARY KEY, "userId" text NOT NULL REFERENCES public."User"(id) ON DELETE CASCADE ON UPDATE CASCADE,
 source text NOT NULL,kind text NOT NULL,date text NOT NULL,state text NOT NULL,
 version integer NOT NULL DEFAULT 1,payload jsonb NOT NULL,
 "createdAt" timestamp(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" timestamp(3) NOT NULL,
 "planId" text UNIQUE REFERENCES public."DailyPlan"(id) ON DELETE CASCADE ON UPDATE CASCADE,
 CHECK ((kind='original')=("planId" IS NOT NULL))
);
CREATE INDEX IF NOT EXISTS "LifeRecord_userId_source_kind_date_idx" ON public."LifeRecord"("userId",source,kind,date);
DO $$
DECLARE tbl text; r text;
BEGIN
 FOREACH tbl IN ARRAY ARRAY['LifeRecord'] LOOP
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

-- Capture numeric targets only on insertion. Existing plans are never backfilled.
CREATE OR REPLACE FUNCTION public.life_original() RETURNS trigger LANGUAGE plpgsql
 SECURITY DEFINER SET search_path = pg_catalog AS $$
BEGIN
 INSERT INTO public."LifeRecord"(id,"userId",source,kind,date,state,payload,"planId","updatedAt")
 VALUES ('original-'||NEW.id,NEW."userId",'canonical','original',NEW.date,'captured',
 jsonb_build_object('study',NEW."plannedStudyHours",'exercise',NEW."plannedWorkoutMinutes",'sleep',NEW."plannedSleepHours",'distance',NEW."plannedRunKm"),NEW.id,now());
 RETURN NULL;
END $$;
REVOKE ALL ON FUNCTION public.life_original() FROM PUBLIC;
DROP TRIGGER IF EXISTS life_original ON public."DailyPlan";
CREATE TRIGGER life_original AFTER INSERT ON public."DailyPlan" FOR EACH ROW EXECUTE FUNCTION public.life_original();

CREATE OR REPLACE FUNCTION public.life_links() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF OLD.kind='decision' THEN
 DELETE FROM public."KnowledgeNode" WHERE "userId"=OLD."userId" AND source=OLD.source
 AND origin='decision' AND ref=OLD.id AND (kind='Memory' OR TG_OP='DELETE');
 END IF;
 RETURN NULL;
END $$;
DROP TRIGGER IF EXISTS life_links ON public."LifeRecord";
CREATE TRIGGER life_links AFTER UPDATE OR DELETE ON public."LifeRecord" FOR EACH ROW EXECUTE FUNCTION public.life_links();
