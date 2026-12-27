-- Local only. Caller checks the database host and opens a transaction.
DO $$
BEGIN
  IF current_database() NOT IN ('postgres','routineos_test')
     OR inet_server_addr() IS DISTINCT FROM inet '127.0.0.1' THEN
    RAISE EXCEPTION 'Expected the isolated database';
  END IF;
END $$;
CREATE TABLE IF NOT EXISTS public."SimulationScenario" (
  id text PRIMARY KEY,
  "userId" text NOT NULL REFERENCES public."User"(id) ON DELETE CASCADE ON UPDATE CASCADE,
  source text NOT NULL,
  "createdAt" timestamp(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "asOf" timestamp(3) NOT NULL,
  input jsonb NOT NULL,
  report jsonb,
  stale boolean NOT NULL DEFAULT false
);
CREATE INDEX IF NOT EXISTS "SimulationScenario_userId_createdAt_idx"
  ON public."SimulationScenario" ("userId","createdAt");
ALTER TABLE public."SimulationScenario" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public."SimulationScenario" FROM PUBLIC;
DO $$
DECLARE r text;
BEGIN
  FOREACH r IN ARRAY ARRAY['anon','authenticated','service_role'] LOOP
    IF EXISTS (SELECT FROM pg_roles WHERE rolname=r) THEN
      EXECUTE format('REVOKE ALL ON public."SimulationScenario" FROM %I',r);
    END IF;
  END LOOP;
  IF EXISTS (SELECT FROM pg_roles WHERE rolname='routineos_app') THEN
    GRANT SELECT,INSERT,UPDATE,DELETE ON public."SimulationScenario" TO routineos_app;
  END IF;
  IF NOT EXISTS (SELECT FROM pg_policy WHERE polrelid='public."SimulationScenario"'::regclass AND polname='scenario_owner') THEN
    CREATE POLICY scenario_owner ON public."SimulationScenario"
      USING ("userId"=current_setting('routineos.owner_id',true))
      WITH CHECK ("userId"=current_setting('routineos.owner_id',true));
  END IF;
END $$;
CREATE OR REPLACE FUNCTION public.routineos_scenario_change()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE item jsonb; uid text;
BEGIN
  FOREACH item IN ARRAY ARRAY[to_jsonb(OLD),to_jsonb(NEW)] LOOP
    CONTINUE WHEN item IS NULL;
    IF TG_TABLE_NAME='GoalRevision' THEN
      SELECT "userId" INTO uid FROM public."Goal" WHERE id=item->>'goalId';
    ELSE
      uid:=item->>'userId';
    END IF;
    IF uid IS NOT NULL THEN
      PERFORM pg_advisory_xact_lock(hashtextextended(uid,311));
      IF TG_OP='DELETE' THEN
        UPDATE public."SimulationScenario" SET stale=true,report=NULL WHERE "userId"=uid AND report IS NOT NULL;
      ELSE
        UPDATE public."SimulationScenario" SET stale=true WHERE "userId"=uid AND NOT stale;
      END IF;
    END IF;
  END LOOP;
  RETURN NULL;
END $$;
REVOKE ALL ON FUNCTION public.routineos_scenario_change() FROM PUBLIC;
DO $$
DECLARE tbl text;
BEGIN
  FOREACH tbl IN ARRAY ARRAY['DailyRoutine','DailyPlan','Goal','GoalRevision'] LOOP
    EXECUTE format('CREATE OR REPLACE TRIGGER invalidate_scenario AFTER INSERT OR UPDATE OR DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.routineos_scenario_change()',tbl);
  END LOOP;
END $$;
