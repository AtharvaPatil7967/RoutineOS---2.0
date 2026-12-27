-- Empty staging only. Apply as a single transaction after authenticated project verification.
-- The calling runner must set the transaction-local routineos.bootstrap_target.
SET LOCAL search_path = pg_catalog;
SET LOCAL lock_timeout = '3s';
SET LOCAL statement_timeout = '30s';
DO $guard$
BEGIN
 IF current_setting('routineos.bootstrap_target',true) IS DISTINCT FROM 'fdqazjrwknzwpfjhffwm'
 OR current_database() NOT IN ('postgres','routineos_staging_test')
 OR current_setting('server_version_num')::int < 170000
 OR EXISTS (SELECT FROM pg_namespace WHERE nspname='routineos_private')
 OR EXISTS (SELECT FROM pg_type WHERE typnamespace='public'::regnamespace)
 OR EXISTS (SELECT 1 FROM pg_class WHERE relnamespace='public'::regnamespace)
 OR EXISTS (SELECT 1 FROM pg_proc WHERE pronamespace='public'::regnamespace)
 OR EXISTS (SELECT 1 FROM pg_roles WHERE rolname IN ('routineos_owner','routineos_runtime','routineos_deploy'))
 THEN RAISE EXCEPTION 'Wrong target or staging objects already exist'; END IF;
