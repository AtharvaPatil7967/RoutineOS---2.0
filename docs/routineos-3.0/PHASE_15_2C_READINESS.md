# Phase 15.2C — Staging recovery and managed cloud readiness

**Hold application deployment.** The portable PostgreSQL archive restored locally. Both managed poolers rejected the restricted login. No app hosting, infrastructure purchases or production changes were made. The older public deployment and historically exposed signing credential remain a mandatory production release blocker. Contain or replace that deployment under separate authorization and verify old sessions fail against every reachable endpoint before release.

## Backup receipt

Scope was the Mumbai staging project fdqazjrwknzwpfjhffwm, application baseline on private develop cfa5096. The verified PostgreSQL 17.12 client archive came from [EDB](https://www.enterprisedb.com/download-postgresql-binaries). Its published SHA-256 matched `a8cc32b7b87f849fe02f53a07a08f5f3fea1941bd607d347f1454e0502806a08`. Only client programs and support libraries were extracted.

The read-only [pg_dump](https://www.postgresql.org/docs/17/app-pgdump.html) ran on the direct TLS endpoint with verify-full, the project CA and an explicit switch to the application owner. The custom archive includes both public and routineos_private, table data, object owners, ACLs, constraints, triggers and functions. It excludes other provider schemas, publications, subscriptions, security labels and cluster-wide logins. RoutineOS uses no separate large objects in this baseline. Review extensions, large objects and schema dependencies before using this scope for a later release.

| Item | Verified result |
| --- | --- |
| Snapshot | staging-20261228-112057 |
| Plain archive | 110,584 bytes in memory |
| Ciphertext SHA-256 | `41F5A66870D44723CE31DC462FFD2ED47655E3E2685D9E135FCE56E9B250DB8B` |
| Data | 24 TABLE DATA entries, zero application rows at capture |
| Restore | 262 entries included, 9 public schema and provider metadata entries skipped |
| First run | 724 ms pg_restore, 15,054 ms from cluster initialization through validation |
| Second run | 626 ms pg_restore, 12,880 ms through validation with extra grant and index checks |

Timings exclude decryption, inventory, teardown and provisioning a real host. The original staging database remained the source only. These small empty-database measurements do not estimate recovery time for a populated site.

## Manual Free plan procedure

Use PowerShell 7.4+ in a fresh process. The tested tools directory is `D:\Daily_Tracker\scratch\staging-33d1c26`. Use the authenticated Windows account. The tools folder contains the verified pg17client directory and the existing encrypted administrator credential. The matching project CA lives one level above it. Never use an application service identity for this administrative job. Keep all secrets and binaries outside the private checkout. Check the free disk space and memory before use. The helper buffers the entire archive in memory and is intended for small staging snapshots.

```powershell
Set-Location D:\Daily_Tracker\scratch\staging-33d1c26
pwsh -NoProfile -File ..\clean151\scripts\staging-backup.ps1 -Mode Backup
pwsh -NoProfile -File ..\clean151\scripts\staging-backup.ps1 -Mode Verify -Snapshot staging-20261228-112057
```

Use the new identifier returned by Backup for subsequent verifications. Capture before every migration and after material changes. Check the SHA-256 against an independently retained receipt, verify decryption and rehearse on a disposable host before relying on a snapshot. Keep the last verified backup until a replacement passes. A failed check must halt the migration. Never run the restore against staging or an existing database.

The encrypted file and checksum live under `%LOCALAPPDATA%\RoutineOS\Recovery`. A separate random AES-256 key per snapshot is protected by CurrentUser DPAPI under `%APPDATA%\RoutineOS\RecoveryKeys`. The archive envelope contains a 12-byte nonce, 16-byte GCM authentication tag and ciphertext in that order. The authenticated plaintext is standard PGDMP. The key file contains the DPAPI-protected Base64 key. Do not log, print or commit it. Export through an approved secure key-management channel before moving to a different account or machine. The archive format is portable. Independent off-machine key escrow and disaster recovery after loss of the Windows profile remain unverified.

For an empty isolated cluster, recreate the non-login owner, runtime and deployment roles with `deploy/recovery-roles.sql`. The provider role stand-ins apply only to disposable tests. The migration identity requires SET ROLE, the runtime has a four-connection limit, and grants reside in the dump. Never import Supabase platform role definitions into an existing project. The restore harness omits the existing public schema, its ACL and comment, and six provider default ACL entries. It preserves object grants and uses [pg_restore](https://www.postgresql.org/docs/17/app-pgrestore.html) with exit on error and one transaction. The application owner defaults are recreated separately. Provision independent login credentials through the secret manager only after validation. Keep the owner and migration login disabled outside migration windows.

The harness validates 24 RLS tables, 28 policies, 57 indexes, 57 validated constraints including 25 foreign keys, 37 enabled triggers, 9 private functions with fixed search path, role limits on access and API denials. It checks synthetic signup, read/write, duplicate rejection, cross-owner insert/update/read/delete and cascade behavior in a rolled-back transaction. Its final empty-row assertion is specific to this pristine snapshot. Before backing up a populated service for acceptance, extend the check to compare trusted row counts and digests from a consistent snapshot and use collision-free synthetic IDs. Never erase source rows to satisfy a test.

## Pooling gate

The authenticated dashboard Connect panel specified `aws-1-ap-south-1.pooler.supabase.com`. The username for both modes is the runtime role followed by a dot and the exact project ref. The [Supabase connection guide](https://supabase.com/docs/guides/database/connecting-to-postgres) distinguishes session and transaction pooling. The shared transaction pooler does not support prepared statements. Use the Prisma 5.22 compatibility flag `pgbouncer=true` for this target and keep migration tools on the direct endpoint.

| Path | Observed |
| --- | --- |
| Direct port 5432 | TLS 1.3, restricted runtime login succeeded. 12 concurrent Prisma transactions on two reused connections passed context checks in 1.665 s and 1.329 s on separate runs. |
| Session port 5432 | Project CA and hostname accepted. PostgreSQL 28P01 and strict Prisma authentication rejection. |
| Transaction port 6543 | Project CA and hostname accepted. PostgreSQL 28P01 and strict Prisma authentication rejection with pooler compatibility enabled. |

System trust alone rejected the pooler certificate chain. Explicit project CA validation succeeded through the authentication stage. The same credential worked directly. Four simultaneous direct sessions were accepted and a fifth returned 53300. All 24 Prisma models passed owner and foreign-owner checks on the direct host. Reused connections began with both login and account contexts cleared. No managed-pool reuse or throughput claim can be made until authentication works.

Next action follows [Supabase troubleshooting](https://supabase.com/kb/troubleshooting/supavisor-error-password-authentication-failed-after-password-rotation). The cache interval and repeated client attempts did not clear the error. Ask Supabase support to verify the project mapping and runtime-role authentication on both ports. Include only the project ref, UTC time window, client versions and sanitized status codes. No support request was sent. Preserve the role, TLS and RLS. Never substitute postgres, disable certificate checks or enable RLS bypass.

After remediation call `checkPool(runtimePassword, caPath, mode)` from `tests/staging-pooling.mjs` in a secure runner for direct, session and transaction. Pass credentials in memory. Repeat multi-model checks through the selected pooler, exercise denied and successful requests over reused connections, validate aggregate backend usage and test the actual serverless concurrency budget. A client-side limit is per process, not global.

## Phase 15.3 managed staging plan

1. Clear the pooler gate. Confirm staging-only secret ownership, the verified recovery receipt and production deny-list reference. Obtain explicit application deployment approval. Use a new protected staging environment with manual deployments from the private develop commit. Keep the existing public project disconnected from this workflow. No promotion or merge.
2. Choose Render for the initial zero-cost trial. Use a native [Python service](https://render.com/docs/deploy-fastapi) rooted at `intelligence-service`, [PYTHON_VERSION](https://render.com/docs/python-version) 3.11.14 per CI, build with `python -m pip install -r requirements.txt && python -m pip check`, and start with `python -B main.py`. This entry point binds the provider PORT on all interfaces in hosted mode with one worker, concurrency limit eight, disabled access logs and proxy parsing off. Use the exact provider-assigned lowercase onrender.com hostname. Railway up.railway.app is supported by the same allowlist. Require verified HTTPS termination and the expected Host and X-Forwarded-Proto headers.
3. Set ROUTINEOS_COMPUTE_MODE to hosted on both sides, ROUTINEOS_COMPUTE_HOST to the exact hostname, and ROUTINEOS_COMPUTE_TOKEN to the same independent random 32-byte lowercase hex secret. Give the worker no database URLs, JWT key or frontend secrets. Do not set the local parent pipe. Keep [Render health checks](https://render.com/docs/health-checks) on TCP. All internal HTTP routes require a bearer token, including /internal/v1/health, /internal/v1/readiness and /internal/v1/version. Run authenticated server-side probes separately. Reject requests from browsers and wrong origins. The current limiter is 120 requests/minute per worker.
4. Prepare a separate [protected Vercel preview](https://vercel.com/docs/deployment-protection) with the Next.js preset, [Node 22.x](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions), repository root, npm ci and npm run build. Prisma generation is included. Never run migrations as part of the web build. Keep the existing GitHub workflow manual. Verify [private Git ownership and author restrictions](https://vercel.com/docs/git). Prevent accidental public deployment when linking Git. Do not assume a staging domain is private because the source is private.
5. Set server-only ROUTINEOS_ENV=staging, ROUTINEOS_SCOPED_DB=1, ROUTINEOS_STAGING_PROJECT_REF to the verified ref, ROUTINEOS_PRODUCTION_PROJECT_REF to the distinct verified production ref for the guard, JWT_SECRET to independent staging material, AI_EXTERNAL_ENABLED=0, and ROUTINEOS_COMPUTE_URL to https:// followed by the exact worker host. No trailing slash. Never use NEXT_PUBLIC for credentials. DATABASE_URL must use the restricted runtime role and an approved transaction endpoint with connection_limit=1, sslmode=require, sslaccept=strict and sslcert referencing the bundled verified CA. Confirm CA path and hostname validation in the deployed server runtime, including a negative test. The current preview guard also validates DIRECT_URL. Supply a restricted runtime-only URL for that guard. Keep privileged migration settings in a separate offline job. Do not introduce administrator credentials to satisfy a build check.
6. Verify signed-in and unauthorized journeys, authenticated readiness, database isolation and graceful worker failure. The web client rejects redirects and aborts after four seconds. Render Free can sleep after 15 idle minutes and take about a minute to wake. Expect degraded intelligence on the first cold request. Verify recovery on a subsequent request. For rollback disable compute access, revert to the previous private build, keep the database isolated and rehearse any data repair on a copy before requesting approval. Never point staging at production. Reserve broad hosted end-to-end regression for Phase 15.4.
7. Log bounded status codes, request IDs, latency, process RSS and aggregate pool errors only. Exclude credentials, URLs with passwords, JWTs, request bodies, personal content and SQL parameters. Review 401/403, 429, 5xx, timeouts, memory and connection saturation after every staging change. Verify provider log redaction and retention before introducing any durable user data.

## Cost and resource envelope

- [Vercel Hobby](https://vercel.com/pricing) can be $0 for eligible personal non-commercial projects within quotas. A private GitHub organization repository cannot use Hobby. Confirm the Vercel account owns the commits.
- [Render Free](https://render.com/docs/free) includes 750 instance hours per workspace each month, with bandwidth and pipeline limits. [Compute limits](https://render.com/docs/compute-plans) are 512 MB RAM and 0.1 CPU. Use it only for a cold-start-tolerant staging test. [Railway](https://railway.com/pricing) is an alternative with trial credits and a $5 minimum on Hobby. No paid service has been selected.
- [Supabase Free](https://supabase.com/pricing) includes a 500 MB database, 5 GB egress and inactive project pauses after one week. The project dashboard excludes managed backups on this plan. Retain manual encrypted exports. Check the actual account quota before staging. A $0 path is conditional on eligibility and available allowances, including GitHub Actions minutes.
- Local Next.js used about 288 MiB peak working set in the first browser run. FastAPI started in 1.1 to 2.1 seconds locally and the Python worker peaked around 49 MiB for health checks. These measurements do not predict cold start or peak compute under cloud load. All 15 dependency pins matched locally on Python 3.11.0. CI targets a different patch version.

## Module evidence

Use the [module matrix](FINAL_MODULE_ACCEPTANCE_MATRIX.md) for the 25-module mapping. Local synthetic journeys exercised the following shared paths. Individual module-level hosted acceptance remains pending.

| Modules | Local verification path |
| --- | --- |
| M01–M03 | Daily routines, planner, habits, focus, timers and authentication |
| M04–M08 | Twin, forecast, readiness, simulation, optimization and guarded recovery |
| M09–M11 | Experiments, memory lifecycle, goal linkage and evidence |
| M12–M15 | Scheduling constraints, duration tests, learning and pattern calculations |
| M16–M19 | Journal, knowledge graph, strategy review and intervention fixtures |
| M20–M22 | Synthetic speech, timeline, replay and imports |
| M23–M25 | Optimization constraints, Copilot traces, calendar, sync and data controls |

## Execution ledger

- The final full integration process exited successfully with synthetic PostgreSQL and browser journeys, all 68 page/theme matrix entries at zero overflow, anonymous and invalid-session denial across 59 methods, database outage handling and clean listener shutdown. The final local Next.js peak working set was approximately 276 MiB. The cloud pooler gate remains separate.

- Local Next.js 16.4.6 production build, TypeScript, ESLint and 145 application checks (92 + 23 + 30) passed. Python unittest passed 85 tests. Dependency and release-configuration checks passed. Routing fixtures produced 17 exact valid selections and seven abstentions. These are synthetic cases.
- Hosted direct verification exercised all 24 models and denied 72 read probes across anon, authenticated and service_role. Final owner-level verification found zero user rows, no invalid indexes and no change in login or bypass rights.
- Initial full integration reached a Windows pg_ctl shutdown timeout. The local test helper now allows 30 seconds for fast shutdown. A later run timed out on the Twin fixture label, which passed on subsequent runs. Another failed because Next.js's empty route announcer and the real login error both have role alert. The test now selects the exact expected message within an alert. Browser assertions and feature flags remain enabled.
- No production database, paused project or historical file was used. All database and app tests were direct staging checks or synthetic local runs. The local Git index scan covers tracked content. It does not remove the existing public exposure.

## Sanitized support request draft

Subject — Mumbai shared pooler rejects a working custom login

Project fdqazjrwknzwpfjhffwm in ap-south-1 uses PostgreSQL 17.12. A dedicated non-owner runtime login succeeds directly on db.fdqazjrwknzwpfjhffwm.supabase.co port 5432 with certificate validation. Using the same secret, the documented role.project-ref username and database postgres, both session port 5432 and transaction port 6543 on aws-1-ap-south-1.pooler.supabase.com reject authentication with SQLSTATE 28P01. The CA and hostname verify. This persisted after the cache interval with node-postgres and Prisma 5.22 during the 2026-12-28 staging checks around 11:20–11:30 UTC. Please verify the shared pooler tenant mapping and custom-role authentication path. Can you identify the cause without changing database grants or resetting the credentials?

No connection strings, password verifiers, authentication headers, dumps, or screenshots containing secrets should accompany this request.
