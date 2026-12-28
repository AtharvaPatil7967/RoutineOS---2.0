# Synthetic engineering evaluation · Phase 6

## Python

All 60 tests passed, including the previous 48 and [12 simulation cases](../../intelligence-service/tests/test_simulation.py). Run `python -B -m unittest discover -s tests -v` in intelligence-service with the local virtual environment. Use `python -B benchmark_simulation.py` there for the separate [timing study](PHASE_6_PERFORMANCE_REPORT.md).

| Check | Expected and observed result |
| --- | --- |
| Ordinary two-day ledger | 960 capacity, 240 study, 240 protected, 300 free, 180 estimated, 20 gap |
| Capacity of 100 per day | 460 total excess, infeasible |
| Overlapping fixed blocks | 150 minutes of union plus 60 untimed. Conflicting blocks, task overlap, outside window and 75 minutes excess flagged |
| Cutoff at 15:30:10 UTC | 931 elapsed minutes and 209 left before 19:00. Wrong zone and overnight block rejected |
| Previously planned study | 135 planned minus 60 observed leaves 75 kept. Adding 120 gives 195. Replacement gives 120 |
| Weekly progress | 540 observed exceeds 300 target. Zero gap. Outside-week linkage rejected |
| Forecast evidence | Three 90-minute references on eligible stable history. No reference on later dates or sparse history |
| Adherence | Seven qualifying pairs permit 75%. Six withhold completion. Explicit zero remains zero |
| Sampling | Identical seed repeats. A changed seed changes summaries. Infeasible or missing distributions abstain |
| Experiments | Seven one-at-a-time axes, six disruptions, goal mismatch flag and input immutability verified |
| Private trust boundary | Invalid token or browser origin rejected, malformed contract rejected, mixed owner refused |

## Application and persistence

The package suite passed 81 checks comprising 28 Node tests, 23 study-input checks and 30 duration checks. [New contract tests](../../tests/simulation.test.ts) cover versions, owner and source overrides, invalid clock ranges, leap dates, sample bounds and unsupported actions. Production build, lint and type checking passed in a clean local copy.

The [isolated harness](../../tests/integration.mjs) uses disposable PostgreSQL and headless Chromium. Set ROUTINEOS_PHASE3, ROUTINEOS_PHASE2_UI, ROUTINEOS_TWIN, ROUTINEOS_FORECAST and ROUTINEOS_SIMULATION to 1 and ROUTINEOS_PYTHON to the local interpreter in the clean copy. Run `npm run build`, `npm run typecheck`, `npm test`, `npm run lint` and `npm run test:integration`. Do not point the harness at an existing hosted installation.

- The upgrade and rollback checks preserved the legacy fixture. Three simulated Data API roles lacked access to all fourteen application tables. The isolated app role under another owner could neither read, update nor delete a saved scenario.
- Anonymous and forged requests failed. Owner B could not update or delete owner A’s snapshot. A weekly target visible to B was unavailable to A. No historical workbook or real account was used.
- An intermittent failure after an immediate database insert prompted a cutoff regression case. Fixture timestamps now precede the read by a minute. An intentionally future-dated version returns 409. Missing eligible weekly goals return 400. Neither relies on a fabricated fallback.
- Full routine, plan and goal projections were unchanged by the tested runs and saves. Source edits marked snapshots stale and source deletion removed reports. The library remained reachable after stopping Python and a run returned 503 with a visible fallback.
- [Twelve screenshots](PHASE_6_VISUAL_ACCEPTANCE.md) document the four-theme comparison. The older Digital Twin and forecast suites also ran. Provider tests use fixtures.

These tests establish local calculation and integration behavior. They do not measure personal effectiveness, validate a learned model, prove production grants or confirm live provider behavior.