END $guard$;
CREATE ROLE routineos_owner NOLOGIN NOINHERIT;
CREATE ROLE routineos_deploy NOLOGIN NOINHERIT CONNECTION LIMIT 1;
CREATE ROLE routineos_runtime NOLOGIN NOINHERIT CONNECTION LIMIT 4;
GRANT routineos_owner TO CURRENT_USER WITH INHERIT FALSE;
GRANT routineos_owner TO routineos_deploy WITH INHERIT FALSE;
GRANT USAGE, CREATE ON SCHEMA public TO routineos_owner;
GRANT USAGE ON SCHEMA public TO routineos_runtime;
CREATE SCHEMA routineos_private AUTHORIZATION routineos_owner;
SET LOCAL ROLE routineos_owner;
REVOKE ALL ON SCHEMA routineos_private FROM PUBLIC,anon,authenticated,service_role;
ALTER DEFAULT PRIVILEGES REVOKE ALL ON TABLES FROM PUBLIC,anon,authenticated,service_role;
ALTER DEFAULT PRIVILEGES REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC,anon,authenticated,service_role;
ALTER DEFAULT PRIVILEGES REVOKE ALL ON SEQUENCES FROM PUBLIC,anon,authenticated,service_role;
CREATE TABLE public."AIConversation" (
  id text NOT NULL,
  "userId" text NOT NULL,
  title text NOT NULL,
  "createdAt" timestamp(3) without time zone NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" timestamp(3) without time zone NOT NULL
);
ALTER TABLE public."AIConversation" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public."AIConversation" FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT, DELETE, UPDATE ON public."AIConversation" TO routineos_runtime;
CREATE TABLE public."AIMessage" (
  id text NOT NULL,
  "conversationId" text NOT NULL,
  role text NOT NULL,
  content text NOT NULL,
  "createdAt" timestamp(3) without time zone NOT NULL DEFAULT CURRENT_TIMESTAMP,
  copilot jsonb,
  "requestKey" text
);
ALTER TABLE public."AIMessage" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public."AIMessage" FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT, DELETE, UPDATE ON public."AIMessage" TO routineos_runtime;
CREATE TABLE public."CalendarCommitment" (
  "userId" text NOT NULL,
  uid text NOT NULL,
  date text NOT NULL,
  start integer NOT NULL,
  "end" integer NOT NULL,
  title text NOT NULL,
  description text,
  "allDay" boolean NOT NULL
);
ALTER TABLE public."CalendarCommitment" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public."CalendarCommitment" FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT, DELETE, UPDATE ON public."CalendarCommitment" TO routineos_runtime;
CREATE TABLE public."DailyPlan" (
  id text NOT NULL,
  "userId" text NOT NULL,
  date text NOT NULL,
  "plannedStudyHours" double precision,
  "plannedRunKm" double precision,
  "plannedWorkoutMinutes" integer,
  "plannedSleepHours" double precision,
  "plannedHobby" boolean NOT NULL DEFAULT false,
  notes text,
  "customFields" text,
  "createdAt" timestamp(3) without time zone NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" timestamp(3) without time zone NOT NULL
);
ALTER TABLE public."DailyPlan" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public."DailyPlan" FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT, DELETE, UPDATE ON public."DailyPlan" TO routineos_runtime;
CREATE TABLE public."DailyRoutine" (
  id text NOT NULL,
  "userId" text NOT NULL,
  date text NOT NULL,
  "dayOfWeek" text,
  status text NOT NULL DEFAULT 'COMPLETED'::text,
  "studyHours" double precision,
  "studyMinutes" integer,
  "studySubject" text,
  "studyNotes" text,
  bedtime text,
  "wakeTime" text,
  "nightSleepHours" double precision,
  "afternoonSleepHours" double precision,
  "totalSleepHours" double precision,
  "runDistanceKm" double precision,
  "runDurationMinutes" integer,
  "workoutDurationMinutes" integer,
  "workoutType" text,
  steps integer,
  "hobbyCompleted" boolean NOT NULL DEFAULT false,
  "hobbyType" text,
  "hobbyDurationMinutes" integer,
  "hobbyNotes" text,
  "customFields" text,
  notes text,
  "dailyScore" double precision,
  "createdAt" timestamp(3) without time zone NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" timestamp(3) without time zone NOT NULL
);
ALTER TABLE public."DailyRoutine" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public."DailyRoutine" FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT, DELETE, UPDATE ON public."DailyRoutine" TO routineos_runtime;
CREATE TABLE public."FocusSession" (
  id text NOT NULL,
  "userId" text NOT NULL,
  date text NOT NULL,
  subject text NOT NULL,
  task text NOT NULL,
  minutes integer NOT NULL,
  mode text NOT NULL,
  "endsAt" timestamp(3) without time zone,
  "remainingMs" integer NOT NULL,
  state text NOT NULL,
  logged boolean NOT NULL DEFAULT false,
  "createdAt" timestamp(3) without time zone NOT NULL DEFAULT CURRENT_TIMESTAMP,
  notes text
);
ALTER TABLE public."FocusSession" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public."FocusSession" FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT, DELETE, UPDATE ON public."FocusSession" TO routineos_runtime;
CREATE TABLE public."Goal" (
  id text NOT NULL,
  "userId" text NOT NULL,
  type text NOT NULL,
  period text NOT NULL,
  "targetValue" double precision NOT NULL,
  "createdAt" timestamp(3) without time zone NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" timestamp(3) without time zone NOT NULL
);
ALTER TABLE public."Goal" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public."Goal" FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT, DELETE, UPDATE ON public."Goal" TO routineos_runtime;
CREATE TABLE public."GoalRevision" (
  "goalId" text NOT NULL,
  "effectiveDate" text NOT NULL,
  "targetValue" double precision NOT NULL
);
ALTER TABLE public."GoalRevision" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public."GoalRevision" FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT, DELETE, UPDATE ON public."GoalRevision" TO routineos_runtime;
CREATE TABLE public."Habit" (
  id text NOT NULL,
  "userId" text NOT NULL,
  name text NOT NULL,
  weekdays integer[],
  minutes integer,
  paused boolean NOT NULL DEFAULT false,
  "startDate" text NOT NULL
);
ALTER TABLE public."Habit" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public."Habit" FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT, DELETE, UPDATE ON public."Habit" TO routineos_runtime;
CREATE TABLE public."HabitCheck" (
  "habitId" text NOT NULL,
  date text NOT NULL,
  state text NOT NULL
);
ALTER TABLE public."HabitCheck" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public."HabitCheck" FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT, DELETE, UPDATE ON public."HabitCheck" TO routineos_runtime;
CREATE TABLE public."HistoryImport" (
  id text NOT NULL,
  "userId" text NOT NULL,
  rows jsonb NOT NULL,
  "createdAt" timestamp(3) without time zone NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "rolledBackAt" timestamp(3) without time zone
);
ALTER TABLE public."HistoryImport" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public."HistoryImport" FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT, DELETE, UPDATE ON public."HistoryImport" TO routineos_runtime;
CREATE TABLE public."IntelligenceSnapshot" (
  "userId" text NOT NULL,
  source text NOT NULL,
  "featureVersion" text NOT NULL,
  "asOf" timestamp(3) without time zone NOT NULL,
  "computationId" text NOT NULL,
  result jsonb NOT NULL
);
ALTER TABLE public."IntelligenceSnapshot" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public."IntelligenceSnapshot" FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT, DELETE, UPDATE ON public."IntelligenceSnapshot" TO routineos_runtime;
CREATE TABLE public."KnowledgeEdge" (
  id text NOT NULL,
  "userId" text NOT NULL,
  source text NOT NULL,
  "fromId" text NOT NULL,
  "toId" text NOT NULL,
  relation text NOT NULL,
  proof text NOT NULL,
  "createdAt" timestamp(3) without time zone NOT NULL DEFAULT CURRENT_TIMESTAMP
);
ALTER TABLE public."KnowledgeEdge" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public."KnowledgeEdge" FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT, DELETE, UPDATE ON public."KnowledgeEdge" TO routineos_runtime;
CREATE TABLE public."KnowledgeNode" (
  id text NOT NULL,
  "userId" text NOT NULL,
  source text NOT NULL,
  kind text NOT NULL,
  label text NOT NULL,
  origin text NOT NULL DEFAULT 'author'::text,
  ref text,
  "uniqueKey" text NOT NULL,
  state text NOT NULL DEFAULT 'ACTIVE'::text,
  version integer NOT NULL DEFAULT 1,
  data jsonb NOT NULL DEFAULT '{}'::jsonb,
  "createdAt" timestamp(3) without time zone NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" timestamp(3) without time zone NOT NULL
);
ALTER TABLE public."KnowledgeNode" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public."KnowledgeNode" FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT, DELETE, UPDATE ON public."KnowledgeNode" TO routineos_runtime;
CREATE TABLE public."LearningRecord" (
  id text NOT NULL,
  "userId" text NOT NULL,
  source text NOT NULL,
  "nodeId" text NOT NULL,
  kind text NOT NULL,
  date text NOT NULL,
  origin text NOT NULL DEFAULT 'author'::text,
  ref text,
  state text NOT NULL DEFAULT 'current'::text,
  "uniqueKey" text NOT NULL,
  version integer NOT NULL DEFAULT 1,
  payload jsonb NOT NULL,
  "createdAt" timestamp(3) without time zone NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" timestamp(3) without time zone NOT NULL
);
ALTER TABLE public."LearningRecord" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public."LearningRecord" FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT, DELETE, UPDATE ON public."LearningRecord" TO routineos_runtime;
CREATE TABLE public."LifeRecord" (
  id text NOT NULL,
  "userId" text NOT NULL,
  source text NOT NULL,
  kind text NOT NULL,
  date text NOT NULL,
  state text NOT NULL,
  version integer NOT NULL DEFAULT 1,
  payload jsonb NOT NULL,
  "createdAt" timestamp(3) without time zone NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" timestamp(3) without time zone NOT NULL,
  "planId" text
);
ALTER TABLE public."LifeRecord" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public."LifeRecord" FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT, DELETE, UPDATE ON public."LifeRecord" TO routineos_runtime;
CREATE TABLE public."MemoryControl" (
  "userId" text NOT NULL,
  source text NOT NULL,
  collection boolean NOT NULL DEFAULT false,
  use boolean NOT NULL DEFAULT false,
  version integer NOT NULL DEFAULT 1
);
ALTER TABLE public."MemoryControl" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public."MemoryControl" FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT, DELETE, UPDATE ON public."MemoryControl" TO routineos_runtime;
CREATE TABLE public."PersonalExperiment" (
  id text NOT NULL,
  "userId" text NOT NULL,
  source text NOT NULL,
  "createdAt" timestamp(3) without time zone NOT NULL DEFAULT CURRENT_TIMESTAMP,
  state text NOT NULL DEFAULT 'draft'::text,
  version integer NOT NULL DEFAULT 1,
  protocol jsonb NOT NULL,
  history jsonb NOT NULL DEFAULT '[]'::jsonb,
  sequence jsonb NOT NULL DEFAULT '[]'::jsonb,
  entries jsonb NOT NULL DEFAULT '{}'::jsonb,
  pauses jsonb NOT NULL DEFAULT '[]'::jsonb,
  "approvedAt" timestamp(3) without time zone,
  report jsonb
);
ALTER TABLE public."PersonalExperiment" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public."PersonalExperiment" FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT, DELETE, UPDATE ON public."PersonalExperiment" TO routineos_runtime;
CREATE TABLE public."PlanProposal" (
  id text NOT NULL,
  "userId" text NOT NULL,
  source text NOT NULL,
  "createdAt" timestamp(3) without time zone NOT NULL DEFAULT CURRENT_TIMESTAMP,
  status text NOT NULL DEFAULT 'pending'::text,
  payload jsonb NOT NULL,
  decision jsonb,
  "decidedAt" timestamp(3) without time zone
);
ALTER TABLE public."PlanProposal" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public."PlanProposal" FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT, DELETE, UPDATE ON public."PlanProposal" TO routineos_runtime;
CREATE TABLE public."RoutineTemplate" (
  id text NOT NULL,
  "userId" text NOT NULL,
  name text NOT NULL,
  plan jsonb NOT NULL,
  "updatedAt" timestamp(3) without time zone NOT NULL
);
ALTER TABLE public."RoutineTemplate" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public."RoutineTemplate" FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT, DELETE, UPDATE ON public."RoutineTemplate" TO routineos_runtime;
CREATE TABLE public."SimulationScenario" (
  id text NOT NULL,
  "userId" text NOT NULL,
  source text NOT NULL,
  "createdAt" timestamp(3) without time zone NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "asOf" timestamp(3) without time zone NOT NULL,
  input jsonb NOT NULL,
  report jsonb,
  stale boolean NOT NULL DEFAULT false
);
ALTER TABLE public."SimulationScenario" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public."SimulationScenario" FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT, DELETE, UPDATE ON public."SimulationScenario" TO routineos_runtime;
CREATE TABLE public."SyncReceipt" (
  "userId" text NOT NULL,
  mutation text NOT NULL,
  digest text NOT NULL,
  "createdAt" timestamp(3) without time zone NOT NULL DEFAULT CURRENT_TIMESTAMP
);
ALTER TABLE public."SyncReceipt" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public."SyncReceipt" FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT, DELETE, UPDATE ON public."SyncReceipt" TO routineos_runtime;
CREATE TABLE public."User" (
  id text NOT NULL,
  email text NOT NULL,
  "passwordHash" text NOT NULL,
  name text,
  "createdAt" timestamp(3) without time zone NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" timestamp(3) without time zone NOT NULL
);
ALTER TABLE public."User" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public."User" FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT, DELETE ON public."User" TO routineos_runtime;
CREATE TABLE public."UserSettings" (
  id text NOT NULL,
  "userId" text NOT NULL,
  "scoringWeights" text,
  "aiApiKey" text,
  "aiModel" text,
  theme text NOT NULL DEFAULT 'dark'::text,
  "createdAt" timestamp(3) without time zone NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" timestamp(3) without time zone NOT NULL,
  interventions jsonb,
  "blockExternal" boolean NOT NULL DEFAULT false
);
ALTER TABLE public."UserSettings" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public."UserSettings" FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT, DELETE, UPDATE ON public."UserSettings" TO routineos_runtime;
ALTER TABLE public."AIConversation" ADD CONSTRAINT "AIConversation_pkey" PRIMARY KEY (id);
ALTER TABLE public."AIMessage" ADD CONSTRAINT "AIMessage_pkey" PRIMARY KEY (id);
ALTER TABLE public."CalendarCommitment" ADD CONSTRAINT "CalendarCommitment_check" CHECK (((start >= 0) AND (start < "end") AND ("end" <= 1440)));
ALTER TABLE public."CalendarCommitment" ADD CONSTRAINT "CalendarCommitment_pkey" PRIMARY KEY ("userId", uid);
ALTER TABLE public."DailyPlan" ADD CONSTRAINT "DailyPlan_pkey" PRIMARY KEY (id);
ALTER TABLE public."DailyRoutine" ADD CONSTRAINT "DailyRoutine_pkey" PRIMARY KEY (id);
ALTER TABLE public."FocusSession" ADD CONSTRAINT "FocusSession_pkey" PRIMARY KEY (id);
ALTER TABLE public."Goal" ADD CONSTRAINT "Goal_pkey" PRIMARY KEY (id);
ALTER TABLE public."GoalRevision" ADD CONSTRAINT "GoalRevision_pkey" PRIMARY KEY ("goalId", "effectiveDate");
ALTER TABLE public."Habit" ADD CONSTRAINT "Habit_pkey" PRIMARY KEY (id);
ALTER TABLE public."HabitCheck" ADD CONSTRAINT "HabitCheck_pkey" PRIMARY KEY ("habitId", date);
ALTER TABLE public."HistoryImport" ADD CONSTRAINT "HistoryImport_pkey" PRIMARY KEY (id);
ALTER TABLE public."IntelligenceSnapshot" ADD CONSTRAINT "IntelligenceSnapshot_pkey" PRIMARY KEY ("userId");
ALTER TABLE public."KnowledgeEdge" ADD CONSTRAINT "KnowledgeEdge_pkey" PRIMARY KEY (id);
ALTER TABLE public."KnowledgeEdge" ADD CONSTRAINT "KnowledgeEdge_userId_source_fromId_toId_relation_key" UNIQUE ("userId", source, "fromId", "toId", relation);
ALTER TABLE public."KnowledgeNode" ADD CONSTRAINT "KnowledgeNode_pkey" PRIMARY KEY (id);
ALTER TABLE public."KnowledgeNode" ADD CONSTRAINT "KnowledgeNode_userId_source_id_key" UNIQUE ("userId", source, id);
ALTER TABLE public."KnowledgeNode" ADD CONSTRAINT "KnowledgeNode_userId_source_uniqueKey_key" UNIQUE ("userId", source, "uniqueKey");
ALTER TABLE public."LearningRecord" ADD CONSTRAINT "LearningRecord_kind_check" CHECK ((kind = ANY (ARRAY['activity'::text, 'quiz'::text, 'attempt'::text, 'review'::text])));
ALTER TABLE public."LearningRecord" ADD CONSTRAINT "LearningRecord_pkey" PRIMARY KEY (id);
ALTER TABLE public."LearningRecord" ADD CONSTRAINT "LearningRecord_userId_source_uniqueKey_key" UNIQUE ("userId", source, "uniqueKey");
ALTER TABLE public."LifeRecord" ADD CONSTRAINT "LifeRecord_check" CHECK (((kind = 'original'::text) = ("planId" IS NOT NULL)));
ALTER TABLE public."LifeRecord" ADD CONSTRAINT "LifeRecord_pkey" PRIMARY KEY (id);
ALTER TABLE public."LifeRecord" ADD CONSTRAINT "LifeRecord_planId_key" UNIQUE ("planId");
ALTER TABLE public."MemoryControl" ADD CONSTRAINT "MemoryControl_pkey" PRIMARY KEY ("userId", source);
ALTER TABLE public."PersonalExperiment" ADD CONSTRAINT "PersonalExperiment_pkey" PRIMARY KEY (id);
ALTER TABLE public."PlanProposal" ADD CONSTRAINT "PlanProposal_pkey" PRIMARY KEY (id);
ALTER TABLE public."RoutineTemplate" ADD CONSTRAINT "RoutineTemplate_pkey" PRIMARY KEY (id);
ALTER TABLE public."SimulationScenario" ADD CONSTRAINT "SimulationScenario_pkey" PRIMARY KEY (id);
ALTER TABLE public."SyncReceipt" ADD CONSTRAINT "SyncReceipt_pkey" PRIMARY KEY ("userId", mutation);
ALTER TABLE public."User" ADD CONSTRAINT "User_pkey" PRIMARY KEY (id);
ALTER TABLE public."UserSettings" ADD CONSTRAINT "UserSettings_pkey" PRIMARY KEY (id);
CREATE INDEX "AIConversation_userId_updatedAt_idx" ON public."AIConversation" USING btree ("userId", "updatedAt");
CREATE INDEX "AIMessage_conversationId_createdAt_idx" ON public."AIMessage" USING btree ("conversationId", "createdAt");
CREATE UNIQUE INDEX "AIMessage_requestKey_key" ON public."AIMessage" USING btree ("requestKey");
CREATE INDEX "CalendarCommitment_userId_date_idx" ON public."CalendarCommitment" USING btree ("userId", date);
CREATE INDEX "DailyPlan_userId_date_idx" ON public."DailyPlan" USING btree ("userId", date);
CREATE UNIQUE INDEX "DailyPlan_userId_date_key" ON public."DailyPlan" USING btree ("userId", date);
CREATE INDEX "DailyRoutine_userId_date_idx" ON public."DailyRoutine" USING btree ("userId", date);
CREATE UNIQUE INDEX "DailyRoutine_userId_date_key" ON public."DailyRoutine" USING btree ("userId", date);
CREATE INDEX "FocusSession_userId_createdAt_idx" ON public."FocusSession" USING btree ("userId", "createdAt");
CREATE INDEX "FocusSession_userId_date_mode_state_idx" ON public."FocusSession" USING btree ("userId", date, mode, state);
CREATE INDEX "Goal_userId_idx" ON public."Goal" USING btree ("userId");
CREATE UNIQUE INDEX "Goal_userId_type_period_key" ON public."Goal" USING btree ("userId", type, period);
CREATE INDEX "Habit_userId_paused_idx" ON public."Habit" USING btree ("userId", paused);
CREATE INDEX "HistoryImport_userId_createdAt_idx" ON public."HistoryImport" USING btree ("userId", "createdAt");
CREATE UNIQUE INDEX "IntelligenceSnapshot_computationId_key" ON public."IntelligenceSnapshot" USING btree ("computationId");
CREATE INDEX "IntelligenceSnapshot_featureVersion_asOf_idx" ON public."IntelligenceSnapshot" USING btree ("featureVersion", "asOf");
CREATE INDEX "KnowledgeEdge_userId_source_toId_idx" ON public."KnowledgeEdge" USING btree ("userId", source, "toId");
CREATE INDEX "KnowledgeNode_userId_origin_ref_idx" ON public."KnowledgeNode" USING btree ("userId", origin, ref);
CREATE INDEX "KnowledgeNode_userId_source_kind_idx" ON public."KnowledgeNode" USING btree ("userId", source, kind);
CREATE INDEX "LearningRecord_userId_source_kind_ref_idx" ON public."LearningRecord" USING btree ("userId", source, kind, ref);
CREATE INDEX "LearningRecord_userId_source_nodeId_idx" ON public."LearningRecord" USING btree ("userId", source, "nodeId");
CREATE INDEX "LifeRecord_userId_source_kind_date_idx" ON public."LifeRecord" USING btree ("userId", source, kind, date);
CREATE INDEX "PersonalExperiment_userId_createdAt_idx" ON public."PersonalExperiment" USING btree ("userId", "createdAt");
CREATE INDEX "PlanProposal_userId_createdAt_idx" ON public."PlanProposal" USING btree ("userId", "createdAt");
CREATE UNIQUE INDEX "RoutineTemplate_userId_name_key" ON public."RoutineTemplate" USING btree ("userId", name);
CREATE INDEX "SimulationScenario_userId_createdAt_idx" ON public."SimulationScenario" USING btree ("userId", "createdAt");
CREATE UNIQUE INDEX "UserSettings_userId_key" ON public."UserSettings" USING btree ("userId");
CREATE UNIQUE INDEX "User_email_key" ON public."User" USING btree (email);
ALTER TABLE public."AIConversation" ADD CONSTRAINT "AIConversation_userId_fkey" FOREIGN KEY ("userId") REFERENCES public."User"(id) ON UPDATE CASCADE ON DELETE CASCADE;
ALTER TABLE public."AIMessage" ADD CONSTRAINT "AIMessage_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES public."AIConversation"(id) ON UPDATE CASCADE ON DELETE CASCADE;
ALTER TABLE public."CalendarCommitment" ADD CONSTRAINT "CalendarCommitment_userId_fkey" FOREIGN KEY ("userId") REFERENCES public."User"(id) ON DELETE CASCADE;
ALTER TABLE public."DailyPlan" ADD CONSTRAINT "DailyPlan_userId_fkey" FOREIGN KEY ("userId") REFERENCES public."User"(id) ON UPDATE CASCADE ON DELETE CASCADE;
ALTER TABLE public."DailyRoutine" ADD CONSTRAINT "DailyRoutine_userId_fkey" FOREIGN KEY ("userId") REFERENCES public."User"(id) ON UPDATE CASCADE ON DELETE CASCADE;
ALTER TABLE public."FocusSession" ADD CONSTRAINT "FocusSession_userId_fkey" FOREIGN KEY ("userId") REFERENCES public."User"(id) ON UPDATE CASCADE ON DELETE CASCADE;
ALTER TABLE public."Goal" ADD CONSTRAINT "Goal_userId_fkey" FOREIGN KEY ("userId") REFERENCES public."User"(id) ON UPDATE CASCADE ON DELETE CASCADE;
ALTER TABLE public."GoalRevision" ADD CONSTRAINT "GoalRevision_goalId_fkey" FOREIGN KEY ("goalId") REFERENCES public."Goal"(id) ON UPDATE CASCADE ON DELETE CASCADE;
ALTER TABLE public."Habit" ADD CONSTRAINT "Habit_userId_fkey" FOREIGN KEY ("userId") REFERENCES public."User"(id) ON UPDATE CASCADE ON DELETE CASCADE;
ALTER TABLE public."HabitCheck" ADD CONSTRAINT "HabitCheck_habitId_fkey" FOREIGN KEY ("habitId") REFERENCES public."Habit"(id) ON UPDATE CASCADE ON DELETE CASCADE;
ALTER TABLE public."HistoryImport" ADD CONSTRAINT "HistoryImport_userId_fkey" FOREIGN KEY ("userId") REFERENCES public."User"(id) ON DELETE CASCADE;
ALTER TABLE public."IntelligenceSnapshot" ADD CONSTRAINT "IntelligenceSnapshot_userId_fkey" FOREIGN KEY ("userId") REFERENCES public."User"(id) ON UPDATE CASCADE ON DELETE CASCADE;
ALTER TABLE public."KnowledgeEdge" ADD CONSTRAINT "KnowledgeEdge_userId_source_fromId_fkey" FOREIGN KEY ("userId", source, "fromId") REFERENCES public."KnowledgeNode"("userId", source, id) ON DELETE CASCADE;
ALTER TABLE public."KnowledgeEdge" ADD CONSTRAINT "KnowledgeEdge_userId_source_toId_fkey" FOREIGN KEY ("userId", source, "toId") REFERENCES public."KnowledgeNode"("userId", source, id) ON DELETE CASCADE;
ALTER TABLE public."KnowledgeNode" ADD CONSTRAINT "KnowledgeNode_userId_fkey" FOREIGN KEY ("userId") REFERENCES public."User"(id) ON UPDATE CASCADE ON DELETE CASCADE;
ALTER TABLE public."LearningRecord" ADD CONSTRAINT "LearningRecord_userId_source_nodeId_fkey" FOREIGN KEY ("userId", source, "nodeId") REFERENCES public."KnowledgeNode"("userId", source, id) ON UPDATE CASCADE ON DELETE CASCADE;
ALTER TABLE public."LifeRecord" ADD CONSTRAINT "LifeRecord_planId_fkey" FOREIGN KEY ("planId") REFERENCES public."DailyPlan"(id) ON UPDATE CASCADE ON DELETE CASCADE;
ALTER TABLE public."LifeRecord" ADD CONSTRAINT "LifeRecord_userId_fkey" FOREIGN KEY ("userId") REFERENCES public."User"(id) ON UPDATE CASCADE ON DELETE CASCADE;
ALTER TABLE public."MemoryControl" ADD CONSTRAINT "MemoryControl_userId_fkey" FOREIGN KEY ("userId") REFERENCES public."User"(id) ON UPDATE CASCADE ON DELETE CASCADE;
ALTER TABLE public."PersonalExperiment" ADD CONSTRAINT "PersonalExperiment_userId_fkey" FOREIGN KEY ("userId") REFERENCES public."User"(id) ON UPDATE CASCADE ON DELETE CASCADE;
ALTER TABLE public."PlanProposal" ADD CONSTRAINT "PlanProposal_userId_fkey" FOREIGN KEY ("userId") REFERENCES public."User"(id) ON UPDATE CASCADE ON DELETE CASCADE;
ALTER TABLE public."RoutineTemplate" ADD CONSTRAINT "RoutineTemplate_userId_fkey" FOREIGN KEY ("userId") REFERENCES public."User"(id) ON UPDATE CASCADE ON DELETE CASCADE;
ALTER TABLE public."SimulationScenario" ADD CONSTRAINT "SimulationScenario_userId_fkey" FOREIGN KEY ("userId") REFERENCES public."User"(id) ON UPDATE CASCADE ON DELETE CASCADE;
ALTER TABLE public."SyncReceipt" ADD CONSTRAINT "SyncReceipt_userId_fkey" FOREIGN KEY ("userId") REFERENCES public."User"(id) ON DELETE CASCADE;
ALTER TABLE public."UserSettings" ADD CONSTRAINT "UserSettings_userId_fkey" FOREIGN KEY ("userId") REFERENCES public."User"(id) ON UPDATE CASCADE ON DELETE CASCADE;
CREATE POLICY scoped_actor ON public."AIConversation" FOR ALL TO routineos_runtime USING (("userId" = NULLIF(current_setting('routineos.owner_id'::text, true), ''::text))) WITH CHECK (("userId" = NULLIF(current_setting('routineos.owner_id'::text, true), ''::text)));
CREATE POLICY scoped_actor ON public."AIMessage" FOR ALL TO routineos_runtime USING ((( SELECT c."userId"
   FROM public."AIConversation" c
  WHERE (c.id = "AIMessage"."conversationId")) = NULLIF(current_setting('routineos.owner_id'::text, true), ''::text))) WITH CHECK ((( SELECT c."userId"
   FROM public."AIConversation" c
  WHERE (c.id = "AIMessage"."conversationId")) = NULLIF(current_setting('routineos.owner_id'::text, true), ''::text)));
