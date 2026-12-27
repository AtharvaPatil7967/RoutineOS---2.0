CREATE TABLE IF NOT EXISTS public."HistoryImport"(
 id text PRIMARY KEY, "userId" text NOT NULL REFERENCES public."User"(id) ON DELETE CASCADE,
 rows jsonb NOT NULL, "createdAt" timestamp(3) DEFAULT CURRENT_TIMESTAMP NOT NULL, "rolledBackAt" timestamp(3)
);
CREATE INDEX IF NOT EXISTS "HistoryImport_userId_createdAt_idx" ON public."HistoryImport"("userId","createdAt");
ALTER TABLE public."HistoryImport" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public."HistoryImport" FROM PUBLIC;
DO $$ DECLARE r text; BEGIN
 FOREACH r IN ARRAY ARRAY['anon','authenticated','service_role'] LOOP
 IF EXISTS (SELECT FROM pg_roles WHERE rolname=r) THEN
 EXECUTE format('REVOKE ALL ON public."HistoryImport" FROM %I',r);
 END IF; END LOOP;
END $$;
