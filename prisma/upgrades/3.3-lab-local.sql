-- Local only. Caller checks the database host and opens a transaction.
DO $$
BEGIN
  IF current_database() NOT IN ('postgres','routineos_test')
     OR inet_server_addr() IS DISTINCT FROM inet '127.0.0.1' THEN
    RAISE EXCEPTION 'Expected the isolated database';
  END IF;
END $$;
CREATE TABLE IF NOT EXISTS public."PersonalExperiment" (
  id text PRIMARY KEY,
  "userId" text NOT NULL REFERENCES public."User"(id) ON DELETE CASCADE ON UPDATE CASCADE,
  source text NOT NULL,
  "createdAt" timestamp(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  state text NOT NULL DEFAULT 'draft',
  version integer NOT NULL DEFAULT 1,
  protocol jsonb NOT NULL,
  history jsonb NOT NULL DEFAULT '[]',
  sequence jsonb NOT NULL DEFAULT '[]',
  entries jsonb NOT NULL DEFAULT '{}',
  pauses jsonb NOT NULL DEFAULT '[]',
  "approvedAt" timestamp(3),
  report jsonb
);
CREATE INDEX IF NOT EXISTS "PersonalExperiment_userId_createdAt_idx"
  ON public."PersonalExperiment" ("userId","createdAt");
ALTER TABLE public."PersonalExperiment" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public."PersonalExperiment" FROM PUBLIC;
DO $$
DECLARE r text;
BEGIN
  FOREACH r IN ARRAY ARRAY['anon','authenticated','service_role'] LOOP
    IF EXISTS (SELECT FROM pg_roles WHERE rolname=r) THEN
      EXECUTE format('REVOKE ALL ON public."PersonalExperiment" FROM %I',r);
    END IF;
  END LOOP;
  IF EXISTS (SELECT FROM pg_roles WHERE rolname='routineos_app') THEN
    GRANT SELECT,INSERT,UPDATE,DELETE ON public."PersonalExperiment" TO routineos_app;
  END IF;
  IF NOT EXISTS (SELECT FROM pg_policy WHERE polrelid='public."PersonalExperiment"'::regclass AND polname='lab_owner') THEN
    CREATE POLICY lab_owner ON public."PersonalExperiment"
      USING ("userId"=current_setting('routineos.owner_id',true))
      WITH CHECK ("userId"=current_setting('routineos.owner_id',true));
  END IF;
END $$;
-- Derived automatic measurements are always read live. Erase affected summaries.
CREATE OR REPLACE FUNCTION public.routineos_invalidate_lab()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE item jsonb; uid text; d text; affected text[];
BEGIN
  FOREACH item IN ARRAY ARRAY[to_jsonb(OLD),to_jsonb(NEW)] LOOP
    CONTINUE WHEN item IS NULL;
    uid:=item->>'userId';
    d:=item->>'date';
    CASE TG_TABLE_NAME
    WHEN 'DailyRoutine' THEN affected:=ARRAY['study','execution','goal'];
    WHEN 'DailyPlan' THEN affected:=ARRAY['tasks','execution','recovery'];
    WHEN 'FocusSession' THEN affected:=ARRAY['focus'];
    WHEN 'HabitCheck' THEN
      SELECT "userId" INTO uid FROM public."Habit" WHERE id=item->>'habitId';
      affected:=ARRAY['habits'];
    WHEN 'Habit' THEN affected:=ARRAY['habits'];
    WHEN 'GoalRevision' THEN
      SELECT "userId" INTO uid FROM public."Goal" WHERE id=item->>'goalId';
      affected:=ARRAY['goal'];
    WHEN 'Goal' THEN affected:=ARRAY['goal'];
    WHEN 'PlanProposal' THEN
      CONTINUE WHEN item->>'status' IS DISTINCT FROM 'applied';
      affected:=ARRAY['recovery'];
    END CASE;
    IF uid IS NOT NULL THEN
      UPDATE public."PersonalExperiment"
      SET report=NULL,state='completed',version=version+1
      WHERE "userId"=uid AND report IS NOT NULL
        AND (protocol->>'primary'=ANY(affected) OR protocol->>'secondary'=ANY(affected))
        AND (d IS NULL OR sequence @> jsonb_build_array(jsonb_build_object('day',d)));
    END IF;
  END LOOP;
  RETURN NULL;
END $$;
REVOKE ALL ON FUNCTION public.routineos_invalidate_lab() FROM PUBLIC;
DO $$
DECLARE tbl text;
BEGIN
  FOREACH tbl IN ARRAY ARRAY['DailyRoutine','DailyPlan','FocusSession','Goal','GoalRevision','Habit','HabitCheck','PlanProposal'] LOOP
    EXECUTE format('CREATE OR REPLACE TRIGGER invalidate_lab AFTER INSERT OR UPDATE OR DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.routineos_invalidate_lab()',tbl);
  END LOOP;
END $$;
