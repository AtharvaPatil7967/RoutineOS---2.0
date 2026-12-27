-- Caller supplies the transaction and verifies the disposable local target.
-- Existing development db push may already have provisioned the Prisma shape.
CREATE TABLE IF NOT EXISTS public."IntelligenceSnapshot" (
    "userId" text PRIMARY KEY REFERENCES public."User"(id) ON DELETE CASCADE ON UPDATE CASCADE,
    source text NOT NULL,
    "featureVersion" text NOT NULL,
    "asOf" timestamp(3) NOT NULL,
    "computationId" text NOT NULL,
    result jsonb NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS "IntelligenceSnapshot_computationId_key"
  ON public."IntelligenceSnapshot" ("computationId");
CREATE INDEX IF NOT EXISTS "IntelligenceSnapshot_featureVersion_asOf_idx"
  ON public."IntelligenceSnapshot" ("featureVersion", "asOf");
ALTER TABLE public."IntelligenceSnapshot" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public."IntelligenceSnapshot" FROM PUBLIC;
DO $$
DECLARE role_name text;
BEGIN
  FOREACH role_name IN ARRAY ARRAY['anon','authenticated','service_role'] LOOP
    IF EXISTS (SELECT FROM pg_roles WHERE rolname=role_name) THEN
      EXECUTE format('REVOKE ALL ON public."IntelligenceSnapshot" FROM %I',role_name);
    END IF;
  END LOOP;
  IF EXISTS (SELECT FROM pg_roles WHERE rolname='routineos_app') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON public."IntelligenceSnapshot" TO routineos_app;
  END IF;
  IF NOT EXISTS (SELECT FROM pg_policy WHERE polrelid='public."IntelligenceSnapshot"'::regclass
    AND polname='snapshot_owner') THEN
    CREATE POLICY snapshot_owner ON public."IntelligenceSnapshot"
      USING ("userId" = current_setting('routineos.owner_id',true))
      WITH CHECK ("userId" = current_setting('routineos.owner_id',true));
  END IF;
END $$;

-- Serialize cache writes against source changes. Cascaded child deletes
-- without a visible parent are already handled by the parent trigger.
CREATE OR REPLACE FUNCTION public.routineos_invalidate_snapshot()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE
  data jsonb;
  owner_id text;
BEGIN
  FOREACH data IN ARRAY ARRAY[to_jsonb(OLD), to_jsonb(NEW)] LOOP
    CONTINUE WHEN data IS NULL;
    IF TG_TABLE_NAME = 'HabitCheck' THEN
      SELECT "userId" INTO owner_id FROM public."Habit" WHERE id=data->>'habitId';
    ELSIF TG_TABLE_NAME = 'GoalRevision' THEN
      SELECT "userId" INTO owner_id FROM public."Goal" WHERE id=data->>'goalId';
    ELSE
      owner_id := data->>'userId';
    END IF;
    IF owner_id IS NOT NULL THEN
      PERFORM pg_advisory_xact_lock(hashtextextended(owner_id, 311));
      DELETE FROM public."IntelligenceSnapshot" WHERE "userId" = owner_id;
    END IF;
  END LOOP;
  RETURN NULL;
END $$;
REVOKE ALL ON FUNCTION public.routineos_invalidate_snapshot() FROM PUBLIC;
DO $$
DECLARE tbl text;
BEGIN
  FOREACH tbl IN ARRAY ARRAY['DailyRoutine','DailyPlan','Goal','GoalRevision','Habit','HabitCheck','FocusSession'] LOOP
    EXECUTE format('CREATE OR REPLACE TRIGGER invalidate_intelligence AFTER INSERT OR UPDATE OR DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.routineos_invalidate_snapshot()',tbl);
  END LOOP;
END $$;
