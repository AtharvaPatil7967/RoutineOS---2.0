# RoutineOS 3.0 · Phase 13

**COMPLETE within isolated local engineering scope. Production release BLOCKED.** No hosted database connection, deployment, live provider call or private historical workbook access was used. The isolated development [preview](http://127.0.0.1:41877/login) is available while the launcher runs. Use One-Click Demo Login. The production build hides the demo route. Settings, Calendar, readiness and demo erasure passed a separate development smoke check.

## Integration architecture

[Integration registry](INTEGRATION_REGISTRY.md) · [Calendar](CALENDAR_INTEGRATION.md) · [Offline sync](OFFLINE_SYNC_ARCHITECTURE.md) · [PWA](PWA_ACCEPTANCE_REPORT.md) · [Notifications](NOTIFICATION_CONTROLS.md)

The preflight reviewed repository instructions, local Next guides, prior phase evidence and handoff, architecture, data evolution, historical preparation, memory controls, tool registry, approval, voice, reminders, provider rules, security, evaluation and roadmap. Inventory after integration covers 21 page files including the development gallery, 36 route handlers and 23 Prisma models. M25 adds one authenticated command route and two local tables. Existing planner approvals, user identity and private Python boundaries remain intact.

## Checkpoint log

|Checkpoint|Work and files|Verification and limits|Next checkpoint|
|---|---|---|---|
|13A|CalendarFiles, calendarFile, optimization, integrations API, service worker, tab storage, AuthContext, preferences and interventions, schema and launcher|Isolated preflight, UTC/DATE round trips, conflict checks, network interruption and account switch. Initial type check caught missing reminder labels. A browser run exposed a self-broadcast login redirect. Both were fixed. No live connectors or background push.|13B · data controls, security and recovery|
|13B|PrivacyCenter, settings, provider entry points, backup routes, auth and DB logging, restore and synthetic history harness|Exports matched relationships and counts. Owner checks, account veto, deletion, 3.8 rollback, role denials and separate restored database passed. Corrected the legacy projection to check new columns separately. Hosted permissions still blocked.|13C · complete regression, timings and UI|
|13C|Integration, browser, unit and Python fixture checks, evidence captures and reports|Production build, lint, type checking, full regression and focused follow-up passed. A later strategy fixture was corrected to use the current review date instead of a future calendar date. No external or personal effectiveness claims.|Stop. [Phase 14 handoff](PHASE_14_HANDOFF.md) only.|

## Data control and recovery

[Inventory](PERSONAL_DATA_INVENTORY.md) · [Portability](DATA_EXPORT_AND_IMPORT.md) · [Privacy and deletion](PRIVACY_AND_DELETION_FRAMEWORK.md) · [Backup procedure](BACKUP_AND_RESTORE_GUIDE.md)

Calendar import checks file size, bounded events, UID and interval conflicts again at confirmation. Offline drafts are opt-in in the open Settings tab and only create absent records. A password and typed confirmation protect normal account removal. JSON v1 carries category counts and scoped relations. The CSV preview accepted three synthetic records, flagged four and wrote none. The test transaction separately verified replay and rollback. PostgreSQL 18.6 restored 1,472 rows into a separate database. All 23 table digests, owner metadata, constraints and application reads passed.

## Security and acceptance

[Security audit](PHASE_13_SECURITY_AUDIT.md) · [Production blocker](PRODUCTION_SECURITY_REMEDIATION_PLAN.md) · [Module matrix](MODULE_ACCEPTANCE_MATRIX.md) · [End-to-end evidence](END_TO_END_VERIFICATION.md)

Local Data API role denials and cross-account tests passed. All 18 Copilot tool contracts and authenticated routes were exercised across the full and focused runs. Missing evidence and denied permissions are valid outcomes. The provider fixture could not override a blocked account. Tool expiration, concurrent approval and invalid input remained guarded. Database and compute failure, timeout, restart, synchronization conflict and offline recovery were tested. Ten synthetic journeys passed, with source consistency checks described in the verification report.

|Final gate|Passed|Failed|Skipped or scope|
|---|---:|---:|---|
|Application|141|0|0 skipped. 88 Node tests, 23 study checks and 30 duration checks|
|Private Python|84|0|0 skipped|
|Broad browser matrix|420|0|4 palettes, 5 widths plus state captures|
|Memory / Learning / Life / Copilot|12 / 12 / 32 / 12|0|Separate domain checks, no aggregate inflation|
|Build, lint, TypeScript|All passed|0|Production build under isolated configuration|
|PostgreSQL and browser integration|Full and focused suites passed|0 final failures|Earlier diagnostic failures corrected. Reruns not additive.|

[Visual acceptance and screenshots](PHASE_13_VISUAL_ACCEPTANCE.md) · [Performance](PHASE_13_PERFORMANCE_REPORT.md) · [Live acceptance](LIVE_INTEGRATION_ACCEPTANCE.md)

Unexecuted gates include actual physical installation and speech, screen-reader testing, external notifications, hosted services, current online advisory checks, real user history and longitudinal outcomes. A same-cluster clone cannot recover a lost host. The legacy Supabase permissions finding remains a critical blocker. Phase 14 is ready for review only.

## File inventory

* Database and launcher — prisma/schema.prisma, prisma/upgrades/3.8-integrations-local.sql and scripts/dev-isolated.mjs.
* Backend — src/app/api/integrations/route.ts, backup/{clear,export,seed}, assistant, draft, planner, analytics/{weekly,longterm}, dashboard, auth/{register,login,demo}, routines and routines/[id] route handlers. Also src/lib/{auth,db,calendarFile,optimization}.ts and src/lib/coach/{preferences,interventions}.ts.
* Client — src/components/{CalendarFiles,PrivacyCenter}.tsx, src/components/dataControls.ts, src/context/AuthContext.tsx, src/app/{calendar,settings}/page.tsx, src/app/assistant/Controls.tsx, src/app/globals.css, public/sw.js and public/offline.html.
* Verification — tests/{integration,readiness,integrations-ui,restore}.mjs, tests/data-controls.test.ts and intelligence-service/dry_run.py.
* Evidence — this report, the 17 linked Phase 13 and handoff files, phase13-ui screenshots, and additions to SYSTEM_ARCHITECTURE, DATABASE_EVOLUTION_PLAN, SECURITY_AUDIT, EVALUATION_PLAN, FEATURE_ROADMAP, MODULE_REGISTRY and DEVELOPMENT_PROGRESS. Existing uncommitted changes were retained.
