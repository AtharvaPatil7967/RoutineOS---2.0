-- Applied by the isolated rehearsal and preview only. Inherit existing owner access.
ALTER TABLE public."AIMessage" ADD COLUMN IF NOT EXISTS copilot jsonb, ADD COLUMN IF NOT EXISTS "requestKey" text;
CREATE UNIQUE INDEX IF NOT EXISTS "AIMessage_requestKey_key" ON public."AIMessage" ("requestKey");
ALTER TABLE public."UserSettings" ADD COLUMN IF NOT EXISTS interventions jsonb;
