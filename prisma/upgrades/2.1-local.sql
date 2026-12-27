-- Review before cloud use. Apply only after 2.0.sql, in a transaction.
ALTER TABLE public."FocusSession" ADD COLUMN "notes" TEXT;
CREATE INDEX "FocusSession_userId_date_mode_state_idx"
  ON public."FocusSession" ("userId", "date", "mode", "state");

CREATE TABLE public."RoutineTemplate" (
  "id" TEXT PRIMARY KEY,
  "userId" TEXT NOT NULL REFERENCES public."User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "name" TEXT NOT NULL,
  "plan" JSONB NOT NULL,
  "updatedAt" TIMESTAMP(3) NOT NULL
);
CREATE UNIQUE INDEX "RoutineTemplate_userId_name_key" ON public."RoutineTemplate" ("userId", "name");

CREATE TABLE public."GoalRevision" (
  "goalId" TEXT NOT NULL REFERENCES public."Goal" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "effectiveDate" TEXT NOT NULL,
  "targetValue" DOUBLE PRECISION NOT NULL,
  CONSTRAINT "GoalRevision_pkey" PRIMARY KEY ("goalId", "effectiveDate")
);

ALTER TABLE public."RoutineTemplate" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."GoalRevision" ENABLE ROW LEVEL SECURITY;
REVOKE ALL PRIVILEGES ON public."RoutineTemplate", public."GoalRevision" FROM PUBLIC;

DO $$
DECLARE
  client_role text;
BEGIN
  FOREACH client_role IN ARRAY ARRAY['anon','authenticated','service_role'] LOOP
    IF EXISTS (SELECT FROM pg_roles WHERE rolname = client_role) THEN
      EXECUTE format('REVOKE ALL PRIVILEGES ON public."RoutineTemplate", public."GoalRevision" FROM %I', client_role);
      IF has_table_privilege(client_role, 'public."RoutineTemplate"', 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
         OR has_table_privilege(client_role, 'public."GoalRevision"', 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER') THEN
        RAISE EXCEPTION 'Residual client grants for % on new RoutineOS tables', client_role;
      END IF;
    END IF;
  END LOOP;
END $$;
