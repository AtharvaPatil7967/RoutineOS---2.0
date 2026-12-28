# Behavioral insight registry · 4.0.0

The worker generates deterministic templates. Descriptive observations are the metric cards and chart values. Structured finding IDs are weekpart, study, variation, planning, habits, focus, sleepStudy, exerciseStudy, planLoad, focusLength and habitStudy. Each ID denotes one fixed method across refreshes. Combine it with source, cutoff and profile revision to identify a particular result.

Each finding provides category, statement, group labels and values, n and possible dates, effect, threshold, unit, sensitivity when applicable, method, limitation, source references, source class, start, end, asOf, createdAt and algorithm version. The structured group data remains inspectable even for weak findings. No LLM participates.

- Difference reports the absolute magnitude and correct higher or lower direction only after passing group support and effect gates.
- Association reports signed rank correlation and paired days only after the sensitivity checks.
- Inconclusive retains weak effects or undefined constant-series outcomes.
- Insufficient identifies missing support without a direction.

The lead selects the first supported finding. Sort observed differences before exploratory associations, then inconclusive and insufficient results. Within a class prefer dimensions with a current target, stronger minimum group coverage and larger absolute effect relative to its own display threshold. Stable IDs break ties. One lead avoids redundant headlines, and all results remain in the explorer. The cutoff and stale warning apply to the entire report. Invalid batches are withheld. No causal, personality or health statements are generated.
