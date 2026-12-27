# Phase 15.2 · Production database security and migration readiness

**Blocked. Do not deploy.** Reviewed private develop at 4a51f87. This audit uses isolated test fixtures. No hosted application records were read, no hosted DDL or DML ran, and no credential was changed.

## Immediate incident

The configured local JWT signing key occurs in two legacy script blobs on the original public repository's current main commit. The current local scripts no longer contain the key. The original public branch was verified independently by commit ID. The value is intentionally omitted. Assume compromise anywhere that key has been accepted. Hosted reuse and historical unauthorized access remain unknown.

1. Identify environments using the key through their secret stores. Preserve relevant access logs with restricted access. Request immediate authorization for coordinated replacement and session invalidation. Use independent high-entropy keys in every environment, remove acceptance of the old key on all instances, and verify that earlier tokens fail. Require new logins. Review suspicious activity, exports, account changes and incident notification obligations.
2. With repository-owner approval, contain public exposure and coordinate removal from affected files and history. A history change alone cannot revoke copied keys. Do not force push as part of this audit.
3. Scan evidence covered four private commits, six commits across the original checkout's reachable refs, and 55 built static assets. No configured database URL, matching database password or JWT value was found in private history or those assets. Common token patterns also yielded no private hits. The original repository's URL-pattern hits in example configuration and legacy deployment docs require independent review before reuse. Exact matching and pattern scans cannot certify unrelated secrets, forks, expired refs, provider logs or unobserved deployments.

## Database inventory and drift

| Surface | Observed | Decision |
| --- | --- | --- |
| Prisma 5.22 and local SQL | Schema target 3.9, 24 tables. Ordered SQL with no Prisma migration ledger. | Identify hosted state from actual catalog objects, never infer from a branch name. |
| Disposable PostgreSQL 18.6 | Rehearsed migration from five legacy tables. No remaining Prisma model drift after the change below. | Local pass only |
| Configured Supabase | Runtime transaction pool and session pool point to the same project identifier. The project environment is unconfirmed. Both endpoints returned XX000 before authentication with CA and hostname verification. Runtime error indicated tenant not found. | Obtain current dashboard connection settings and verify project state, region and account scope. No authenticated metadata available. |
| Staging | No separately identified, authorized connection available | Pending separate isolated target |
| Production | Prior audit flagged disabled RLS and effective reads on User, UserSettings, DailyRoutine, DailyPlan and Goal. | Assume unresolved until target-specific evidence is available. Pending migrations, effective grants, schema version, limits and data integrity unknown. |

## Schema and migration readiness matrix

| Rehearsal order | Objects | Local result | Hosted requirement |
| --- | --- | --- | --- |
| Legacy baseline | User, UserSettings, DailyRoutine, DailyPlan, Goal | Snapshot and restore comparison passed | Confirm existing columns, keys, duplicates, null and zero semantics |
| 2.0, protect-existing-tables, 2.1 | Conversations, messages, habits, checks, focus, templates, revisions | Transaction rollback, retry and original values verified | Review existing role dependencies first |
| 3.7 then 3.8 | Copilot settings and request keys, CalendarCommitment, SyncReceipt | Applied before intelligence triggers in the tested legacy path | Check existing settings, unique keys and FK actions |
| 3.9 | HistoryImport | Injected a NOT NULL violation after receipt DDL. Rollback removed the new table and preserved legacy data. Subsequent application passed. | Confirm owner/date uniqueness and receipt permissions |
| 3.0 through 3.3 | IntelligenceSnapshot, SimulationScenario, PlanProposal, PersonalExperiment | Transaction rollback, commit and compatible application operations passed | Verify trigger and owner scope under pooling |
| 3.4 through 3.6 | KnowledgeNode, KnowledgeEdge, MemoryControl, LearningRecord, LifeRecord | Local migration and isolation journeys passed | Test policies, grants and dependencies as the hosted runtime identity |

The first Prisma diff found three differences. CalendarCommitment, SyncReceipt and HistoryImport reference User via userId. SQL uses the default ON UPDATE NO ACTION while Prisma had implied CASCADE. Prisma now specifies NoAction on those relationships. ON DELETE CASCADE remains unchanged. No existing SQL or stored data was rewritten. If a hosted database already has CASCADE, record that drift and review separately. Prisma's model comparison does not validate all triggers, checks, privileges or policies.