CREATE POLICY scoped_actor ON public."CalendarCommitment" FOR ALL TO routineos_runtime USING (("userId" = NULLIF(current_setting('routineos.owner_id'::text, true), ''::text))) WITH CHECK (("userId" = NULLIF(current_setting('routineos.owner_id'::text, true), ''::text)));
CREATE POLICY scoped_actor ON public."DailyPlan" FOR ALL TO routineos_runtime USING (("userId" = NULLIF(current_setting('routineos.owner_id'::text, true), ''::text))) WITH CHECK (("userId" = NULLIF(current_setting('routineos.owner_id'::text, true), ''::text)));
CREATE POLICY scoped_actor ON public."DailyRoutine" FOR ALL TO routineos_runtime USING (("userId" = NULLIF(current_setting('routineos.owner_id'::text, true), ''::text))) WITH CHECK (("userId" = NULLIF(current_setting('routineos.owner_id'::text, true), ''::text)));
CREATE POLICY scoped_actor ON public."FocusSession" FOR ALL TO routineos_runtime USING (("userId" = NULLIF(current_setting('routineos.owner_id'::text, true), ''::text))) WITH CHECK (("userId" = NULLIF(current_setting('routineos.owner_id'::text, true), ''::text)));
CREATE POLICY scoped_actor ON public."Goal" FOR ALL TO routineos_runtime USING (("userId" = NULLIF(current_setting('routineos.owner_id'::text, true), ''::text))) WITH CHECK (("userId" = NULLIF(current_setting('routineos.owner_id'::text, true), ''::text)));
CREATE POLICY scoped_actor ON public."GoalRevision" FOR ALL TO routineos_runtime USING ((( SELECT g."userId"
   FROM public."Goal" g
  WHERE (g.id = "GoalRevision"."goalId")) = NULLIF(current_setting('routineos.owner_id'::text, true), ''::text))) WITH CHECK ((( SELECT g."userId"
   FROM public."Goal" g
  WHERE (g.id = "GoalRevision"."goalId")) = NULLIF(current_setting('routineos.owner_id'::text, true), ''::text)));
