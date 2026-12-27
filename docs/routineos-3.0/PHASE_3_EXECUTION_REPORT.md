# RoutineOS 3.0 · Phase 3 execution report

## 1. Executive summary

**Complete for local infrastructure. Personal historical-data verification is blocked.** The application can now validate an authorized set of routine, goal, planning, habit and focus records, calculate a reproducible feature vector, assess ten future tasks and display readiness in the Intelligence Hub. No predictive model, simulation or personal intervention was implemented. The worker is optional for ordinary tracking.

[Open the isolated preview](http://127.0.0.1:41839/login) while the launcher is running. Choose One-Click Demo Login, then Intelligence Hub → Data readiness → Check readiness. A fresh demo starts empty. Settings and Privacy → Generate 30-Day Realistic Sample Data populates a demo. The confirmation explains the effect on overlapping sample rows. The separate earlier previews were left alone.

## 2. Implemented intelligence architecture

The [local architecture](INTELLIGENCE_SERVICE_ARCHITECTURE.md) uses Next.js for session, ownership, projection and persistence. A single authenticated Python process performs bounded CPU calculations without database access. A snapshot stores the latest validated version per owner. There is no queue, hosted deployment, provider dependency or extra database system.

## 3. Canonical data contract

[Schema 1](BEHAVIORAL_DATA_CONTRACT.md) defines exact fields, source mapping, duration units, time boundaries, provenance and missing semantics. Raw records are unchanged. Subject grouping uses keyed references. Availability and preference types exist without a live feature source. The connector explicitly uses UTC boundaries and preserves the source civil dates.

## 4. Data pipeline results

The [pipeline](DATA_PIPELINE.md) checks the cutoff before grouping eligible records, normalizes legacy and synchronized values, retains zero, rejects ownership and source mismatches, and preserves missingness. Tests demonstrate repeated processing, conflicting records, corrections, future observation exclusion and a stable earlier feature digest. Setting knownAt requires trusted capture information. Current mutable rows do not permit complete historical replay.

## 5. Behavioral feature inventory

The [registry](FEATURE_REGISTRY.md) documents feature version 1.0, with 42 top-level fields counted for availability plus the availability count itself. This includes coverage and temporal fields, measurement counts, nested goal and subject maps, rolling study means, matched plan differences, check rates, focus sessions, sleep timing and exercise frequency. These are descriptive values. Missing data cannot establish per-task elapsed time or an exact historical habit streak.

## 6. Data readiness assessment

The [rules](DATA_QUALITY_FRAMEWORK.md) distinguish no data, insufficient data, descriptive availability, evaluation candidates and blocked targets. Only the study baseline has a candidate path. It checks consecutive labels, time spread, recency, missingness, variability, source and validation. Synthetic examples cannot satisfy the personal candidate rule. A test-only fixture exercises the user-entered policy branch without importing genuine records.

## 7. Database changes

One [additive upgrade](../../prisma/upgrades/3.0-local.sql) adds IntelligenceSnapshot, ownership, version and age lookup, unique computation digest, RLS, revokes and invalidation triggers. The [schema](../../prisma/schema.prisma) keeps source entities unchanged apart from the inverse relation. Tested transactional rollback, reapplication, original-row comparison, foreign reads/writes and derived deletion in an isolated cluster. No earlier SQL migration changed. [Evolution notes](DATABASE_EVOLUTION_PLAN.md) explain the choice of one table over separate quality, registry, run and evidence tables.

## 8. Python intelligence service

The [worker](../../intelligence-service/main.py) serves six versioned private operations on numeric loopback with an ephemeral bearer credential. It rejects browser-origin requests, malformed payloads, oversized requests and invalid credentials. Readiness and startup are checked by the launcher. [Windows instructions](../../intelligence-service/README.md) cover the venv, local ports, sample flow, commands and shutdown.

## 9. Next.js integration

The new [readiness endpoint](../../src/app/api/intelligence/readiness/route.ts) accepts no owner argument or record body. GET retrieves the owner's latest summary. POST recomputes on demand. The [client](../../src/lib/intelligence.ts) uses timeouts, validates nested results, checks the source projection again before saving and returns a minimal summary. The 25 previous handlers remain. Testing stopped the worker before the original tracking journeys. Those journeys still passed. See the [API contract](INTELLIGENCE_API_CONTRACT.md).

## 10. Historical import readiness

The [synthetic CSV tool](HISTORICAL_DATA_IMPORT_GUIDE.md) accepted three records and rejected four, including both members of a duplicate pair. One accepted row had a measured zero and another had missing study. Repeated hashes matched. No destination write occurred. XLSX processing, direct database extraction and transactional personal writes are outside this dry run.

## 11. Evidence and provenance framework

[Evidence metadata](EVIDENCE_PROVENANCE.md) binds owner, population, cutoff, version, source references, observation counts, coverage, quality, computation time and input digest. Version and source changes affect reproducibility. Source changes invalidate the cached result. Only direct inputs and deterministic calculations were used.

## 12. Data readiness UI

The existing Intelligence Hub has an expandable check with pending, empty, invalid, calculated, insufficient and service-unavailable states. It shows dates, missing days, categories, feature coverage, synthetic classification and separate future task requirements. [320px](../../scratch/phase3-build/readiness-320.png) · [390px](../../scratch/phase3-build/readiness-390.png) · [1440px](../../scratch/phase3-build/readiness-1440.png). These are local synthetic Chromium captures stored under ignored scratch paths.

## 13. Security verification

[Security results](PHASE_3_SECURITY_VERIFICATION.md) cover owner isolation, role checks, validation, browser restrictions, worker logs and mutation invalidation. The integration database name, numeric host and ephemeral port were checked before applying Phase 3 SQL. The preview has its own local database. No production Supabase access, Vercel operation or live AI call occurred. Local role checks do not clear the critical deployed permissions issue.

## 14. Automated test results

Windows PowerShell, Python 3.11.0, Node 22.19.0, Next.js 16.4.6, Prisma 5.22.0 and local embedded PostgreSQL 18.6. Python suites ran from intelligence-service using the isolated interpreter. Application checks ran in a separate source and installed dependency copy under scratch/phase3-build, without dotenv files. Build URLs were identical inert loopback placeholders. The harness supplies fresh loopback ports and secrets.

| Suite or command | Final result | Wall time |
| --- | --- | ---: |
| `../scratch/phase3-venv/Scripts/python.exe -B -m unittest discover -s tests -p test_pipeline.py -v` | 18 passed, zero failed or skipped | 2.566 s |
| `../scratch/phase3-venv/Scripts/python.exe -B -m unittest discover -s tests -p test_http.py -v` | 6 passed, zero failed or skipped, child exit and socket closure checked | 13.381 s |
| `npm.cmd run build` | Production build passed | 50.550 s |
| `npm.cmd run typecheck` | Passed | 13.413 s |
| `npm.cmd run test` | All 72 existing checks passed, 19 Node, 23 study and 30 duration. Zero failures and skips | 5.382 s |
| `npm.cmd run lint` | Passed, no warnings | 18.015 s |
| `npm.cmd run test:integration` | One integrated run passed, including PostgreSQL, Chromium, Phase 2 and Phase 3 scenarios and fixture AI | 148.672 s |
| `./scripts/phase3-preview.ps1 -Check` | Isolated schema and worker start/stop passed | 75.706 s |

The integration command used these flags from the verification copy with the venv one directory above it.

```powershell
$env:ROUTINEOS_PYTHON=(Resolve-Path '../phase3-venv/Scripts/python.exe').Path
$env:ROUTINEOS_PHASE2_UI='1'
$env:ROUTINEOS_PHASE3='1'
npm.cmd run test:integration
```

[Application timings](../../scratch/phase3-build/verification.log) · [package results](../../scratch/phase3-build/test.log) · [integration log](../../scratch/phase3-build/test-integration.log) · [pipeline log](../../scratch/phase3-pipeline.log) · [HTTP log](../../scratch/phase3-http.log). The browser scenarios, assertion counts and screenshots are not added to the package count. Physical-device, screen-reader, hosted and personal-data checks were not run.

Earlier failures included PostgreSQL address formatting, a streamed empty POST, Windows process-tree shutdown, distance with missing duration, an existing leap-day zero fixture and local-time inserts into UTC fixture columns. Corrections use the numeric host, inspect empty streams, close the parent pipe, preserve missing duration, query the actual baseline and insert UTC timestamps. Turbopack also needed permission to create a local junction. The authorized retry passed. The package index required a separate approved network retry. A Prisma version notice did not trigger an upgrade.

## 15. Performance results

The isolated preview was also started with `./scripts/phase3-preview.ps1 -Port 41839 -ComputePort 41840`. A separate loopback smoke test verified HTTP 200 for login and analytics, a new empty synthetic demo, the existing generator, then 30 observed days and ten assessments. The demo returned **review**. Its generated sleep clock pairs and reported duration do not always agree, so the calculation flags the discrepancy instead of rewriting it. The cold development smoke check took 165.903 s including compilation. This timing is separate from production request samples.

The main workspace's generated Prisma client was refreshed from an isolated copy of the new schema with inert URLs. A second `npm.cmd run typecheck` in the main workspace passed in 49.450 s. Source comparisons matched the verified application copy and earlier migration files. Git whitespace checks and local documentation links passed.

[Detailed measurements](PHASE_3_PERFORMANCE_REPORT.md) include phase medians, HTTP startup and latency, traced allocation and stored row size. On 1,000 synthetic dates the application took 321 ms overall including 76.84 ms to the worker and back. The snapshot measured 72,444 bytes. These samples establish local feasibility for bounded workloads only.

## 16. Dependency changes

No Node package or lockfile change. The [Python dependency lock](../../intelligence-service/requirements.txt) pins FastAPI, Uvicorn, Pydantic, timezone data and transitive wheels. All installs went to scratch/phase3-venv. Pip check passed. Python unittest and standard-library statistics avoided additional test and numerical dependencies.

## 17. Files created or modified

- Added intelligence-service with app/contracts.py, app/pipeline.py, app/features.py, app/__init__.py, main.py, fixtures.py, benchmark.py, dry_run.py, test_support.py, tests/test_pipeline.py, tests/test_http.py, tests/synthetic.csv, README and requirements.
- Added prisma/upgrades/3.0-local.sql and changed prisma/schema.prisma. Added scripts/compute-local.mjs and scripts/phase3-preview.ps1. Updated scripts/dev-isolated.mjs and Python ignore patterns in .gitignore.
- Added src/lib/intelligence.ts, src/app/api/intelligence/readiness/route.ts and src/components/ui/DataReadiness.tsx. Updated src/app/analytics/page.tsx and src/app/workspaces.css.
- Extended tests/integration.mjs and added tests/readiness.mjs. Added the twelve Phase 3 documents linked in this report and updated [progress](DEVELOPMENT_PROGRESS.md), [readiness](DATA_READINESS_REPORT.md), [system](SYSTEM_ARCHITECTURE.md), [database](DATABASE_EVOLUTION_PLAN.md) and [ML](ML_ARCHITECTURE.md). Older modifications and untracked work remain present.

## 18. Remaining limitations

UTC review boundaries do not resolve unknown historical timezones. The database lacks complete edit history and historical schedule revisions. The connector uses workspace-level classification. Legacy data needs independent provenance checks before personal evaluation. The latest-only snapshot is deliberately replaceable. A new worker token requires recomputation. The standard launcher and the opt-in preview use different local workspaces. The latter is a copy and requires a restart to resync later source changes.

## 19. Historical personal-data blocker

**BLOCKED.** The earlier isolated baseline had zero historical personal routines. The approximately 292 active days remain unverified. No private workbook or backup contents were opened. The next data step requires explicit authorization naming the source, owner, purpose, permitted fields and destination. A write requires a separate decision.

## 20. Phase 3 acceptance status

**COMPLETE within the verified local infrastructure scope.** This is not release clearance, personalized ML readiness or evidence of behavioral accuracy.

## 21. Phase 4 readiness

[Phase 4 handoff](PHASE_4_HANDOFF.md) records remaining authorization, data quality, version history and evaluation requirements. Phase 4 has not begun.
