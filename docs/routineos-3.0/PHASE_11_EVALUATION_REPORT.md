# Phase 11 evaluation · synthetic engineering evidence

## Final local run

| Gate | Result | Failed | Skipped |
|---|---|---:|---:|
| npm run test | 123 passed, comprising 70 Node tests, 23 study-input checks and 30 duration checks | 0 | 0 |
| Python unittest discovery | 84 passed in 21.643 s | 0 | 0 |
| npm run lint | Exit 0 | 0 | 0 |
| npm run typecheck | Exit 0 | 0 | 0 |
| npm run build | Exit 0 | 0 | 0 |
| npm run test:integration | Exit 0 in 181.37 s | 0 | 0 reported |
| Broad browser matrix | 220 passed | 0 | 0 reported |
| Memory, Learning Studio and Life panels | 12, 12 and 32 checks passed respectively | 0 | 0 reported |

The browser rows are components of the integration run. They are not additional application unit tests. The 112 earlier application checks remain in the suite. [Life cases](../../tests/life.test.ts) add ten behavior checks and one grouping benchmark. Journal adds eleven broad matrix entries to the previous 209. The final integration process confirmed shutdown of the test servers. A separate demo preview was then started.

## Reproduction

Use a clean workspace copy without dotenv files or hosted credentials. The tested copy under scratch/life-build used its own generated Prisma client and a loopback placeholder for build-time database configuration. Source comparison covered 282 files under the tested trees. Use the local Python environment with the repository dependencies. For the production-build integration runner, enable ROUTINEOS_PHASE3, ROUTINEOS_PHASE2_UI, ROUTINEOS_TWIN, ROUTINEOS_FORECAST, ROUTINEOS_SIMULATION, ROUTINEOS_OPTIMIZATION, ROUTINEOS_LAB, ROUTINEOS_MEMORY, ROUTINEOS_LEARNING and ROUTINEOS_LIFE with value 1. Run the commands in the table. The integration harness creates a separate PostgreSQL instance, authenticated sessions, a private computation service and local provider fixtures.

## Expected values and outcomes

| Fixture | Independent expectation verified |
|---|---|
| New account and partial history | Zero matching events on an empty range, null for missing study, explicit zero preserved, no unsupported evaluation or period change |
| UTC leap date, year boundary, duplicate IDs, same-day ties | Calendar shifts are stable, canonical events appear once, and date-only ties have deterministic display order |
| Timeline | Filters precede paging. Two pages do not overlap under unchanged data. Group totals span pages |
| New plan edited from 1 h to 0.75 h | Original 60 minutes, latest 45. After removal of the snapshot the original is unavailable |
| Routine 35 min and a 15 min timer linked to Learning | Routine remains 35, completed focus is 15, paired difference is 35 − 45 = −10. One of two work blocks was checked. A 30-minute goal was reached |
| Learning confirmation, cancelled experiment and recovery receipt | Achievement is present, cancellation stays visible and the applied candidate exposes its deferred work |
| Decisions | Invalid choices and stale writes rejected. Insufficient data changes to Met after observation. A revision retains original expectation and measured result. Manual review remains distinct |
| Strategy follow-up | Same-day application gives no change. Using prior dates 17 through 11 and later dates 9 through 3 gives 42 − 98 = −56 minutes across two fully observed weeks |
| Archive | A 35 to 40 minute correction invalidates the saved result, rejects an older preview and deletion of an included source hides an affected body |
| Privacy | Owner-only reads and changes, rejected cross-account references, no journal reasoning in timeline or saved findings, candidate permission gates and deletion of derived data |

The [authenticated flow](../../tests/life-ui.mjs) accompanies the unit checks. PostgreSQL checks covered legacy fixture preservation, transactional rollback, owner policies, and denial to all three simulated Data API roles on 21 tables. Earlier modules also ran, including offline fallbacks, optimizer approval, concurrent changes and guarded restoration.

## Issues resolved during verification

An initial full integration attempt timed out in Learning Studio when two objectives shared a creation time. The query now breaks ties by ID and the browser selects the intended objective by name. The complete rerun passed. Screenshot inspection also exposed a calendar dialog overlay on Replay. A dedicated regression assertion now covers that path.

## Scope

No migration against a hosted service, Vercel deployment, live AI call, personal history import, independent security audit or study of real decision outcomes was executed. Provider checks used local test doubles. There is no estimate of personal improvement. See [visual review](PHASE_11_VISUAL_ACCEPTANCE.md) and [measurements](PHASE_11_PERFORMANCE_REPORT.md).
