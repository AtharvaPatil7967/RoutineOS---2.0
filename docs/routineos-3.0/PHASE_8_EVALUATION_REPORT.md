# Phase 8 engineering evaluation

All examples are synthetic. The expected answers below test the algorithm and its gates. They supply no estimate of a real person's treatment effect.

## Independent calculations

The [fixture](../../intelligence-service/lab_fixture.py) fixes seed 17 and eight adjacent pairs with B values 60 through 67. Their sum is 508, so the B mean and median are 63.5. The ordered assignments are BA BA BA BA AB BA AB AB. For an equal positive shift of 15 the A mean is 78.5. For a negative shift of 15 it is 48.5. Only the two uniform sign vectors among 256 reach the absolute extreme, giving 0.0078125 in either direction. An independent toy vector (1, 2, 3) has two extremes among eight patterns, giving 0.25.

| Fixture | Observed behavior |
|---|---|
| +15 and −15, complete | Correct effect and higher assigned arm A or B |
| All differences zero | Inconclusive without a test |
| +1 with threshold 10 | Inconclusive despite consistent signs |
| First B absent | Seven B observations, one missing, mean 448/7 = 64, no test |
| Entire window missing, then a single observed zero | No results, then insufficient observations with a measured zero |
| Unknown, switched or other exposure on first B day | Assigned effect unchanged, 7/8 adherent, exploratory B mean 64, no test |
| Late start, pause or deviation | Protocol limitations |
| Linear drift and prior-strategy carryover patterns | Order sensitivity blocks inference |
| Manual and fixed crossover | Descriptive only |
| Duplicate date, changed allocation, cancelled state, invalid scale or early closure | Validation rejects the trial |
| 28 pairs | Deterministic sampled comparison, 8,192 draws |

## Integrated checks

Only the isolated routineos_test database used time-passage fixtures. The suite approves a future synthetic trial, then shifts the whole window into the past while preserving the seed and ordered assignments. It records all 16 daily exposures through the API. Larger trials load synthetic entries directly. No accelerated fixture code runs in the application.

The [integration checks](../../tests/lab-ui.mjs) also cover an impossible time budget, overlapping assignments, draft revision, cancellation, service outage, version replay, foreign owner requests, restricted SQL role, proposal approval boundaries, edits and deletions of live readings. An evidence change blocks approval even when a planner proposal has already been saved. The original plans are compared before and after.

Adapter checks with independent denominators yielded 50% checked tasks, 50% study attainment, 25% daily goal, 50% focus, 0% recorded habits and 100% matched recovery. A manual 3/4 yielded 75%, a counted zero stayed zero and a missed correction suppressed both measures. Removing the missing marker revealed the linked 60-minute secondary value again.

## Interpretation

[Python checks](../../intelligence-service/tests/test_lab.py) exercise replay and endpoints. [Application checks](../../tests/lab.test.ts) cover templates, inputs, lifecycle and entry rules. See [methods](EXPERIMENT_STATISTICAL_METHODOLOGY.md), [visual checks](PHASE_8_VISUAL_ACCEPTANCE.md) and [measured performance](PHASE_8_PERFORMANCE_REPORT.md). Real adherence, sensitivity to routine changes, ongoing effect stability and predictive or recovery benefit are unknown.
