-- Isolated, synthetic verification. Requires authorized SET ROLE to the runtime.
BEGIN;
SET LOCAL statement_timeout='10s';
SET LOCAL ROLE routineos_runtime;
DO $checks$
DECLARE n integer;
BEGIN
 IF (SELECT count(*) FROM pg_class WHERE relnamespace='public'::regnamespace AND relkind='r'
 AND row_security_active(oid))<>24 OR (SELECT rolbypassrls OR rolsuper OR rolcreaterole OR rolcreatedb FROM pg_roles WHERE rolname=current_user)
 THEN RAISE EXCEPTION 'runtime privileges'; END IF;
 BEGIN
   CREATE TABLE public.routineos_denied_probe (id integer);
   RAISE EXCEPTION 'unexpected CREATE privilege';
 EXCEPTION WHEN insufficient_privilege THEN NULL;
 END;
 PERFORM set_config('routineos.login_email','staging-check@example.invalid',true);
 INSERT INTO public."User"(id,email,"passwordHash","updatedAt")
 VALUES ('staging-check','staging-check@example.invalid','disabled',now());
 PERFORM set_config('routineos.login_email','',true);
 PERFORM set_config('routineos.owner_id','staging-check',true);
 INSERT INTO public."DailyRoutine"(id,"userId",date,"studyMinutes","updatedAt")
 VALUES ('stage-day','staging-check','2024-01-11',45,now());
 INSERT INTO public."HistoryImport"(id,"userId",rows)
 VALUES ('stage-batch','staging-check','[]'::jsonb);
 UPDATE public."DailyRoutine" SET "studyMinutes"=75 WHERE id='stage-day';
 IF (SELECT count(*) FROM public."DailyRoutine" WHERE id='stage-day' AND "studyMinutes"=75)<>1 THEN RAISE EXCEPTION 'own row missing'; END IF;
 BEGIN
  INSERT INTO public."DailyRoutine"(id,"userId",date,"updatedAt") VALUES ('stage-duplicate','staging-check','2024-01-11',now());
  RAISE EXCEPTION 'duplicate allowed';
 EXCEPTION WHEN unique_violation THEN NULL;
 END;
 PERFORM set_config('routineos.owner_id','staging-other',true);
 BEGIN
   INSERT INTO public."HistoryImport"(id,"userId",rows)
   VALUES ('stage-denied','staging-check','[]'::jsonb);
   RAISE EXCEPTION 'cross-owner insert';
 EXCEPTION WHEN insufficient_privilege THEN NULL;
 END;
 UPDATE public."DailyRoutine" SET "studyMinutes"=1 WHERE id='stage-day';
 GET DIAGNOSTICS n=ROW_COUNT;
 IF n<>0 THEN RAISE EXCEPTION 'cross-owner update'; END IF;
 IF EXISTS(SELECT FROM public."HistoryImport") OR EXISTS(SELECT FROM public."DailyRoutine") THEN RAISE EXCEPTION 'scope leak'; END IF;
 DELETE FROM public."DailyRoutine" WHERE id='stage-day';
 GET DIAGNOSTICS n=ROW_COUNT;
 IF n<>0 THEN RAISE EXCEPTION 'cross-owner deletion'; END IF;
 PERFORM set_config('routineos.owner_id','staging-check',true);
 DELETE FROM public."User" WHERE id='staging-check';
 IF EXISTS(SELECT FROM public."HistoryImport") OR EXISTS(SELECT FROM public."DailyRoutine") THEN RAISE EXCEPTION 'cascade mismatch'; END IF;
END $checks$;
ROLLBACK;
