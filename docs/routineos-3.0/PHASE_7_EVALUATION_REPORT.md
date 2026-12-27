# Phase 7 evaluation

## Controlled comparisons

The [benchmark](../../intelligence-service/benchmark_optimization.py) uses three dates for six and ten tasks and seven for 25 and 50 tasks. Each case removes one hour from day one. Gross caps are 600 or 180 minutes before the loss. Daily reserves total 60 minutes. Impossible cases require a 240-minute first-day task. No personal records or behavioral labels were used.

O0 is original placement, O1 priority greedy, O2 bounded search and O3 balanced recovery. Compare identical tasks, constraints and measurement definitions. Violations count distinct audit messages. Weight is the sum of assigned priority levels, on time counts assignments by their due date, deferred measures unassigned minutes, utilization divides assigned minutes by total capacity after reserves, and changes count original tasks moved to another date or omitted. Overloaded manual rows still report requested workload. Their metrics cannot be treated as feasible performance.

| Tasks | Case | Method | Violations | Weight | On time | Deferred min | Utilization | Changes |
| ---: | --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 6 | open | O0 | 0 | 16 | 6 | 0 | 18.3% | 0 |
| 6 | open | O1 | 0 | 16 | 6 | 0 | 18.3% | 4 |
| 6 | open | O2 | 0 | 16 | 6 | 0 | 18.3% | 0 |
| 6 | open | O3 | 0 | 16 | 6 | 0 | 18.3% | 0 |
| 6 | constrained | O0 | 1 | 16 | 6 | 0 | 95% | 0 |
| 6 | constrained | O1 | 0 | 10 | 4 | 105 | 60% | 4 |
| 6 | constrained | O2 | 0 | 11 | 5 | 75 | 70% | 1 |
| 6 | constrained | O3 | 0 | 11 | 5 | 75 | 70% | 1 |
| 6 | impossible | O0 | 3 | 16 | 6 | 0 | 165% | 0 |
| 10 | open | O0 | 0 | 30 | 10 | 0 | 31.7% | 0 |
| 10 | open | O1 | 0 | 30 | 10 | 0 | 31.7% | 6 |
| 10 | open | O3 | 0 | 30 | 10 | 0 | 31.7% | 1 |
| 10 | constrained | O0 | 1 | 30 | 10 | 0 | 165% | 0 |
| 10 | constrained | O1 | 0 | 17 | 6 | 210 | 95% | 6 |
| 10 | constrained | O3 | 0 | 16 | 6 | 255 | 80% | 5 |
| 10 | impossible | O0 | 3 | 30 | 10 | 0 | 235% | 0 |
| 25 | open | O0 | 0 | 75 | 25 | 0 | 34.7% | 0 |
| 25 | open | O1 | 0 | 69 | 22 | 165 | 30.2% | 22 |
| 25 | open | O3 | 0 | 75 | 25 | 0 | 34.7% | 7 |
| 25 | constrained | O0 | 1 | 75 | 25 | 0 | 165.4% | 0 |
| 25 | constrained | O1 | 0 | 49 | 13 | 630 | 84.6% | 19 |
| 25 | constrained | O3 | 0 | 44 | 13 | 720 | 73.1% | 18 |
| 25 | impossible | O0 | 3 | 75 | 25 | 0 | 192.3% | 0 |
| 50 | open | O0 | 0 | 150 | 50 | 0 | 69.8% | 0 |
| 50 | open | O1 | 0 | 127 | 39 | 630 | 52.8% | 41 |
| 50 | open | O3 | 0 | 149 | 49 | 75 | 67.7% | 8 |
| 50 | constrained | O0 | 1 | 150 | 50 | 0 | 332.7% | 0 |
| 50 | constrained | O1 | 0 | 64 | 14 | 1860 | 94.2% | 42 |
| 50 | constrained | O3 | 0 | 67 | 19 | 1890 | 90.4% | 38 |
| 50 | impossible | O0 | 3 | 150 | 50 | 0 | 359.6% | 0 |

O0 was feasible in 4 of 12 cases. O1 and O3 each produced valid alternatives in 8 of 12, covering all open and constrained cases. O2 was eligible on the three six-task problems and produced valid candidates on two. The common gate rejected all four impossible cases. Missing methods in those rows returned no schedule. The other nine problems exceeded the search size limit. No invalid candidate was returned. No estimated optimality gap was calculated.

In the constrained 50-task case balanced recovery assigned 19 tasks with 67 priority points, versus 14 with 64 for priority greedy. It left 30 more minutes unscheduled. In the constrained ten-task case greedy kept more priority points. Performance depends on the stated objectives and example. A separate one-day proof fixture with capacity 60 compares one priority-five hour against two priority-four half hours. Exhaustive search returned eight points, the maximum of the feasible subsets.

## Verification procedure

Run the Python suite from intelligence-service with `python -B -m unittest discover -s tests -v`. Use a clean local app copy without dotenv files and point ROUTINEOS_PYTHON to the isolated interpreter. Enable ROUTINEOS_PHASE3, ROUTINEOS_TWIN, ROUTINEOS_FORECAST, ROUTINEOS_SIMULATION, ROUTINEOS_OPTIMIZATION and ROUTINEOS_PHASE2_UI with value 1. Run `npm test`, `npm run lint`, `npm run typecheck`, `npm run build` and `npm run test:integration` with local-only connection settings.

| Suite | Passed | Failed | Skipped |
| --- | ---: | ---: | ---: |
| Node tests | 32 | 0 | 0 |
| Study input checks | 23 | 0 | 0 |
| Duration checks | 30 | 0 | 0 |
| Python unittest | 72 | 0 | 0 |

The package total is 85 and the Python total is 72. Separate end-to-end and screen checks are excluded from these counts. [Python tests](../../intelligence-service/tests/test_optimization.py) cover overlap, protection, deadlines, cycles, invalid durations, small exact solutions, time and node limits, precedence, corrupt answers, clock placement, no capacity and private authentication. [Application tests](../../tests/optimization.test.ts) independently check returned assignments, metrics, type boundaries and approval inputs.

The [integration journey](../../tests/optimization-ui.mjs) verifies saved-scenario eligibility, synthetic attribution, RLS, cross-account denial, immutable checked work, approval, stale sources, a forced second-write failure with rollback, duplicate and concurrent submissions, guarded restore, timed overrun, subsequent checkbox tracking, deletion, manual fallback and [four-theme UI](PHASE_7_VISUAL_ACCEPTANCE.md). The disposable upgrade runs rollback and commit and denies all three simulated Data API roles across fifteen tables.

Unexecuted checks include real personal validation, production Supabase roles, live AI provider calls, physical device testing, CP-SAT and a full-system load or memory study. No real-world recovery benefit can be inferred.

## Additional preview checks

In a separate authenticated synthetic demo, each of the eight hypothetical disruption types was sent through the API. The check verified the expected effective field and rejected each generated proposal. No plan was created. Another new demo used a 120-minute synthetic block and 45 minutes of partial recorded study. The planner retained 75 minutes on that date and offered no movable block from the partially recorded category. These manual API checks are separate from the package counts.
