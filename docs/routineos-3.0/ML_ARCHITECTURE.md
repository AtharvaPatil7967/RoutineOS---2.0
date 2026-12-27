# ML architecture and laptop feasibility

## Phase 5 · Local forecasts

[Point-in-time forecasts](MODEL_TRAINING_PIPELINE.md) use a fixed weekday baseline, weekly suffix estimates and an explicitly initiated ridge experiment. The [private registry](MODEL_REGISTRY_SPECIFICATION.md) supports synthetic comparisons only. No personal candidate is active.

## Phase 4 · Descriptive methods

[M04 and M15](DIGITAL_TWIN_ARCHITECTURE.md) run on demand with feature version 1.0. [Fixed comparisons and matched-day ranks](STATISTICAL_METHODOLOGY.md) support inspection of recorded history. Their display thresholds are conventions. They cannot be used as trained labels, forecasts or evidence of personal effectiveness. See [evaluation](PHASE_4_EVALUATION_REPORT.md).

## Phase 3 update

[Versioned descriptive features](FEATURE_REGISTRY.md) now run on one CPU worker using the Python standard library for calculations. [Measured performance](PHASE_3_PERFORMANCE_REPORT.md) is separate from the planning estimates below. [Quality gates](DATA_QUALITY_FRAMEWORK.md) use label availability, coverage, variability, provenance and recency. [Cutoff limits](DATA_PIPELINE.md) prevent any assumption that overwritten history can be reconstructed. No training, predictive scoring, experiment, simulation or optimization engine has been activated.

## Existing evidence and proposed execution

[forecast and goalProjection](../../src/lib/behavior.ts#L30) are deterministic descriptive signals. The current study forecast uses complete weeks and observed variation. There is no trained model registry, fit/inference pipeline, quantitative evaluation history, or calibrated predictive interval. Phase 0 trains no models.

Use versioned data contracts for day, plan, task, habit, expectation, outcome and missingness. Build as-of features outside the browser and derive labels with a separate resolved cutoff. Compare seasonal naïve and rolling median with regularized regression or shallow tree ensembles only after enough coverage. Use a fixed time horizon, explicit incomplete-label policy, held-out folds and empirical error intervals. For goal/habit probabilities compare smoothed historical rates with calibrated logistic models. With thin history return descriptive coverage and collection needs. Avoid pooled training without voluntary consent and a separately validated cross-owner protocol.

Run feature aggregation in SQL or TypeScript first. Compute service operations are pure with bounded payloads. Persist point predictions and interval coverage by model/version, with upper/lower, horizon, calibration period, sample counts and validity. Save an explicit fallback reason and baseline skill. Compile models or load safe allowlisted artifacts by checksum, keep previous version and roll back on drift, poor calibration or regression. Store training cutoff, fold metrics, seed, data/feature version, units, schema and known limits. Train manually after an eligible collection period, then consider scheduled local refresh with drift monitoring. [Time series splits](https://scikit-learn.org/stable/modules/generated/sklearn.model_selection.TimeSeriesSplit.html) · [Calibration guidance](https://scikit-learn.org/stable/modules/calibration.html)

## Planning estimates for i5-12500H, 16 GB RAM, 512 GB SSD, CPU-only

These are working budgets. Current loopback timings are in [baseline verification](BASELINE_VERIFICATION.md). Phase 0 did not benchmark memory or training.

| Resource | Planning estimate and guard |
| --- | --- |
| Next/Node | 0.4–1.2 GB serving/dev steady, up to 2–4 GB during builds as an initial budget. Avoid parallel build, Chromium and training where memory spikes. |
| PostgreSQL | 0.2–0.7 GB local steady budget including DB process/cache. Cap active DB clients, start with modest shared buffers, track WAL and indexed storage. |
| Python compute + one worker | 0.25–0.75 GB warm, up to 1.5 GB for a bounded fit. Limit concurrent fits to one, numeric libraries to 1–2 threads initially and batch features. Leave room for OS and browser. |
| Features | For 365 daily rows and 64 float64 features, raw numeric arrays are approx. 0.18 MiB before masks/metadata. Track actual dataframe and point-in-time snapshot overhead. Rolling features are linear for fixed windows with incremental sums/coverage. Backfills chunk by owner and window and must skip underpowered datasets. |
| Artifact storage | Budget 1–50 MB per approved compact artifact with schema/metrics, cap retained versions and owner quota. Keep dev scratch logs and screenshots separate, monitor SSD footprint. |
| Scenario simulation | For 500 draws and a 14-day horizon, 7,000 simulated day steps per scenario. Limit scenarios, horizon and seed; estimate sensitivity and finish stale workloads in a worker. Explain simulated distributions as assumptions. |
| Scheduling | Start with deterministic greedy intervals and repair. Search grows combinatorially with tasks, slots and constraints. Use bounded 15-minute integer slots, up to 30 tasks / seven days in early fixtures, a 2-second interactive solver budget, bounded async override and explicit feasible/infeasible/unknown states. Never convert an infeasible or unresolved result into a schedule automatically. |
| Background work | One worker for optional jobs, configurable time/memory budgets, idle-time local work, pinned thread counts, cancellation and progress. No GPU or large local language model required. |

Measure median and p95 cache hit/miss, per-feature cost, peak RSS and disk size on the actual laptop with a fixed fixture and recorded versions. Planning budgets are acceptance targets to negotiate, not evidence of present performance.