CREATE POLICY scoped_actor ON public."Habit" FOR ALL TO routineos_runtime USING (("userId" = NULLIF(current_setting('routineos.owner_id'::text, true), ''::text))) WITH CHECK (("userId" = NULLIF(current_setting('routineos.owner_id'::text, true), ''::text)));
CREATE POLICY scoped_actor ON public."HabitCheck" FOR ALL TO routineos_runtime USING ((( SELECT h."userId"
   FROM public."Habit" h
  WHERE (h.id = "HabitCheck"."habitId")) = NULLIF(current_setting('routineos.owner_id'::text, true), ''::text))) WITH CHECK ((( SELECT h."userId"
   FROM public."Habit" h
  WHERE (h.id = "HabitCheck"."habitId")) = NULLIF(current_setting('routineos.owner_id'::text, true), ''::text)));
CREATE POLICY scoped_actor ON public."HistoryImport" FOR ALL TO routineos_runtime USING (("userId" = NULLIF(current_setting('routineos.owner_id'::text, true), ''::text))) WITH CHECK (("userId" = NULLIF(current_setting('routineos.owner_id'::text, true), ''::text)));
CREATE POLICY snapshot_owner ON public."IntelligenceSnapshot" FOR ALL TO routineos_runtime USING (("userId" = current_setting('routineos.owner_id'::text, true))) WITH CHECK (("userId" = current_setting('routineos.owner_id'::text, true)));
CREATE POLICY knowledge_owner ON public."KnowledgeEdge" FOR ALL TO routineos_runtime USING (("userId" = current_setting('routineos.owner_id'::text, true))) WITH CHECK (("userId" = current_setting('routineos.owner_id'::text, true)));
CREATE POLICY knowledge_owner ON public."KnowledgeNode" FOR ALL TO routineos_runtime USING (("userId" = current_setting('routineos.owner_id'::text, true))) WITH CHECK (("userId" = current_setting('routineos.owner_id'::text, true)));
CREATE POLICY knowledge_owner ON public."LearningRecord" FOR ALL TO routineos_runtime USING (("userId" = current_setting('routineos.owner_id'::text, true))) WITH CHECK (("userId" = current_setting('routineos.owner_id'::text, true)));
CREATE POLICY knowledge_owner ON public."LifeRecord" FOR ALL TO routineos_runtime USING (("userId" = current_setting('routineos.owner_id'::text, true))) WITH CHECK (("userId" = current_setting('routineos.owner_id'::text, true)));
CREATE POLICY knowledge_owner ON public."MemoryControl" FOR ALL TO routineos_runtime USING (("userId" = current_setting('routineos.owner_id'::text, true))) WITH CHECK (("userId" = current_setting('routineos.owner_id'::text, true)));
CREATE POLICY lab_owner ON public."PersonalExperiment" FOR ALL TO routineos_runtime USING (("userId" = current_setting('routineos.owner_id'::text, true))) WITH CHECK (("userId" = current_setting('routineos.owner_id'::text, true)));
CREATE POLICY proposal_owner ON public."PlanProposal" FOR ALL TO routineos_runtime USING (("userId" = current_setting('routineos.owner_id'::text, true))) WITH CHECK (("userId" = current_setting('routineos.owner_id'::text, true)));
CREATE POLICY scoped_actor ON public."RoutineTemplate" FOR ALL TO routineos_runtime USING (("userId" = NULLIF(current_setting('routineos.owner_id'::text, true), ''::text))) WITH CHECK (("userId" = NULLIF(current_setting('routineos.owner_id'::text, true), ''::text)));
CREATE POLICY scenario_owner ON public."SimulationScenario" FOR ALL TO routineos_runtime USING (("userId" = current_setting('routineos.owner_id'::text, true))) WITH CHECK (("userId" = current_setting('routineos.owner_id'::text, true)));
CREATE POLICY scoped_actor ON public."SyncReceipt" FOR ALL TO routineos_runtime USING (("userId" = NULLIF(current_setting('routineos.owner_id'::text, true), ''::text))) WITH CHECK (("userId" = NULLIF(current_setting('routineos.owner_id'::text, true), ''::text)));
CREATE POLICY login_lookup ON public."User" FOR SELECT TO routineos_runtime USING ((email = NULLIF(current_setting('routineos.login_email'::text, true), ''::text)));
CREATE POLICY scoped_actor ON public."User" FOR ALL TO routineos_runtime USING ((id = NULLIF(current_setting('routineos.owner_id'::text, true), ''::text))) WITH CHECK ((id = NULLIF(current_setting('routineos.owner_id'::text, true), ''::text)));
CREATE POLICY signup ON public."User" FOR INSERT TO routineos_runtime WITH CHECK ((email = NULLIF(current_setting('routineos.login_email'::text, true), ''::text)));
CREATE POLICY scoped_actor ON public."UserSettings" FOR ALL TO routineos_runtime USING (("userId" = NULLIF(current_setting('routineos.owner_id'::text, true), ''::text))) WITH CHECK (("userId" = NULLIF(current_setting('routineos.owner_id'::text, true), ''::text)));
CREATE POLICY signup_settings ON public."UserSettings" FOR INSERT TO routineos_runtime WITH CHECK ((EXISTS ( SELECT 1
   FROM public."User" u
  WHERE ((u.id = "UserSettings"."userId") AND (u.email = NULLIF(current_setting('routineos.login_email'::text, true), ''::text))))));
