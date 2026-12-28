# Research and evaluation

## Phase 5 · Local forecasts

[Measured synthetic evaluation](MODEL_EVALUATION_REPORT.md) includes expanding folds, selection against fixed comparators, a separate calibration block and held-out evaluation. [Uncertainty](FORECAST_UNCERTAINTY_FRAMEWORK.md) is measured by horizon. Real-personal evaluation remains blocked.

RoutineOS tests whether evidence-driven actions improve adherence and recovery within an individual. Historical correlations are observational. Simulation is conditional on stated assumptions. Product novelty and the value of adding closed-loop adaptation remain hypotheses.

| Arm | Operational definition | Comparison |
| --- | --- | --- |
| B0 | Log, calendar, static plan and goal views | Reference measurement and baseline task success. |
| B1 | Descriptive statistics, fixed rules and a transparent default planning heuristic | Incremental usability and predictable decisions versus B0. |
| B2 | Validated owner-specific predictions, uncertainty and abstention | Compare forecast error, calibration, usefulness and coverage versus seasonal naïve and B1. |
| B3 | B2 plus scenario comparison and constrained schedule proposals | Hold the same initial state and constraints. Compare feasibility, edit distance and accepted-plan adherence. |
| B4 | B3 plus consented feedback, recovery, experiments and versioned adaptation | Prospectively compare recovery and attainment versus B3, including burden, withdrawals and feedback frequency. |

Offline evaluation uses expanding/rolling walk-forward splits with a gap at least the label overlap horizon when needed, rolling origins and a final untouched recent block. Fit transforms, thresholds and calibrators on earlier periods inside each fold. Report denominators, event prevalence, missingness, coverage of abstentions, uncertainty and scoring horizon. Cold start uses deterministic rules. For tiny samples use descriptive results and a collection protocol. Hold-user-out checks are only for an independently authorized cross-owner model. [Time-series validation](https://scikit-learn.org/stable/modules/generated/sklearn.model_selection.TimeSeriesSplit.html) · [Probability calibration](https://scikit-learn.org/stable/modules/calibration.html)

Prospective opt-in personal experiments predeclare an outcome, smallest worthwhile change, treatment assignment, duration, stop conditions and carryover handling. Consider randomized blocks or counterbalanced crossover only for low-risk reversible changes. Log exposures and adherence, count missing separately, report effect and intervals, flag inconclusive results. Avoid attributing effect to modifications when selection or time trends confound. Log rejected or edited recommendations with consent so the feedback loop does not equate non-response with agreement.

| Dimension | Metrics and gates |
| --- | --- |
| Forecast | MAE in minutes/hours, relative skill versus seasonal naïve, MASE when scale is defined, interval coverage at chosen nominal level, interval width and coverage by horizon. |
| Probabilities | Brier score, Brier skill, reliability bins with counts, log loss and calibration drift. Suppress probability below prespecified support or outcome diversity. |
| Task estimates | MAE, median absolute error, underestimation fraction, quantile coverage and censoring rate. |
| Goals and adherence | Attained/eligible periods, planned matched minutes, completion ratio and revision-aware divergence. Report observed zeros and unknown outcomes separately. |
| Recovery | Days or time to resume intended cadence, adherence after disruption, action burden and user acceptance. |
| Schedule | Hard constraints violated (target 0 on any returned feasible schedule), feasible rate, edit distance, user preference scores and runtime by problem size. |
| Experiment rigor | Allocation fidelity, carryover, missing outcomes, effect interval width, protocol deviations and discrepancy between intention-to-treat and descriptive exposure. |
| AI integrity | Verified numbers and units exactly matching source fixtures, unsupported numeric claims (target 0), evidence links on quantitative claims, unauthorized tool/mutation success (target 0), abstention and redaction tests. |
| Interaction | Task completion, elapsed and correction steps, manual keyboard and assistive technology, 320/390/1280 layout, WCAG 2.2 AA checks including focus and chart alternatives. |
| System | p50/p95 endpoint and first-result latency, peak RSS, local disk, queue delay, timeout rate and compute warm/cold state. Re-run verified 2.0 journeys, isolation, migrations and snapshots before each phase exit. |

Phase 3 records versioned source and outcome data first. Before model work require enough distinct chronological folds with meaningful coverage, a deployment baseline, signed-off acceptance thresholds, and a write-once test split. Optimization and adaptation require their own evidence gates before default enablement.

## Phase 8 · Personal Experiment Lab

[The evaluation matrix](PHASE_8_EVALUATION_REPORT.md) separates arithmetic and application behavior from user outcomes. Preserve assigned comparisons, nulls, secondary endpoint labeling, date-level evidence and a separate descriptive adherent-only view. The [prespecified rules](EXPERIMENT_STATISTICAL_METHODOLOGY.md) abstain on insufficient or unreliable evidence. Genuine benefit requires prospective observations.

## Phase 9 · Memory and Knowledge

[Phase 9 evaluation](PHASE_9_EVALUATION_REPORT.md) separates deterministic lifecycle and graph verification from genuine adaptive benefit. Check source invalidation, explicit use, conflict suppression, proposal revision binding, graph isolation, bounded traversal and refusal to infer mastery. Benchmark controlled graphs separately from the account's overall record count.

## Phase 10 · Learning evidence

Use synthetic keys and independently calculated expected fractions, counts, dates and missing values. Test graph cycles, owner/source boundaries, version changes and stale proposal rejection. See [evaluation](PHASE_10_EVALUATION_REPORT.md) and [measurements](PHASE_10_PERFORMANCE_REPORT.md). Real effectiveness requires separately authorized longitudinal evaluation with comparable tasks, predeclared outcomes and explicit handling of missing follow-ups.

## Phase 11 · History and reflection

[Engineering evaluation](PHASE_11_EVALUATION_REPORT.md) checks chronology, replay, coverage, reviewer-defined criteria, report invalidation and isolated access. [Performance](PHASE_11_PERFORMANCE_REPORT.md) uses synthetic dates. Real decision effectiveness requires separately authorized prospective observation. The descriptive before/after comparison cannot identify a causal effect.

## Phase 12 · Copilot

Compare typed intents, arguments, evidence, measured totals, abstention and explicit draft transitions against [synthetic cases](AGENTIC_AI_EVALUATION_REPORT.md). Include adversarial text, consent off, stale inputs, concurrency and failed streams. Keep [live acceptance](LIVE_PROVIDER_ACCEPTANCE.md), recognition accuracy, real intervention usefulness and provider cost outside the local results.

## Phase 13 · local integration

The [journey verification](END_TO_END_VERIFICATION.md) covers ten workflows, synthetic CSV transaction rollback, browser failures and separate database recovery. Keep [performance](PHASE_13_PERFORMANCE_REPORT.md) separate from real personal validation and [live acceptance](LIVE_INTEGRATION_ACCEPTANCE.md).
