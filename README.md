# RoutineOS 3.0 · Phase 15 development

The frozen release candidate is tagged `v3.0.0-rc.1`. This branch adds the [Historical Data Import Center](docs/routineos-3.0/PHASE_15_IMPORT_CENTER.md) in Settings and requires the additive 3.9 schema upgrade. Keep original records and backup files outside Git. Older reports describe earlier versions.

RoutineOS connects daily logging, planning, personal experiments and learning evidence. **Local engineering accepted. Hosted release blocked by unresolved Supabase permissions.** Forecasts are statistical. The evaluation uses synthetic data. No personal effectiveness claim is implied.

## Architecture

Next.js 16.4.6 App Router, React 19, Prisma 5.22 and PostgreSQL store owner-scoped records. Next calls a token-protected loopback FastAPI worker. The browser never needs worker credentials. See [architecture](docs/routineos-3.0/FINAL_SYSTEM_ARCHITECTURE.md) and [module acceptance](docs/routineos-3.0/FINAL_MODULE_ACCEPTANCE_MATRIX.md).

## Installation and startup

Use a clean extracted release directory with no dotenv files or inherited provider or hosted environment variables. Tested on Windows 11 with Node 22.19.0, npm 10.9.3, Python 3.11.0 and embedded PostgreSQL 18.6. Start from the extracted root. Dependency downloads require registry access or a populated cache.

```powershell
python -m venv scratch/venv
$env:ROUTINEOS_PYTHON=(Resolve-Path scratch/venv/Scripts/python.exe).Path
& $env:ROUTINEOS_PYTHON -m pip install -r intelligence-service/requirements.txt
& $env:ROUTINEOS_PYTHON -m pip check
$env:NEXT_TELEMETRY_DISABLED='1'
npm.cmd ci --ignore-scripts --no-audit --no-fund
node node_modules/prisma/build/index.js generate
node scripts/check-release.mjs
node scripts/dev-isolated.mjs --intelligence --check
node scripts/dev-isolated.mjs --intelligence
```

On Linux use the venv bin/python executable and npm. Open [local login](http://127.0.0.1:3000/login) and select One-Click Demo Login. Development keys and database live under scratch/local-intelligence. Keep scratch private. The launcher generates local secrets and sets its database URLs. PORT and ROUTINEOS_COMPUTE_PORT override 3000 and 41840. Stop with Ctrl+C. The production build deliberately omits demo access.

## Using the workspace


- **Today** shows the day's score, weekly study rhythm, recent records, goals and active streaks.
- **Daily log and Calendar** open historical entries and future plans. Study input accepts `1.30` for ninety minutes. Manual sleep durations, Leave, zero and missing activity remain distinct.
- **Planner** previews text entries, suggests a study budget from recent observations and supports named templates. Review changes and save in the activity or plan editor.
- **Habits and Focus** support weekly schedules, explicit missed and completed states, timed study sessions, notes, weekly totals and confirmed study merges.
- **Analytics and Weekly review** provide period comparisons, source-date links, data coverage, paired observations and a conditional weekly projection.
- **Digital Twin, forecasting and Simulation Studio** use recorded evidence, coverage checks and bounded hypothetical inputs. Recovery and optimization require approval.
- **Experiments, Memory and Learning Studio** support explicit protocols, optional confirmed preferences, dependency graphs, assessment results and revision.
- **Journal, Timeline and Replay** separate plans from recorded outcomes and preserve review evidence.
- **Copilot** has 18 constrained local tools. The user must approve a proposed action. Optional external services require separate configuration and user permission.
- **Settings and Privacy** controls exports, account deletion, intervention permissions, external AI blocking and optional offline drafts. Keep Settings open while offline. Calendar files require confirmation.

## Verification and security

Follow the [complete verification procedure](docs/routineos-3.0/CI_CD_GUIDE.md) for builds, integration flags, Chromium, Python and benchmarks. See [configuration](deploy/local.env.example), [operations](docs/routineos-3.0/OPERATIONS_RUNBOOK.md) and [security gates](docs/routineos-3.0/PRODUCTION_SECURITY_RELEASE_GATE.md). Never commit credentials, personal history, backups or browser exports. Keep the worker on loopback. No production migration or deployment is authorized by these instructions.

The [release report](docs/routineos-3.0/ROUTINEOS_3_0_FINAL_REPORT.md) distinguishes local testing from unverified live providers, personal outcomes, device speech, installation, accessibility and cloud operation. Older phase reports describe their own checkpoints.
