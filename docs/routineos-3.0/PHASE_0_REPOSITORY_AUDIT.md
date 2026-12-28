# Phase 0 repository audit

## Executive summary

The inspected RoutineOS 2.0 working tree is a usable authenticated Next.js app with reusable planning and evidence services. The six local verification commands passed, including 64 checks in `npm test` and the separate browser/database suite. The local historical cluster had zero daily routines, so personalized training and the prior import count remain unverified. The product can start Phase 1 design system work using synthetic data. The previously reported Supabase permissions finding remains the critical hosted-release blocker.

## Repository and tooling

Root `[workspace]`, branch `main` tracking `origin/main`, HEAD `2d2e09b`. Before Phase 0 documentation, Git reported 61 modified tracked paths and 63 untracked files when expanded. The upgrade is in that working tree. HEAD alone does not represent what was verified. Existing changes were preserved.

| Layer | Lockfile or runtime versions |
| --- | --- |
| Runtime | Node 22.19.0, npm 10.9.3, Next 16.4.6, React and React DOM 19.2.8, TypeScript 5.9.3 |
| Data/auth | Prisma 5.22.0, embedded-postgres 18.6.0-beta.19, bcryptjs 3.0.3, jsonwebtoken 9.0.3, Zod 4.6.6 |
| UI | Tailwind and Tailwind/PostCSS 4.3.3, Lucide 1.45.0, Recharts 3.10.1, custom theme CSS |
| Checks and tooling | ESLint 9.39.5 / eslint-config-next 16.4.6, tsx 4.23.15, Playwright Core 1.65.1, Prettier 3.10.1, xlsx 0.20.3 for import tooling |

