# Phase 15.2B staging readiness

**Blocked before hosted installation.** The dashboard identified Routine OS 2.0 in AtharvaPatil7967’s Org, Mumbai, Free, ref `fdqazjrwknzwpfjhffwm`. Table Editor and Schema Visualizer showed no public tables. Security Advisor showed zero errors and zero warnings before installation. No post-installation advisor run is available. The dashboard explicitly excludes project backups on this plan. The Supabase database connector was unavailable during this run. No hosted DDL, login changes, migrations, synthetic writes, deployments or paid changes occurred.

## Local verification

Source base `ce217b2`. Isolated PostgreSQL ran the existing ordered upgrade fixtures and Prisma comparison. The full existing suite passed before adding the staging hook, including anonymous and invalid session rejection on 59 methods, owner checks, spreadsheet and CSV conflict handling, rollback, replay, and 68 page/theme matrix entries. Application checks passed (92 + 23 + 30), Python 85 passed, production build passed. The staging additions are confined to tests, release packaging, SQL and this report.

`tests/staging-baseline.mjs` reconstructs DDL from the loopback-only migrated catalog. It reads no user rows. The local rehearsal uses a separate database in the temporary cluster, rejects a missing target marker, injects a failure after DDL, rolls back, installs again and rejects reuse. Synthetic signup, daily CRUD, duplicate rejection, import metadata, owner isolation and cascades roll back. The direct Data API roles are denied. This checks SQL and role behavior locally. Full application journeys use the original integration fixture. PostgreSQL 17 hosted compatibility and all 25 module boundaries on the hosted runtime remain open.

Run the existing isolated integration suite with `ROUTINEOS_SCHEMA_AUDIT=1` to compare the committed SQL to the generated baseline. Use `ROUTINEOS_GENERATE_STAGING=1` only for reviewed regeneration on the same local PostgreSQL major version. Review any catalog rendering changes before committing. This is a squashed, empty-database baseline. Never run the local-only upgrade scripts against Supabase.

## Planned access matrix

| Identity | Access in rehearsed baseline |
| --- | --- |
| routineos_owner | NOLOGIN, owns 24 tables and private trigger functions. Can perform schema changes and bypass its own table policies as owner. |
| routineos_deploy | NOLOGIN initially, NOINHERIT, one connection, explicit SET ROLE to owner for migrations. |
| routineos_runtime | NOLOGIN initially, four connections, no role elevation, schema creation or RLS bypass. Select, insert and delete on 24 tables, update on 23 excluding User. |
| anon, authenticated, service_role | No application table grants or private function access. |
| Bootstrap administrator | Can assume owner. Review membership after installation. Never use in web or worker settings. |

The owner revokes default access before table creation. No changes to platform role definitions are required. The server sets transaction-local account or login context after validating requests. A compromised runtime credential can supply arbitrary context, so it must never be distributed to clients.

## Installation gates

1. Reconnect the Supabase database connector. Re-read the exact project identity, status, region and plan. Inspect PostgreSQL version, migration history, application schemas, types, relations, functions, existing roles, inherited permissions, default ACLs, available connections and ability to create roles. Stop on conflicting objects, data, elevated grants or unexpected costs. Do not query other projects.
2. Review `deploy/staging-init.sql` against hosted PostgreSQL. Apply only in a single transaction with the verified reference supplied via transaction-local `routineos.bootstrap_target`. This marker prevents accidental execution and cannot authenticate a database. The runner must verify identity independently. Abort on any failure. Confirm 24 RLS tables, 28 policies, 57 indexes, 57 validated primary/unique/check/foreign-key constraints, 37 triggers and 9 private functions. Preserve the migration ledger.
3. Provision distinct login secrets over a secure management channel only after verification. Keep owner NOLOGIN. Keep deploy disabled outside migration windows. Run `deploy/staging-verify.sql` via the runtime in a dedicated session. It always rolls back on success. On error roll back and close the session. Retest missing and foreign owner scopes, Data API denial, grants, identity reset across pooled requests, all module endpoints, historical import with synthetic records and Security Advisor. Record results before enabling any service.

## Staging environment and recovery

- Use a separate private develop preview with automatic deployment disabled pending authorization. Set server-only `ROUTINEOS_SCOPED_DB=1`, independent `JWT_SECRET` and `DATABASE_URL` for runtime. Use the exact [dashboard pooler endpoint](https://supabase.com/docs/guides/database/connecting-to-postgres) on 6543 with Prisma 5 transaction pooling compatibility (`pgbouncer=true`, `connection_limit=1`). Verify TLS certificate and hostname with the provider trust chain and a negative test. Verify aggregate connections against live pool limits.
- Keep migration `DIRECT_URL` in the migration job only. Use a verified direct or session endpoint on 5432. Validate distinct production and staging refs with the existing target checker in secure tooling. Never place a privileged URL in a web build.
- Next.js and the private worker share a separate `ROUTINEOS_COMPUTE_TOKEN`. Use hosted mode with a matching HTTPS `ROUTINEOS_COMPUTE_URL` and exact approved `ROUTINEOS_COMPUTE_HOST`. Keep database and JWT credentials out of the worker. Local staging signing and worker values were generated independently and encrypted with Windows CurrentUser DPAPI outside the checkout. Provider settings and live TLS remain unverified.
- Before adding durable records, arrange a restricted encrypted export. Use a compatible pg_dump over verified TLS with an authorized read identity that can see all intended rows. Limit scope to public and routineos_private, exclude credentials, stream directly to a verified encryption recipient and check both process results. Keep encrypted backups and the separately managed recovery key outside Git. Verify checksum, decrypt into an isolated empty test database with the required roles, restore with exit-on-error and compare row counts, foreign keys, grants, RLS and synthetic logins. Test rollback there first. Preserve the original database on failure. No hosted backup, restore or PITR was tested. See [Supabase backup guidance](https://supabase.com/docs/guides/platform/backups).

Next checkpoint is hosted preflight and controlled staging installation. Keep the draft PR open, preserve the release tag, and defer application deployment.