CREATE POLICY signup_settings_read ON public."UserSettings" FOR SELECT TO routineos_runtime USING ((EXISTS ( SELECT 1
   FROM public."User" u
  WHERE ((u.id = "UserSettings"."userId") AND (u.email = NULLIF(current_setting('routineos.login_email'::text, true), ''::text))))));
CREATE OR REPLACE FUNCTION routineos_private.learning_result_change()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
DECLARE rec public."LearningRecord";
BEGIN
 IF TG_OP='DELETE' THEN rec:=OLD; ELSE rec:=NEW; END IF;
 IF rec.kind='attempt' THEN
 UPDATE public."PersonalExperiment" SET report=NULL, version=version+1
 WHERE "userId"=rec."userId" AND source=rec.source AND protocol->>'quiz'=rec.ref AND report IS NOT NULL
 AND sequence @> jsonb_build_array(jsonb_build_object('day',rec.date));
 END IF;
 RETURN NULL;
END $function$;
ALTER FUNCTION routineos_private.learning_result_change() SET search_path=pg_catalog;
CREATE OR REPLACE FUNCTION routineos_private.learning_source_change()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
 UPDATE public."LearningRecord" SET state='stale', version=version+1, payload='{}', "updatedAt"=now(), "uniqueKey"='stale:'||id
 WHERE "userId"=OLD."userId" AND kind='activity' AND origin=TG_TABLE_NAME AND ref=OLD.id AND state='current';
 RETURN NULL;
