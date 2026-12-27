# Local system verification · Phase 13

The suite uses synthetic identities in a temporary loopback PostgreSQL cluster and headless Chromium against a production Next build. Journeys combine HTTP, browser and SQL assertions. The harness uses separate identities and purpose-built datasets to keep the stages independent.

|Journey|Passed checkpoints|Failure or recovery path|Evidence in tests/|
|---|---|---|---|
|1 · New account|Register, sign in, preferences, log a day, set goals|Invalid and foreign writes, session restoration|integration, phase2-ui, local-acceptance|
|2 · Behavior|Activities, readiness, Twin evidence and baseline predictions|Sparse input, corrections, snapshot invalidation, worker loss|readiness, twin-ui, forecast-ui|
|3 · Planning|Plans, scenario, optimized proposal, approval, saved plan|Changed scenario, stale proposal, concurrent approvals and guarded restore|simulation-ui, optimization-ui|
|4 · Recovery|Reported disruption, alternatives, approval and subsequent state|Stale and unavailable optimizer, manual access|optimization-ui, life-ui|
|5 · Experiment|Draft protocol, schedule, activate, record observations, evaluate and inspect evidence|Missing observations, corrections, cancellation, stale evidence|lab-ui|
|6 · Memory|Enable, inspect candidate, confirm, retrieve, disable|Consent exclusion, stale sources and foreign ownership|memory-ui|
|7 · Learning|Roadmap, participation, assessment, review, progress and approved learning proposal|Invalidated version, corrected attempt and stale proposal|learning-ui|
|8 · Life|Timeline, replay, decision and outcome, strategy review|Unavailable coverage, archive and removal|life-ui|
|9 · Copilot|Single and multi-tool evidence, draft, explicit approval and record|Prompt injection, stale and expired proposals, race, unavailable provider and permission denial|copilot-ui, integration, integrations-ui|
|10 · Integration|File preview, selection, .ics download and import, offline drafting, edit and sync, JSON export, backup and restore|UID collision, overlap, account switch, retry, duplicate day, changed habit, bad password, deletion and database outage|integrations-ui, restore, integration|

## Integrity

Source routine minutes are checked against exported values and paired hour/minute fixtures. Planner approvals preserve checked work and reject outdated revisions. Imported reservations change the optimizer revision. Goal revisions and evidence use effective dates. Readiness invalidation, prediction sources, scenario staleness, recovery references, lab evidence, consent, assessment correction, replay coverage and tool grounding were covered in their domain suites. The calendar never writes a second routine for a duration. Temporary CSV replay used the Phase 3 normalizer, verified 90 / 0 / missing minutes, inserted three synthetic records for the specified owner, accepted zero duplicate inserts and rolled back the transaction after a forced conflict. This test-only SQL path does not authorize a live history writer.

## Reproduction and operation

From a clean local copy without dotenv files, installed locked dependencies, the private venv and local Chromium, clear inherited provider, hosted and database variables. Set ROUTINEOS_PYTHON to the absolute venv executable. Keep NEXT_TELEMETRY_DISABLED=1. Use a disposable local placeholder for DATABASE_URL and DIRECT_URL during build and a new random JWT_SECRET. Never point the suite at a persistent target. The integration runner supplies isolated credentials and starts its own PostgreSQL and Python processes.

```powershell
node scripts/dev-isolated.mjs --intelligence --check
npm.cmd run test
npm.cmd run build
npm.cmd run typecheck
npm.cmd run lint
'PHASE3','PHASE2_UI','AURORA','TWIN','FORECAST','SIMULATION','OPTIMIZATION','LAB','MEMORY','LEARNING','LIFE','COPILOT','INTEGRATIONS' | ForEach-Object {
  Set-Item -Path ("Env:ROUTINEOS_" + $_) -Value '1'
}
npm.cmd run test:integration
Push-Location intelligence-service
& $env:ROUTINEOS_PYTHON -B -m unittest discover -s tests -v
Pop-Location
```

The full run passed in 290.96 s. The focused rerun with PHASE3 and INTEGRATIONS only passed in 46.01 s with new tool, reminder, history and veto checks. Do not sum rerun totals. The suites deliberately stop Python, check 503 and usable manual routes, replace the application process with an offline provider fixture, test provider timeout and cancellation, stop the test database and verify denied reads and closed listeners. Restart via the launcher. Use Ctrl+C in that launcher to stop only its child processes. The isolated development workspace keeps its own keys and data under scratch/local-intelligence inside the copy. Never commit or share this directory.

Use GET /api/auth/me for session status, authenticated readiness for data health and the private worker startup probe for compute. An unauthenticated 401 alone cannot distinguish a database outage. Verify an authenticated ordinary read before declaring recovery. Monitor exit status, loopback bind addresses and timing, avoiding raw request bodies and credentials.
