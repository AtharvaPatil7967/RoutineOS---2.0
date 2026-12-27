-- Local, additive. Run as application table owner inside a transaction.
ALTER TABLE public."UserSettings" ADD COLUMN IF NOT EXISTS "blockExternal" boolean NOT NULL DEFAULT false;
CREATE TABLE IF NOT EXISTS public."CalendarCommitment" (
 "userId" text NOT NULL REFERENCES public."User"(id) ON DELETE CASCADE,
 uid text NOT NULL, date text NOT NULL, start integer NOT NULL, "end" integer NOT NULL,
 title text NOT NULL, description text, "allDay" boolean NOT NULL,
 PRIMARY KEY ("userId",uid), CHECK(start >= 0 AND start < "end" AND "end" <= 1440)
);
CREATE INDEX IF NOT EXISTS "CalendarCommitment_userId_date_idx" ON public."CalendarCommitment"("userId",date);
CREATE TABLE IF NOT EXISTS public."SyncReceipt" (
 "userId" text NOT NULL REFERENCES public."User"(id) ON DELETE CASCADE,
 mutation text NOT NULL, digest text NOT NULL, "createdAt" timestamp(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY ("userId",mutation)
);
ALTER TABLE public."CalendarCommitment" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."SyncReceipt" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public."CalendarCommitment", public."SyncReceipt" FROM PUBLIC;
DO $$ DECLARE r text; BEGIN
 FOREACH r IN ARRAY ARRAY['anon','authenticated','service_role'] LOOP
 IF EXISTS (SELECT FROM pg_roles WHERE rolname=r) THEN
 EXECUTE format('REVOKE ALL ON public."CalendarCommitment", public."SyncReceipt" FROM %I',r);
 END IF; END LOOP;
END $$;
