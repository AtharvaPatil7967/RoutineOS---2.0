-- Local only. Caller checks the database host and opens a transaction.
DO $$
BEGIN
  IF current_database() NOT IN ('postgres','routineos_test')
     OR inet_server_addr() IS DISTINCT FROM inet '127.0.0.1' THEN
    RAISE EXCEPTION 'Expected the isolated database';
  END IF;
END $$;
CREATE TABLE IF NOT EXISTS public."PlanProposal" (
  id text PRIMARY KEY,
  "userId" text NOT NULL REFERENCES public."User"(id) ON DELETE CASCADE ON UPDATE CASCADE,
  source text NOT NULL,
  "createdAt" timestamp(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  status text NOT NULL DEFAULT 'pending',
  payload jsonb NOT NULL,
  decision jsonb,
  "decidedAt" timestamp(3)
);
CREATE INDEX IF NOT EXISTS "PlanProposal_userId_createdAt_idx"
  ON public."PlanProposal" ("userId","createdAt");
ALTER TABLE public."PlanProposal" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public."PlanProposal" FROM PUBLIC;
DO $$
DECLARE r text;
BEGIN
  FOREACH r IN ARRAY ARRAY['anon','authenticated','service_role'] LOOP
    IF EXISTS (SELECT FROM pg_roles WHERE rolname=r) THEN
      EXECUTE format('REVOKE ALL ON public."PlanProposal" FROM %I',r);
    END IF;
  END LOOP;
  IF EXISTS (SELECT FROM pg_roles WHERE rolname='routineos_app') THEN
    GRANT SELECT,INSERT,UPDATE,DELETE ON public."PlanProposal" TO routineos_app;
  END IF;
  IF NOT EXISTS (SELECT FROM pg_policy WHERE polrelid='public."PlanProposal"'::regclass AND polname='proposal_owner') THEN
    CREATE POLICY proposal_owner ON public."PlanProposal"
      USING ("userId"=current_setting('routineos.owner_id',true))
      WITH CHECK ("userId"=current_setting('routineos.owner_id',true));
  END IF;
END $$;
-- Proposals retain task labels. Purge affected owner history on source erasure.
CREATE OR REPLACE FUNCTION public.routineos_proposal_erase()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE uid text;
BEGIN
  IF TG_TABLE_NAME='GoalRevision' THEN
    SELECT "userId" INTO uid FROM public."Goal" WHERE id=OLD."goalId";
  ELSE
    uid:=OLD."userId";
  END IF;
  IF TG_TABLE_NAME='DailyPlan' THEN
    DELETE FROM public."PlanProposal" WHERE "userId"=uid AND (payload->'originalDates') ? OLD.date;
  ELSE
    DELETE FROM public."PlanProposal" WHERE "userId"=uid;
  END IF;
  RETURN NULL;
END $$;
REVOKE ALL ON FUNCTION public.routineos_proposal_erase() FROM PUBLIC;
DO $$
DECLARE tbl text;
BEGIN
  FOREACH tbl IN ARRAY ARRAY['DailyRoutine','DailyPlan','Goal','GoalRevision'] LOOP
    EXECUTE format('CREATE OR REPLACE TRIGGER erase_proposals AFTER DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.routineos_proposal_erase()',tbl);
  END LOOP;
END $$;