Configuration sources are [package manifest](../../package.json#L5), package lock, tsconfig, eslint config, PostCSS and Next config. `src/app` contains pages, Route Handlers, layout and manifest. `src/components` holds shared dialogs, global shell, goal/achievement displays, pattern report, week strip, planner templates and reminders. `src/context` owns current session state. `src/lib` holds auth, database, validation, civil date/duration math, analytics/scoring, templates and plan blocks, staging guard, and `coach/` provider, local matching, evidence and facts. `prisma` holds schema and hand-applied SQL. `scripts` includes local setup plus historical imports, backup, hosted verifiers and one-off checks. `tests` includes node:test units, ephemeral Postgres and Playwright journeys. `public` serves PWA assets and offline page. `scratch`, dotenv files and backups are ignored. Existing Windows shortcut/startup scripts are outside the verified isolated command path.

## Application boundaries and entry points

- [RootLayout](../../src/app/layout.tsx#L12) renders the shared shell and appearance setup, [AuthProvider](../../src/context/AuthContext.tsx#L24) reads session state, and [AppShell](../../src/components/layout/AppShell.tsx#L29) supplies authenticated navigation. [Proxy](../../src/proxy.ts#L2) handles early cookie presence, cross-origin write rejection and cache directives. Backend authorization relies on verified session plus owner predicates.
- [getCurrentUser](../../src/lib/auth.ts#L39) verifies a signed JWT, resolves the owning account and selects limited settings. Auth routes implement password hashing, cookie set/clear and isolated demo account creation. Pragmatic per-process rate limits protect sign-in and AI.
- [Prisma singleton](../../src/lib/db.ts#L4) checks staging target before creating its client, and uses app predicates for owner filtering. Direct user relations filter on userId, children such as habit checks and messages go through an owner-scoped parent. [Routine save](../../src/app/api/routines/route.ts#L207), [plan save](../../src/app/api/plans/route.ts#L68), and [focus mutations](../../src/app/api/focus/route.ts#L104) combine revisions, isolation and transactions around changes. Report summaries use bounded owner/date ranges.
- [analytics](../../src/lib/analytics.ts#L127), [scoring](../../src/lib/scoring.ts#L69), [behavior](../../src/lib/behavior.ts#L103), [goal history](../../src/lib/goalHistory.ts#L12) and [getEvidence](../../src/lib/coach/evidence.ts#L26) compute current stats. [Coach provider](../../src/lib/coach/provider.ts#L1) wraps the compatible APIs and [assistant](../../src/app/api/assistant/route.ts#L77) selects scoped facts, streams NDJSON and stores completed turns. See [future AI design](AGENTIC_AI_ARCHITECTURE.md).

## Endpoint index

All paths below are under `/api`. Handler filenames are `src/app/api/<path>/route.ts`. Public auth endpoints initiate sessions. Protected endpoints verify session in handlers or their evidence service.

| Group | Methods and paths |
| --- | --- |
| Session | POST auth/login, auth/register, auth/demo, auth/logout. GET auth/me. |
| Tracking | GET dashboard. GET/POST routines. GET/PUT/DELETE routines/[id]. GET/POST plans. DELETE plans/[id]. POST plans/convert. |
| Planning/execution | POST planner. GET/POST/DELETE templates. GET/POST/PATCH habits. GET/POST/PATCH focus. |
| Review and AI | GET analytics/weekly, analytics/longterm, evidence. GET/POST goals. GET/POST/PATCH/DELETE assistant. POST draft. |
| Account and data | GET/PUT settings. GET backup/export. POST backup/seed and backup/clear, demo-scoped. |

There are 25 API handlers and 15 pages. [UI audit](UI_UX_SPECIFICATION.md) lists every page and maps it to the proposed information architecture. In addition, the manifest route serves PWA metadata.

## Feature inventory

**VERIFIED** refers to behavior exercised in fresh tests or the browser audit. It does not imply exhaustive feature coverage. **IMPLEMENTED BUT UNVERIFIED** denotes static inspection alone. **PARTIALLY IMPLEMENTED** denotes missing scope explicitly called out. Integration references below point to [integration.mjs](../../tests/integration.mjs) and [local-acceptance.mjs](../../tests/local-acceptance.mjs), with calculation units in [behavior tests](../../tests/behavior.test.ts) and the two duration scripts.

| Feature / status | Routes, source and entities | Automated evidence | Reuse, limitation and future work |
| --- | --- | --- | --- |
| Auth / VERIFIED | /login, /register, /api/auth/* · [auth.ts](../../src/lib/auth.ts) · User, UserSettings | Integration registration/login/session/owner isolation/logout, auth views captured | Reuse signed session and source scopes. Add revocation, stronger auth and privacy gates later. |
| Settings / VERIFIED | /settings, /api/settings · [settings handler](../../src/app/api/settings/route.ts) · UserSettings + device storage | Browser theme toggle/persistence, reminder fixtures | Reuse appearance and scoring. Add IANA timezone and consent/exposure settings. |
| Daily routine / VERIFIED | /daily-log, /api/routines · [save route](../../src/app/api/routines/route.ts) · DailyRoutine | Integration create/edit/conflict and mobile journey | Keep confirmed writes. Add event provenance and snapshots. |
| Historical records / VERIFIED in fixtures | /calendar, /daily-log, /api/routines/[id] · [record handler](../../src/app/api/routines/%5Bid%5D/route.ts) · DailyRoutine | Legacy synthetic restore and Leave/NULL preservation, selected-date edit | Reuse revision-checked edits. Existing real history absent locally. Add append-only source revisions. |
| Study hours / VERIFIED | /daily-log, /goals, /api/routines · [durationUtils](../../src/lib/durationUtils.ts#L468) · DailyRoutine.studyHours/studyMinutes | 23 inputs, 30 calculations, observed zero and mobile logs | Keep legacy normalization. Add measurable task/subject effort and coverage. |
| Sleep / VERIFIED | /daily-log, /analytics, /api/routines · [sleep calculation](../../src/lib/durationUtils.ts#L80) · DailyRoutine sleep fields | Overnight unit case, synthetic numeric and null/zero checks | Reuse units and fields. Preserve source context and timezone uncertainty. |
| Exercise / VERIFIED | /daily-log, /analytics, /api/routines · [routine handler](../../src/app/api/routines/route.ts) · DailyRoutine running/workout/steps | Synthetic zero/null/Leave, responsive analytics flows | Reuse measures and distinguish absent. Add activity/effort events only as needed. |
| Daily Planner / VERIFIED | /planner, /api/planner, /api/plans · [planBlocks](../../src/lib/planBlocks.ts) · DailyPlan | Save, budget suggestion and revise, daily journey | Keep review and constraints. Add locked capacity, snapshots and feasible proposals. |
| Calendar / VERIFIED | /calendar, /api/routines and /api/plans · [calendar](../../src/app/calendar/page.tsx) · DailyRoutine, DailyPlan | Browser date link/deep link and edit, screen audit | Keep dates and source links. Add Timeline filters, accessible agenda and provenance. |
| Templates / VERIFIED | /planner, /api/templates · [RoutineTemplates](../../src/components/RoutineTemplates.tsx) · RoutineTemplate and DailyPlan | Owner/revision/duplicate checks and mobile confirm | Reuse plan schemas. Add version stamps and task links. |
| Habits / VERIFIED | /habits, /api/habits · [habit handler](../../src/app/api/habits/route.ts) · Habit, HabitCheck | Schedule checks, owner denial, mobile daily journey | Keep checks. Add schedule history and unknown/skip semantics. |
| Goals / VERIFIED | /goals, /api/goals · [goalHistory](../../src/lib/goalHistory.ts) · Goal, GoalRevision | Current and historical target, month-end review | Keep target revisions. Add goal-action/skill links, status outcome and provenance. |
| Focus / VERIFIED | /focus, /api/focus · [focus handler](../../src/app/api/focus/route.ts) · FocusSession, DailyRoutine | Timer state/reload, pause/resume, notes, confirmed merge | Reuse transition rules. Collect actual task effort and interruption context. |
| Behavioral analytics / VERIFIED | /analytics, /api/evidence and analytics/longterm · [behavior](../../src/lib/behavior.ts) · routines, goals, plans, checks, sessions | Correlation/forecast unit cases and scoped fixture evidence | Reuse summaries. Thin forecast is descriptive. Add validated intervals, support and baseline comparisons. |
| Plan vs actual / VERIFIED for matched daily evidence | /dashboard, /calendar, /api/evidence and /api/plans/convert · [PlanVsActualModal](../../src/components/modals/PlanVsActualModal.tsx) · DailyRoutine, DailyPlan | Matched-pair assertions and plan preview journeys | Reuse daily measures. Add pre-action plan revisions and item-level matching. |
| Weekly/monthly / VERIFIED | /weekly-analysis, /monthly-review, /api/analytics/{weekly,longterm} · [analytics](../../src/lib/analytics.ts) · daily data plus goals/revisions | Mobile month-end goal and review, historical matched values | Reuse aggregations. On-demand only, add reproducible snapshots and comparison. |
| Natural language logging / VERIFIED with local and fixture | /planner and quick log, /api/draft · [entryDraft](../../src/lib/entryDraft.ts) · draft is transient, saved DailyRoutine/DailyPlan | Parser, malformed/unsupported cases and confirm-only browser journey | Keep typed preview. Expand semantics and voice through editable confirmation. |
| AI Coach / VERIFIED locally | /assistant, /api/assistant · [local coach](../../src/lib/coach/local.ts), [facts](../../src/lib/coach/facts.ts) · AIConversation/AIMessage | Grounding, date follow-ups, save/reopen and ownership | Reuse deterministic fallback. Add shared tool authorization and evidence versions. |
| Provider adapters / PARTIALLY IMPLEMENTED | /api/assistant, /api/draft, /api/planner · [provider](../../src/lib/coach/provider.ts) · same chats, server configuration | OpenAI-compatible fixture tested failure/stream/cancel/retry. Live OpenAI and Gemini blocked by scope. | Keep narrow adapter. Add consent gating, safe measurements, provider contract acceptance. |
| Responsive / VERIFIED in Chromium | Auth, shell, mobile views · [AppShell](../../src/components/layout/AppShell.tsx) · session/user theme and local state | 320/390 daily journeys, 1280 screenshots and keyboard checks | Reuse mobile navigation/patterns. Physical device and screen-reader verification deferred. |
| Theme / VERIFIED in Chromium | /settings and full shell · [theme tokens](../../src/app/globals.css), [layout](../../src/app/layout.tsx) · UserSettings, local appearance hint | 30 captures, foreground check and setting persistence | Reuse theme prepaint. New design tokens need contrast and interaction-state validation. |
| PWA / PARTIALLY IMPLEMENTED | /manifest.webmanifest, /sw.js, /offline.html · [service worker](../../public/sw.js) · public cache only | Playwright verified offline fallback and the four public cached files. Build generated the manifest route. Physical install and push remain unverified. | Reuse public fallback and no-store. Any queued writes require owner scoping and conflict design. |
| Data control / IMPLEMENTED BUT UNVERIFIED for export | /settings, /api/backup/export, /api/backup/seed and clear · [export](../../src/app/api/backup/export/route.ts) · routines/plans/goals/templates/revisions | Seed denial verified for normal owner. No full export/erasure runtime check in Phase 0. | Extend export to all domains, add full account erasure and auditable consent. |

Personalized trained models, dedicated simulation, experiments, knowledge graph, recovery outcomes and learning assessment are **NOT IMPLEMENTED**. Verified personal historical readiness and live AI are **BLOCKED** in this phase. See [data readiness](DATA_READINESS_REPORT.md) and [module registry](MODULE_REGISTRY.md).

## Environment, startup and documentation

Runtime contract in [.env.example](../../.env.example) and [.env.staging.example](../../.env.staging.example) includes database URLs, JWT secret, optional provider/key/model/fallback/retention and staging-vs-production project refs. Real dotenv files were excluded from runtime verification. [dev-isolated](../../scripts/dev-isolated.mjs) uses a persistent loopback cluster, local passwords and schema push. [local-processes](../../scripts/local-processes.mjs) supervises PostgreSQL using pg_ctl on Windows and stops the owned Next process/process tree. Plain `dev` or `start` uses configured env and is outside verified isolation. Hosted import/inspection scripts can target configured external databases and were deliberately excluded.

Existing guidance includes [AGENTS](../../AGENTS.md), [README](../../README.md), [2.0 architecture](../../ARCHITECTURE.md), [AI architecture](../../AI_ARCHITECTURE.md), [upgrade audit](../../UPGRADE_VERIFICATION.md), [deployment/migration](../../DEPLOYMENT.md), [release readiness](../../RELEASE_READINESS.md), [local development](../../LOCAL_DEVELOPMENT_REPORT.md), [local acceptance](../../FINAL_LOCAL_ACCEPTANCE.md), and [2.0 roadmap](../../FEATURE_ROADMAP.md). See [verification](BASELINE_VERIFICATION.md), [security](SECURITY_AUDIT.md) and [handoff](PHASE_1_HANDOFF.md).
