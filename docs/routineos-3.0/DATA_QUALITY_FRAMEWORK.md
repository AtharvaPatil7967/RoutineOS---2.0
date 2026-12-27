# Readiness rules v1.0

The [quality function](../../intelligence-service/app/features.py) evaluates a bounded window, ending on the declared cutoff day. It reports accepted rows, days containing a routine, first and last date, categories, absent days, coverage, feature availability, days since the latest routine, observed variation and task-specific support. Coverage includes pre-account dates. Study coverage separately uses the interval from the first routine to the cutoff.

Invalid records block evaluation. Warnings allow descriptive reporting and prevent candidate status. Exclusions never become zero measurements. A supported task with no usable rows returns NO DATA. With some rows but too little support it returns INSUFFICIENT DATA. Descriptive thresholds below are review heuristics, not statistical guarantees.

| Future task | Descriptive support or blocking reason |
| --- | --- |
| Study forecasting | Seven adjacent pairs of observed calendar days. Only a clean user-entered batch with at least 42 such pairs, eight represented ISO weeks, 80% study coverage, positive variance and study within seven days can be a CANDIDATE FOR BASELINE EVALUATION. |
| Weekly goal attainment | BLOCKED without frozen target history and final weekly labels |
| Plan adherence | Three matched plans with study actuals. Baseline blocked by plan edit history. |
| Task duration | BLOCKED without linked task durations |
| Habit completion | Seven recorded checks. Current schedules cannot establish historical eligible opportunities. |
| Routine disruption | Fourteen measured study days, no adjudicated disruption labels |
| Pattern discovery | Seven paired sleep and study observations, no causal claim |
| Experiment evaluation | BLOCKED without assignment and outcomes |
| Recovery evaluation | BLOCKED without decision and outcome history |
| Learning retention | BLOCKED without delayed recall measures |

Synthetic and imported populations cannot be study candidates. The connector cannot verify legacy provenance. Even a candidate requires independent provenance, permission, chronological folds and leakage checks before evaluation. No model is active. A blocked task stays blocked even for an empty account. Feature availability counts non-null top-level items including dates, counters and maps as single items. It is not a readiness score.
