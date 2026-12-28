# Phase 15.2A · Credential remediation and staging readiness

**Hold deployment.** This update builds on 9b7fa47 on private develop. The [Phase 15.2 report](PHASE_15_2_SECURITY_AND_MIGRATION.md) records the original findings. The 15 runtime-owned tables described there refer to the previous fixture. The hardened rehearsal supersedes that fixture.

## Credentials and session boundary

- Replaced the compromised application signing setting in the ignored local environment file using 48 cryptographically random bytes. Confirmed a single, explicit current-user file permission and unchanged unrelated settings. No key, key digest, database URL or customer data belongs in this report.
- Vercel originally exposed a single sensitive signing setting to both preview and production. The linked legacy application's two environment scopes now have independently generated sensitive values. Metadata confirmed the changes and unchanged production deployment ID. Vercel keeps [existing deployments on their original environment](https://vercel.com/docs/environment-variables). The previous hosted value was opaque. Hosted reuse and revocation are unverified.
- The application now enforces HS256, issuer, audience, expiry and a 30-day maximum token age. Existing legacy tokens lack the new claims. An in-memory probe with the actual retired key and valid new claims was rejected by the replacement verifier. Fresh synthetic login and subsequent session checks ran against loopback only. Sessions on running old instances may persist. Require explicit approval to isolate old endpoints or replace their deployments and retest login, prior cookies and old deployment URLs.
- The retired key was absent from the active local source, tests, scripts and scanned static assets. The isolated previews checked used unrelated keys. This is a bounded scan. Review archived logs, forks, external integrations and secret stores separately. No evidence establishes whether another party accessed accounts.
- Tests generate ephemeral account passwords and fixture provider keys. The private checkout runs scripts/scan-secrets.py as a local pre-commit hook. The manual CI workflow invokes it before dependency installation. It scans indexed Git blobs and denied paths without printing matched contents. Hooks are local to a clone. Run the scanner before publishing from another clone. This check cannot detect all obfuscations or untracked files.

## Repository containment

The public legacy repository is still connected to an existing Vercel application. Preserve it until its operator approves cutover or retirement. The exposed values were present in historical test scripts. No visibility change, deletion, force push or history rewrite was performed. Existing private main and the release tag are unchanged.

1. Preserve audit logs and review access since exposure. Restrict any surviving old deployments before considering the incident closed.
2. Obtain explicit approval for visibility changes and verify Vercel integration access and collaborator impact. Removing a secret from the current branch cannot revoke historical copies.
3. With separate authorization, coordinate an offline restricted mirror, removal of affected content from all relevant refs, review of rewritten history, collaborator recloning and provider cache cleanup. Never use the compromised key again.

## Supabase status and historical data

The project identifier in the original local settings matched the paused Mumbai project. A similarly named Tokyo project was also paused. Neither was resumed. The prior tenant lookup failure is consistent with suspension. No historical rows were queried, migrated or overwritten. Exact historical counts, backup dates and original runtime connectivity remain unverified.

A separate Routine OS 2.0 staging project was authorized at a quoted zero monthly project cost. The Supabase management connector reported ACTIVE_HEALTHY in Mumbai, PostgreSQL 17.12, TLS on its query session, max_connections 60, zero public tables, zero proposed dedicated roles and no security advisor findings in the empty project. The connection ceiling is not the available pool budget. Application credentials, Prisma connectivity and pool saturation remain untested. Neither the original environment nor Vercel database settings were redirected. Treat the earlier Vercel preview and production database setting scopes as shared until their credentials and project bindings are separately reviewed.

## Proposed hosted change set awaiting approval

The SQL in tests/roles-local.sql is restricted to the disposable database. Do not run it on Supabase. Prepare a target-specific migration under review using the following design.

