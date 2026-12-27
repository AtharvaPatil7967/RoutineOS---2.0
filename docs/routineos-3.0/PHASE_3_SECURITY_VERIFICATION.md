# Phase 3 security verification

## Scope

The application still authenticates with its own session and performs source authorization. The private process has no DB credentials. The new public summary handler never accepts an owner, evidence key, arbitrary record batch or destination URL. Both paths use the existing origin and no-store policy. The compute URL is server-side and restricted to HTTP on numeric loopback. The internal token is random per service lifetime and stays out of the UI. The browser receives a summary without source IDs or user text.

## Verification matrix

| Control | Exercise | Local result |
| --- | --- | --- |
| API authorization | Missing session for GET and POST, foreign query and body, attempted public internal route | 401, 400 and 404 respectively |
| Service auth | Absent/invalid bearer and request with Origin even with a valid key | 403 |
| Limits | Oversized JSON, invalid envelope, extra record fields | 413, 422 and sanitized per-row rejection |
| Logging | Marker in invalid JSON and forbidden row field, checked response and captured worker output | No marker or key echoed |
| Provenance | Cross-owner, imported and synthetic row mismatches, synthetic baseline eligibility | Rejected or held below candidate status |
| Read isolation | Two separate sessions, GET before build, read again after the other owner builds | Only own summary visible |
| Database isolation | Transaction-local owner under non-owner routineos_app, foreign SELECT, DELETE and attempted owner reassignment | No rows visible or deleted, write rejected with 42501 |
| Migration and grants | Compare all synthetic pre-upgrade rows before and after rollback and commit. Check effective table and column privileges and attempt direct reads for anon, authenticated and service_role | Snapshot absent after rollback, existing rows preserved, access denied for all thirteen tables |
| Invalidation | Insert records, edit to invalid duration, correct it, recalculate, delete supporting routines | Snapshot cleared, invalid result unsaved, corrected total verified and snapshot cleared again |
| Worker outage | Stop only the launched child, verify socket closed, retry readiness and exercise existing owner APIs and browser journeys | Advisory UI, unavailable calculation and operational tracking |

[Integration harness](../../tests/integration.mjs) · [Readiness scenarios](../../tests/readiness.mjs) · [HTTP tests](../../intelligence-service/tests/test_http.py) · [Pipeline tests](../../intelligence-service/tests/test_pipeline.py).

## Database and deployment boundary

The integration harness constructs a new loopback cluster and verifies address, port and routineos_test before applying [3.0-local.sql](../../prisma/upgrades/3.0-local.sql). It rehearses transactional rollback, then commits on the fixture. After a committed migration, restore a reviewed backup to a separate local copy if reversal is required. No destructive down migration is shipped. Existing imperative SQL files were preserved.

The new table is owned by the migration role in integration. Runtime access is limited to DML with an owner policy keyed by a transaction-local setting. This is defense against omitted predicates, not protection against arbitrary SQL issued as a trusted backend. The fixed-search-path trigger clears affected rows using an owner lock. Ordinary application tables retain their legacy trust model. The bundled isolated development DB uses a privileged local bootstrap account. It relies on application owner checks and cannot demonstrate a hosted role configuration.

Before any separate hosted release, review roles, schema ownership, trigger ownership, migration ordering, grants including column/default grants, backups, retention and consent. Verify effective privileges and RLS under actual deployed roles independently. The [existing critical Supabase finding](SECURITY_AUDIT.md) remains open. No hosted connection, credential audit, deployment or external provider test occurred.