END $function$;
ALTER FUNCTION routineos_private.learning_source_change() SET search_path=pg_catalog;
CREATE OR REPLACE FUNCTION routineos_private.life_links()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
 IF OLD.kind='decision' THEN
 DELETE FROM public."KnowledgeNode" WHERE "userId"=OLD."userId" AND source=OLD.source
 AND origin='decision' AND ref=OLD.id AND (kind='Memory' OR TG_OP='DELETE');
 END IF;
 RETURN NULL;
END $function$;
ALTER FUNCTION routineos_private.life_links() SET search_path=pg_catalog;
CREATE OR REPLACE FUNCTION routineos_private.life_original()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
BEGIN
 INSERT INTO public."LifeRecord"(id,"userId",source,kind,date,state,payload,"planId","updatedAt")
 VALUES ('original-'||NEW.id,NEW."userId",'canonical','original',NEW.date,'captured',
 jsonb_build_object('study',NEW."plannedStudyHours",'exercise',NEW."plannedWorkoutMinutes",'sleep',NEW."plannedSleepHours",'distance',NEW."plannedRunKm"),NEW.id,now());
 RETURN NULL;
END $function$;
ALTER FUNCTION routineos_private.life_original() SET search_path=pg_catalog;
CREATE OR REPLACE FUNCTION routineos_private.routineos_invalidate_lab()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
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
END $function$;
ALTER FUNCTION routineos_private.routineos_invalidate_lab() SET search_path=pg_catalog;
CREATE OR REPLACE FUNCTION routineos_private.routineos_invalidate_snapshot()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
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
END $function$;
ALTER FUNCTION routineos_private.routineos_invalidate_snapshot() SET search_path=pg_catalog;
CREATE OR REPLACE FUNCTION routineos_private.routineos_memory_change()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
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
END $function$;
ALTER FUNCTION routineos_private.routineos_memory_change() SET search_path=pg_catalog;
CREATE OR REPLACE FUNCTION routineos_private.routineos_proposal_erase()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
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
END $function$;
ALTER FUNCTION routineos_private.routineos_proposal_erase() SET search_path=pg_catalog;
CREATE OR REPLACE FUNCTION routineos_private.routineos_scenario_change()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog'
AS $function$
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
END $function$;
ALTER FUNCTION routineos_private.routineos_scenario_change() SET search_path=pg_catalog;
CREATE TRIGGER erase_proposals AFTER DELETE ON public."DailyPlan" FOR EACH ROW EXECUTE FUNCTION routineos_private.routineos_proposal_erase();
CREATE TRIGGER invalidate_intelligence AFTER INSERT OR DELETE OR UPDATE ON public."DailyPlan" FOR EACH ROW EXECUTE FUNCTION routineos_private.routineos_invalidate_snapshot();
CREATE TRIGGER invalidate_lab AFTER INSERT OR DELETE OR UPDATE ON public."DailyPlan" FOR EACH ROW EXECUTE FUNCTION routineos_private.routineos_invalidate_lab();
CREATE TRIGGER invalidate_scenario AFTER INSERT OR DELETE OR UPDATE ON public."DailyPlan" FOR EACH ROW EXECUTE FUNCTION routineos_private.routineos_scenario_change();
CREATE TRIGGER life_original AFTER INSERT ON public."DailyPlan" FOR EACH ROW EXECUTE FUNCTION routineos_private.life_original();
CREATE TRIGGER memory_change AFTER INSERT OR DELETE OR UPDATE ON public."DailyPlan" FOR EACH ROW EXECUTE FUNCTION routineos_private.routineos_memory_change();
CREATE TRIGGER erase_proposals AFTER DELETE ON public."DailyRoutine" FOR EACH ROW EXECUTE FUNCTION routineos_private.routineos_proposal_erase();
CREATE TRIGGER invalidate_intelligence AFTER INSERT OR DELETE OR UPDATE ON public."DailyRoutine" FOR EACH ROW EXECUTE FUNCTION routineos_private.routineos_invalidate_snapshot();
CREATE TRIGGER invalidate_lab AFTER INSERT OR DELETE OR UPDATE ON public."DailyRoutine" FOR EACH ROW EXECUTE FUNCTION routineos_private.routineos_invalidate_lab();
CREATE TRIGGER invalidate_scenario AFTER INSERT OR DELETE OR UPDATE ON public."DailyRoutine" FOR EACH ROW EXECUTE FUNCTION routineos_private.routineos_scenario_change();
CREATE TRIGGER learning_change AFTER DELETE OR UPDATE OF "studyHours", "studyMinutes", date, status ON public."DailyRoutine" FOR EACH ROW EXECUTE FUNCTION routineos_private.learning_source_change();
CREATE TRIGGER memory_change AFTER INSERT OR DELETE OR UPDATE ON public."DailyRoutine" FOR EACH ROW EXECUTE FUNCTION routineos_private.routineos_memory_change();
CREATE TRIGGER invalidate_intelligence AFTER INSERT OR DELETE OR UPDATE ON public."FocusSession" FOR EACH ROW EXECUTE FUNCTION routineos_private.routineos_invalidate_snapshot();
CREATE TRIGGER invalidate_lab AFTER INSERT OR DELETE OR UPDATE ON public."FocusSession" FOR EACH ROW EXECUTE FUNCTION routineos_private.routineos_invalidate_lab();
CREATE TRIGGER learning_change AFTER DELETE OR UPDATE OF minutes, date, state ON public."FocusSession" FOR EACH ROW EXECUTE FUNCTION routineos_private.learning_source_change();
CREATE TRIGGER memory_change AFTER INSERT OR DELETE OR UPDATE ON public."FocusSession" FOR EACH ROW EXECUTE FUNCTION routineos_private.routineos_memory_change();
CREATE TRIGGER erase_proposals AFTER DELETE ON public."Goal" FOR EACH ROW EXECUTE FUNCTION routineos_private.routineos_proposal_erase();
CREATE TRIGGER invalidate_intelligence AFTER INSERT OR DELETE OR UPDATE ON public."Goal" FOR EACH ROW EXECUTE FUNCTION routineos_private.routineos_invalidate_snapshot();
CREATE TRIGGER invalidate_lab AFTER INSERT OR DELETE OR UPDATE ON public."Goal" FOR EACH ROW EXECUTE FUNCTION routineos_private.routineos_invalidate_lab();
CREATE TRIGGER invalidate_scenario AFTER INSERT OR DELETE OR UPDATE ON public."Goal" FOR EACH ROW EXECUTE FUNCTION routineos_private.routineos_scenario_change();
CREATE TRIGGER memory_change AFTER INSERT OR DELETE OR UPDATE ON public."Goal" FOR EACH ROW EXECUTE FUNCTION routineos_private.routineos_memory_change();
CREATE TRIGGER erase_proposals AFTER DELETE ON public."GoalRevision" FOR EACH ROW EXECUTE FUNCTION routineos_private.routineos_proposal_erase();
CREATE TRIGGER invalidate_intelligence AFTER INSERT OR DELETE OR UPDATE ON public."GoalRevision" FOR EACH ROW EXECUTE FUNCTION routineos_private.routineos_invalidate_snapshot();
CREATE TRIGGER invalidate_lab AFTER INSERT OR DELETE OR UPDATE ON public."GoalRevision" FOR EACH ROW EXECUTE FUNCTION routineos_private.routineos_invalidate_lab();
CREATE TRIGGER invalidate_scenario AFTER INSERT OR DELETE OR UPDATE ON public."GoalRevision" FOR EACH ROW EXECUTE FUNCTION routineos_private.routineos_scenario_change();
CREATE TRIGGER memory_change AFTER INSERT OR DELETE OR UPDATE ON public."GoalRevision" FOR EACH ROW EXECUTE FUNCTION routineos_private.routineos_memory_change();
CREATE TRIGGER invalidate_intelligence AFTER INSERT OR DELETE OR UPDATE ON public."Habit" FOR EACH ROW EXECUTE FUNCTION routineos_private.routineos_invalidate_snapshot();
CREATE TRIGGER invalidate_lab AFTER INSERT OR DELETE OR UPDATE ON public."Habit" FOR EACH ROW EXECUTE FUNCTION routineos_private.routineos_invalidate_lab();
CREATE TRIGGER memory_change AFTER INSERT OR DELETE OR UPDATE ON public."Habit" FOR EACH ROW EXECUTE FUNCTION routineos_private.routineos_memory_change();
CREATE TRIGGER invalidate_intelligence AFTER INSERT OR DELETE OR UPDATE ON public."HabitCheck" FOR EACH ROW EXECUTE FUNCTION routineos_private.routineos_invalidate_snapshot();
CREATE TRIGGER invalidate_lab AFTER INSERT OR DELETE OR UPDATE ON public."HabitCheck" FOR EACH ROW EXECUTE FUNCTION routineos_private.routineos_invalidate_lab();
CREATE TRIGGER memory_change AFTER INSERT OR DELETE OR UPDATE ON public."HabitCheck" FOR EACH ROW EXECUTE FUNCTION routineos_private.routineos_memory_change();
CREATE TRIGGER learning_result AFTER INSERT OR DELETE OR UPDATE ON public."LearningRecord" FOR EACH ROW EXECUTE FUNCTION routineos_private.learning_result_change();
CREATE TRIGGER life_links AFTER DELETE OR UPDATE ON public."LifeRecord" FOR EACH ROW EXECUTE FUNCTION routineos_private.life_links();
CREATE TRIGGER memory_change AFTER INSERT OR DELETE OR UPDATE ON public."PersonalExperiment" FOR EACH ROW EXECUTE FUNCTION routineos_private.routineos_memory_change();
CREATE TRIGGER invalidate_lab AFTER INSERT OR DELETE OR UPDATE ON public."PlanProposal" FOR EACH ROW EXECUTE FUNCTION routineos_private.routineos_invalidate_lab();
CREATE TRIGGER memory_change AFTER INSERT OR DELETE OR UPDATE ON public."PlanProposal" FOR EACH ROW EXECUTE FUNCTION routineos_private.routineos_memory_change();
RESET ROLE;
DO $verify$
BEGIN
 IF (SELECT count(*) FROM pg_class WHERE relnamespace='public'::regnamespace AND relkind='r'
     AND relrowsecurity AND relowner='routineos_owner'::regrole)<>24
 OR (SELECT count(*) FROM pg_policies WHERE schemaname='public')<>28
 OR (SELECT count(*) FROM pg_indexes WHERE schemaname='public')<>57
 OR (SELECT count(*) FROM pg_constraint WHERE connamespace='public'::regnamespace
     AND contype IN ('p','c','u','f') AND convalidated)<>57
 OR (SELECT count(*) FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid
     WHERE c.relnamespace='public'::regnamespace AND NOT t.tgisinternal AND t.tgenabled='O')<>37
 OR EXISTS (SELECT FROM pg_roles WHERE rolname IN ('routineos_runtime','routineos_owner','routineos_deploy')
     AND (rolsuper OR rolbypassrls OR rolcreaterole OR rolcreatedb OR rolcanlogin OR rolinherit))
 OR has_schema_privilege('routineos_runtime','public','CREATE')
 OR pg_has_role('routineos_runtime','routineos_owner','MEMBER')
 OR EXISTS (SELECT FROM pg_class t CROSS JOIN pg_roles r WHERE t.relnamespace='public'::regnamespace AND t.relkind='r'
 AND r.rolname IN ('anon','authenticated','service_role')
 AND (has_table_privilege(r.oid,t.oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER,MAINTAIN')
 OR has_any_column_privilege(r.oid,t.oid,'SELECT,INSERT,UPDATE,REFERENCES')))
 THEN RAISE EXCEPTION 'Staging permissions or catalog mismatch'; END IF;
END $verify$;
