# Phase 0 baseline verification

## Isolation and execution

Read all package script definitions before executing. Copied the current application folders, package lock, local tooling and installed dependencies into `scratch/phase0-d1d31863`. The copy contained no dotenv files, Git metadata, existing database, backups, or personal workbook. The verification shell removed inherited database/provider/deployment settings, supplied a fresh local JWT secret and blank provider keys, disabled Next telemetry, and used identical loopback discard-port URLs for build. No dependency install ran.

Before execution, [integration bootstrap](../../tests/integration.mjs#L16) and [isolation check](../../tests/integration.mjs#L113) were inspected. The runner starts its own PostgreSQL cluster under the OS temp directory, allocates fresh loopback ports and synthetic secrets, and uses its own fresh named database. DDL, inserts, edits, deletes, role grants and rollback in the suite affect only that fixture. It checks the migration chain and can destroy its own disposable database on teardown. The second Next process uses [provider fixture](../../tests/provider-fixture.mjs), with model requests intercepted inside the process. The separate startup check initialized its own scratch cluster in the copy and ran schema push only there. The persistent source history was addressed separately by a read-only aggregate query against an offline copy.

| Exact package command in verification copy | Status | Wall time | Outcome |
| --- | --- | --- | --- |
| `npm.cmd run lint` | PASS, exit 0 | 106.46 s | No lint warnings printed. |
| `npm.cmd test` | PASS, exit 0 | 5.60 s | 11 TAP tests + 23 study-input cases + 30 duration checks, 64 passed, 0 failed, 0 skipped. |
| `npm.cmd run build` | PASS, exit 0 | 153.31 s | Prisma generation and Next optimized build passed. One workspace-root inference warning due to nested copy and original lockfile. No config change was made. |
| `npm.cmd run typecheck` | PASS, exit 0 | 14.54 s | `tsc --noEmit`, run after build to include generated Next types. No diagnostics printed. |
| `npm.cmd run test:integration` with `ROUTINEOS_UI_AUDIT_DIR=phase0-ui` | PASS, exit 0 | 67.47 s | Synthetic PostgreSQL and Chromium, browser provider fixture, 30 synthetic screenshots and port-closure assertions. No separate numbered integration count. |
| `npm.cmd run dev:isolated -- --check` | PASS, exit 0 | 17.71 s | Fresh persistent-style scratch database initialization, loopback schema sync, expected relations query and launcher exit. HTTP startup and shutdown were independently exercised by integration. |

The historical “64 passing checks” is reproduced exactly (11 + 23 + 30). Browser coverage has no standalone package script and ran inside the integration command. Integration restored synthetic legacy rows, compared fields, applied all three SQL files and verified rollback and denial of effective table and column grants on all 12 private tables for all three simulated client roles. Auth, write isolation, local coach, provider timeouts/malformed data/cancellation/retry/fallback, unlogged vs zero, habit reminders, theme and mobile flows passed. Four acceptance journeys ran at 320px and 390px. Desktop 1280px audit visited all 15 routes under both appearance settings. The final teardown detected closed Next and PostgreSQL listeners.

Observed timings from one pass on this workstation were 19.9 ms median and 33.3 ms max for 10 warm authenticated loopback dashboard requests, and 1,494 ms from mobile Chromium navigation to the dashboard heading. These are local observations, without memory or hosted-latency claims. Stage logs live in the ignored [verification directory](../../scratch/phase0-d1d31863/).

## Checks outside this run

- **BLOCKED** · Reproducing the prior historical personal count requires an authorized isolated dataset. The existing isolated DB had no routine data. The source and quirks are in [data readiness](DATA_READINESS_REPORT.md).
- **NOT TESTED** · Physical devices, operating-system push delivery, assistive technology beyond keyboard flows, real provider accounts, and healthy hosted auth/runtime. Live calls and hosted work were excluded by the Phase 0 brief.
- **NOT RUN** · Historical import/restore scripts against existing environments, live API scripts, package installs, new dependency/advisory audits, production migration and deployment. Local synthetic migration restoration and rollback ran via the reviewed integration entry point.