For local reproduction use the isolated environment in [CI_CD_GUIDE](CI_CD_GUIDE.md), enable all listed flags and set ROUTINEOS_SCHEMA_AUDIT=1 before npm run test:integration. The diff uses the loopback test database only. Do not point local upgrade scripts, db push or the harness at a hosted instance.

## Authorization and isolation

The app signs HS256 tokens for 30 days, checks the cookie and resolves the account using Prisma. Production cookies use Secure, HttpOnly and SameSite=Lax. Logout deletes the browser cookie. A copied JWT can remain valid until expiry or key replacement. Add revocable sessions, shorter lifetimes, trusted proxy handling and shared rate limits before cloud release. The current rate limiter lives in a single process. Writes check Origin and cross-site metadata. Validate proxy protocol and host handling, missing-Origin cases, CSRF defenses and cookie behavior in staging. Keep the browser on the Next.js origin.

Tests sent anonymous and invalid-session requests to 59 exported protected methods across 33 routes. All 118 returned 401. A separate cross-origin POST returned 403. Login, registration, logout, isolated demo and health have separate entry-point rules. Demo returned 404 in production mode. Readiness returned 503 when HistoryImport was temporarily unavailable and recovered after its restoration. Readiness alone cannot certify authorization.

| Modules from the [acceptance matrix](FINAL_MODULE_ACCEPTANCE_MATRIX.md) | Shared boundary and local evidence |
| --- | --- |
| M01, M02, M03 | Routine, plans, planner, habits and focus handlers. Authenticated writes, second-account routine denial and focus journeys. |
| M04, M05, M15 | Twin and forecast. Account isolation, synthetic coverage and invalidation checks. |
| M06, M08, M12, M13, M23 | Optimizer. Cross-owner handling, guarded approvals, replay and restore. |
| M07, M09 | Simulation and experiments. Ownership, stale results and approval checks. |
| M10, M11, M14, M17 | Memory and learning. Graph isolation, permissions, provenance and corrections. |
| M16, M18, M21, M22 | Life API. Timeline, journal, reviews, deletion and owner scoping. |
| M19, M20, M24 | Copilot and assistant. Intervention permissions, fixture voice confirmation, account veto and conversation isolation. |
| M25 | Integrations, history and export. Import choice, second-user rejection, duplicate transaction, rollback after edits denied, export and sync checks. |

These are shared boundary checks. Exhaustive two-account coverage of every sub-action and real pooled sessions remains open. The application JWT does not establish a Supabase Auth identity.