1. Review existing default grants, exposed schemas, function permissions and creator roles. Create a non-login owner and a separately authenticated, short-lived migration identity permitted to assume it. No migration credential belongs in the running web or worker service.
2. Provision a separate runtime login without superuser, BYPASSRLS, role creation, schema creation, database creation or membership in the owner. Restrict schema usage and grants to required relations. Verify effective grants after all role memberships. Revoke unintended grants for anonymous clients and functions. Keep trigger functions and dependent relations owned by the same trusted owner and pin search paths on privileged functions.
3. Apply reviewed schema 3.9 to the empty staging target only after explicit approval. Rehearse rollbacks and verify the catalog before enabling the runtime. The fixture checks all 24 tables for active RLS, no runtime ownership and transaction reset. It exercises parent-scoped AI messages, habit checks and goal revisions. An initial split-ownership attempt failed during account deletion when a learning trigger lacked privileges. The revised fixture consolidates table and trigger ownership without making the application an owner.
4. Set ROUTINEOS_SCOPED_DB=1 for the reviewed runtime. Individual model queries and interactive transactions set transaction-local owner context from the verified cookie. Registration and login set a separate exact email lookup context. Raw SQL requires independent review. Treat the application as trusted because a holder of its database credentials can set custom PostgreSQL settings. Keep direct client access denied. Local mode retains existing defaults. Do not combine scoped mode with demo account creation or demo-only bulk clearing.
5. Configure separate preview and production project identifiers. Use only the verified staging transaction pool for preview, a separate direct or session endpoint in the migration runner, trusted certificate and hostname checks, bounded pool sizes and limited concurrency. Validate effective RLS and grant behavior with real connection reuse and all module journeys. Stage synthetic records only until an independently verified backup, recovery plan and historical import authorization exist.

## Cloud worker contract

Default operation remains token-authenticated loopback. For an approved staging environment, set ROUTINEOS_COMPUTE_MODE=hosted on both services, ROUTINEOS_COMPUTE_HOST to the exact provider hostname and ROUTINEOS_COMPUTE_URL on Next.js to its HTTPS origin without a trailing slash. The hostname must be a single service label under onrender.com or up.railway.app. Supply a distinct random 32-byte lowercase hex ROUTINEOS_COMPUTE_TOKEN through both secret stores. Never expose it in browser variables. Configure the worker with PORT and start python main.py from intelligence-service under Python 3.11. Do not supply database, JWT or provider credentials to the worker.

The HTTPS client rejects alternate origins, redirects, disabled TLS validation and oversized responses. Requests use a four-second timeout, bounded payloads and no cache. The worker rejects browser origins and missing or incorrect authorization. The hosted ingress must terminate TLS, preserve the expected host, overwrite forwarded protocol headers and block direct untrusted access to the worker port. Forwarded headers alone cannot prove a secure network path. Keep probes authenticated. Model-management routes retain separate grants and synthetic restrictions. Enforce distributed limits at ingress before staging exposure. The in-process worker quota is 120 authenticated requests per minute per process. Platform limits, proxy header behavior, cold starts and provider networking require actual staging verification.

## Verification scope

Application tests cover key rotation and hosted client configuration with a mocked transport. A separate isolated TLS server used a temporary certificate and the real FastAPI middleware on loopback. It exercised token rejection, origin rejection, host and HTTPS enforcement, payload validation, model grants and throttling. No cloud deployment occurred. The 25-module verification uses the shared route mapping in the previous report. It does not certify every action on hosted infrastructure.

The verified build passed TypeScript, lint, 92 Node tests, 23 study checks, 30 duration checks and 85 Python tests. The full PostgreSQL 18.6 and Chrome integration run completed in 248.4 seconds with 68 logged page/theme combinations. All 59 protected methods rejected anonymous and invalid sessions, giving 118 denials plus the cross-origin check. The isolated role test verified RLS on all 24 tables, zero runtime table ownership and no migration role membership. Tests compared 1,474 synthetic rows, 57 indexes, 28 policies, 37 non-internal triggers, 218 catalog constraints and table grants before and after same-cluster restoration. Local clone and restore took 579 ms and 1,428 ms. No hosted backup, historical integrity, PostgreSQL 17 staging behavior or cross-provider end-to-end test is certified.

## Decision

Keep Phase 15.2A open. Approve separate staging schema and identity work only after reviewing the target, cost and recovery plan. Resolve active legacy deployment access, authorize any historical project resume separately and verify hosted pooled authentication before advancing.