The synthetic upgraded database enabled RLS on all 24 tables. Simulated anon, authenticated and service_role had no effective table or column privileges on those relations. The app owned 15 tables and nine policies existed. [PostgreSQL owners normally bypass RLS](https://www.postgresql.org/docs/current/ddl-rowsecurity.html). Owner filters in the handlers remain essential. Transaction-local routineos.owner_id is set on selected paths. A shared database login that can set this value is a trusted component. Do not claim database-enforced isolation for the entire app.

Use a dedicated migration owner and a non-owner runtime role without superuser, role creation, schema creation or BYPASSRLS. Derive explicit table and function grants per workflow. Design and test policies for all affected tables including login and registration before changing ownership. Blanket FORCE RLS could break current flows. Verify missing context denies reads, switching accounts within a pooled connection resets context and triggers cannot invalidate another owner's data.

With a confirmed target and approved read-only session, run [audit-access.sql](../../prisma/upgrades/audit-access.sql) in psql with startup files disabled. Keep results restricted. It queries catalogs in a bounded read-only transaction. Check missing roles and inherited grants, object creators, defaults, views, sequences, callable functions, trigger rights and policy expressions separately. Repeat for every exposed schema and the actual runtime role. Test real Data API boundaries under approved staging credentials. The local fixture's grants and ownership differ from fresh db push and managed roles.

## Backup and recovery

Three local JSON artifacts were inventoried by extension only. Their provenance, contents, encryption and restorability were not verified. Exports cannot substitute for a database recovery point. Hosted backup retention, access controls, successful backup time, PITR availability and recovery objectives are unknown. Check the [Supabase backup guide](https://supabase.com/docs/guides/platform/backups) against the actual plan. Obtain approval before paid operations.

The disposable PostgreSQL test stopped clients, cloned a backup and restored a separate database in the same cluster. All 1,474 synthetic rows matched by per-table counts and ordered row digests. Comparisons included 24 tables, 57 valid and ready indexes, 218 validated catalog constraints, 37 non-internal triggers, nine policies, ownership, ACLs and RLS flags. Prisma owner reads passed. Local clone and restore took 800 and 600 ms in the full run. These timings exclude remote storage, disaster recovery and cutover.

Before migration, agree on acceptable data loss and outage, freeze writes or establish a consistent recovery boundary, verify encrypted backups of records, schema and policies, and separately inventory roles, storage and application secrets. Restore to an approved independent target. Reconcile owner counts, historical dates, nulls, zeros, leave markers, timestamps, imports, exports and account deletions with restricted aggregate comparisons. Never fill in missing receipts for pre-existing dates. The local import test covered CSV and two-sheet Excel, duplicate choice, history, Timeline, Replay and safe rollback using synthetic data.

For failure before commit, abort and verify the original schema and counts. After commit, isolate writes, preserve audit evidence, select a compatible previous build or restore into a new target, reconcile intervening writes and erasure requests, and require explicit cutover approval. Preserve the source. Never automatically drop new tables or restore over live records.

## Cloud configuration

- [Supabase pooling](https://supabase.com/docs/guides/database/connecting-to-postgres) and [Prisma guidance](https://supabase.com/docs/guides/database/prisma) support evaluating transaction mode for serverless traffic. The configured DATABASE_URL uses port 6543 and pgbouncer=true. DIRECT_URL uses port 5432 on a session pooler. Verify direct connectivity for the migration runner or use an approved session-mode endpoint. Both usernames use postgres. Neither URL declares an SSL mode or a pool cap. Actual negotiated security and limits are unknown.
- Set explicit certificate and hostname verification with the trusted [Supabase CA](https://supabase.com/docs/guides/platform/ssl-enforcement) and test the pinned Prisma engine. Start staging with connection_limit=1 per function instance, measure latency and saturation, then size the client budget from maximum concurrent instances times per-instance pool size plus other clients. Check Supavisor client limits separately from its backend pool and database max_connections. Reserve administrative and recovery capacity. Keep migration credentials outside the runtime and validate secret-free builds with a placeholder direct URL where required by tooling.
- Scope secrets separately to production, preview and development. No public prefixes for database, signing or worker keys. Preview requires distinct project identifiers and both URLs targeting staging. The local deploy validator requires matching loopback URLs and cannot certify cloud settings. Check [Vercel function limits](https://vercel.com/docs/functions/limitations) for payloads, response size, exports, streaming and execution time. Measure realistic traffic before choosing a plan.
- The intelligence client rejects Vercel and remote database or compute hosts. FastAPI binds to loopback, validates host and bearer token and rejects browser origins. [Render private networks](https://render.com/docs/private-network) and [Railway private networking](https://docs.railway.com/networking/private-networking) require compatible internal connectivity. Vercel connectivity is unverified. Before deployment design and test either a colocated service pair or a separately approved secure network path with TLS, workload authentication, key rotation, bounded requests, service-only access and failure handling. Keep the current restrictions until reviewed. Do not add wildcard CORS or send worker credentials to browsers.

## Approval boundary and files

Phase 15.2 remains open. First authorize the signing-key incident response. Then verify dashboard project identity and provide current production read-only and separate staging access through secure configuration. Verify backups, least privilege, independent recovery, hosted schema diff and pooling tests. Request a separate, named change window and approval before any production migration or deployment. The recommended next work is Phase 15.2 remediation and staging verification.

Changed files are prisma/schema.prisma, prisma/upgrades/audit-access.sql, tests/integration.mjs, tests/authorization.mjs, tests/restore.mjs and this report. The full local suite passed the build, typecheck, ESLint, 90 Node tests, 23 study and 30 duration checks, 84 Python tests and isolated PostgreSQL and Chromium integration. The first endpoint inventory missed synchronous wrappers. Its corrected run passed. The expanded read-only catalog script was also tested in a focused rerun.
