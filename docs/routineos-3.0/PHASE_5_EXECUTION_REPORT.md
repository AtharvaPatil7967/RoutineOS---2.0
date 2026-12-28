# Predictive Intelligence · Phase 5

## 1. Executive summary

M05 provides bounded daily and weekly statistical forecasts. M06 provides transparent checks for data readiness, plan gaps, pace and adherence. M13 provides an estimation hierarchy and honest abstention when independent task history is missing. All evaluation used synthetic observations and disposable accounts. The live estimator remains deterministic. No synthetic candidate was promoted.

## 2. Supported targets

The [six-target registry](PREDICTION_TARGET_REGISTRY.md) covers recorded study minutes on days +1 through +3, weekly study with observed and remaining time separated, conditional weekly goal pace, historical adherence against a positive study plan, declared task estimates and rule-based routine indicators.

## 3. Unsupported targets

No validated personal prediction, learned goal probability, trained task prediction, availability-based constraint certification or disruption classifier. Missing labels, unrecoverable historical versions, no verified calendar capacity and unobserved recovery events constrain the analysis.

## 4. Training architecture

The [pipeline](MODEL_TRAINING_PIPELINE.md) reuses Phase 3 observations, UTC cutoffs and quality gates. Each historical example enters as of the known update time. A day with no outcome is omitted from scoring. Metadata and readiness are scoped by owner and source. Dates are never randomly split.

## 5. Baselines

Daily expanding mean and median, recent mean, weekday mean with rolling fallback, recent comparable weeks, historical weekly means, actual prefix plus remaining suffix, historical plan fractions and conditional task medians. A guarded empirical binary rate is available for independently verified cohorts only.

## 6. ML candidates

Fixed-penalty standardized ridge is the single lightweight daily candidate. Coefficients are fitted on CPU using the standard library. Serving runs no automatic training. Manual synthetic evaluation in the Hub targets the next day. The independent engineering benchmark evaluates all three daily horizons.

## 7. Chronological evaluation

[Full metrics](MODEL_EVALUATION_REPORT.md) include 18 series and daily horizon combinations plus separate weekly assessments. Two expanding validation folds precede calibration and final testing. The stable family skipped training. Weekday seasonality had a zero-error simple comparator. Trend next-day ridge MAE was 0.783 minutes against 4.833 minutes for the rolling comparator.

## 8. Model decisions

All 15 variable synthetic combinations failed one or more gates. The trend candidate’s coverage was only 66.67%. The accepted result of this engineering exercise is a reproducible rejection. Comparison and rollback of a passing decision are tested with a mock approval only, separately from the measured results. All synthetic models remain inactive.

## 9. Uncertainty evaluation

The [range framework](FORECAST_UNCERTAINTY_FRAMEWORK.md) measures empirical later coverage and width using earlier errors. Withhold weak or under-supported ranges. The seven weekly suffixes are evaluated separately. The observations are temporally dependent. No coverage guarantee is implied.

## 10. Goal feasibility and routine checks

[Rules](ROUTINE_RISK_ENGINE.md) compare a weekly study goal with measured progress, remaining dates and a historical pace assumption. Observed plan changes, stale logging and a baseline below tomorrow's target are explained independently. These are planning signals only.

## 11. Task duration

[Task support](TASK_DURATION_INTELLIGENCE.md) requires independent category or comparable global labels. The current planner provides estimates only. The UI reports the first non-break estimate for tomorrow when available, otherwise an unavailable state.

## 12. Model registry

The [session registry](MODEL_REGISTRY_SPECIFICATION.md) is private and holds numeric artifacts, checksums, model decisions and up to 30 daily issue sets per scope. Reopening reconciles measured outcomes. Source corrections, deletions or integrity failures invalidate affected records. The history is temporary and clears on worker restart.

## 13. Application and API integration

[API details](PREDICTIVE_API_CONTRACT.md) cover the authenticated forecast route, private model grant, validation and offline behavior. Intelligence Hub adds Study outlook, daily and weekly evidence, trajectory, uncertainty, goal pace, rules, task estimates, history and model details. Command Center checks tomorrow's baseline on demand and links to evidence. Digital Twin remains available separately.

## 14. Synthetic classification

Only a server-selected demo or isolated fixture can enter the manual research path. The worker independently rejects other sources for model operations. A demo generated in one session typically has no retrospective training pairs, since the records were only just created. The larger browser fixture supplies genuinely earlier synthetic timestamps.

## 15. Security verification

Private worker tests check the separate route grant, wrong scope, browser-origin denial, source mismatch, artifact integrity and sanitized logging. Disposable integration checks anonymous and malformed requests, cross-user isolation, edit and deletion invalidation, source projection and service outage. Local database privilege and rollback checks passed with the prior schema. No migration or production change.

## 16. Interface captures

[Gallery](PHASE_5_VISUAL_ACCEPTANCE.md) · [desktop](forecast/midnight-1440.png) · [mobile](forecast/daylight-390.png) · [research evaluation](forecast/research.png) · [empty](forecast/empty.png).

## 17. Verification

- 48 Python checks passed, preserving 36 existing checks. The 12 additions cover the time boundary, known statistics, abstention, chronological selection, invalid samples, probability utilities, lifecycle, access and integrity.
- 78 application checks passed, comprising 25 Node tests, 23 study input and 30 duration checks. The original 75 remain.
- Production build, type checking and lint passed. A test helper initially named use triggered the React hooks lint rule and was renamed.
- The full isolated run passed in 237.67 seconds including PostgreSQL migration and roles, cross-user workflows, offline recovery, browser sessions and clean shutdown. The broad UI run captured 176 views. The Twin exercise retained 24 captures. The forecast exercise checked four themes at three widths plus empty and research states. The initial mobile measurement raced a resize. The final check waits up to 3.5 seconds for the existing width criterion, then asserts it. Chart and day control now share selection with a dedicated browser assertion.
- In a fresh preview, the empty demo returned NO_DATA. Generating 30 synthetic dates produced BASELINE_AVAILABLE, zero retrospective training pairs, a 270-minute next-day estimate, a plan-gap indicator and an observed adherence fraction of 0.9296. The figures are synthetic and depend on the issue date.

## 18. Performance

At 1,000 synthetic dates the dataset took 103.03 ms and ridge fitting took 11.73 ms. The numeric artifact was 766 bytes. Median warm private HTTP took 285.78 ms. The authenticated web request took 308 ms in the full passing run and 697 ms during an earlier run. See [timings and limitations](PHASE_5_PERFORMANCE_REPORT.md).

## 19. Files

- intelligence-service added app/forecast_data.py, app/forecast_model.py, app/forecast_rules.py, app/predict.py, benchmark_forecast.py, tests/test_forecast.py and tests/test_predict.py. Changed fixtures.py, main.py and test_support.py.
- src added app/api/intelligence/forecast/route.ts, lib/forecastContract.ts, components/ui/Forecast.tsx and components/ui/forecast.css. Updated lib/intelligence.ts, app/analytics/page.tsx and app/dashboard/page.tsx.
- Added tests/forecast.test.ts and tests/forecast-ui.mjs. Extended tests/readiness.mjs.
- Twelve requested Phase 5 and handoff documents including this report, measurements and screenshots under forecast, plus updates to ML, service and system architecture, evaluation, feature registry, security and development progress. No package or schema change.

## 20. Limitations

Current-version replays cannot recreate overwritten history. UTC calendar boundaries may differ from local dates. Today's measurement is provisional. The baseline can be inaccurate when behavior changes. Model grants share the local trust boundary. History and model artifacts are session-only. Existing production Supabase permissions remain a release blocker. Live AI acceptance is pending.

## 21. Personal historical status

**Blocked.** No authorization for real historical observations. No workbook accessed. Approximately 292 reported active days remain unverified. No personalized forecast accuracy, effectiveness or readiness has been established.

## 22. Acceptance

**Complete within local engineering scope only.** [Local preview](http://127.0.0.1:41845/login) was verified with an isolated database and worker. Select One-Click Demo Login, Settings and Privacy → Generate 30-Day Realistic Sample Data, then Intelligence Hub → Study outlook. The link works while the preview process is running.

## 23. Phase 6 readiness

[Handoff](PHASE_6_HANDOFF.md) records the limits and prerequisites. No Simulation Studio work was started.

## Checkpoint record

## 5A · Training and evaluation foundation

The audit covered the Phase 3 and Phase 4 infrastructure, handoff, feature, readiness, statistical, architecture, security, UI and evaluation records, AGENTS.md, Next.js 16.4.6 guides and existing dependencies. Git initially showed 63 modified paths and 221 untracked files. The clean independent copy had no dotenv files. Its launcher verified a disposable local PostgreSQL schema and authenticated Python worker on loopback. The existing isolated Python 3.11 environment supports a small fixed-penalty ridge estimator using the standard library. No installation was necessary.

Defined [six targets](PREDICTION_TARGET_REGISTRY.md) before modeling. Added forecast_data.py, forecast_model.py, forecast_rules.py, synthetic series in fixtures.py and tests/test_forecast.py. 43 Python tests passed including the prior 36. The new tests exercise temporal and ownership isolation, baseline arithmetic, intervals, calibration, task fallbacks and poor-candidate rejection. Historical edits cannot be reconstructed. Verified personal data and independent task outcomes remain unavailable. Next checkpoint was 5B, private inference, controlled training, registry, risk checks and history.

## 5B · Prediction and risk engine

The private forecast and manual model routes, in-memory registry, correction-aware issue history, uncertainty bands, goal pace and routine checks are implemented in app/predict.py, app/forecast_rules.py, main.py and the authenticated Next.js connector. Added private operation and lifecycle tests, benchmark_forecast.py and an independent training grant check. All 48 Python tests passed. The known trend fixture failed coverage despite good mean error. The gate stood and its rejected status is tested. The comparison branch uses a separate mock decision test. Synthetic benchmarks are recorded in [evaluation](MODEL_EVALUATION_REPORT.md). Independent elapsed labels, frozen goal outcomes and personal evaluation remain blocked. Next checkpoint was 5C, Hub and Command Center integration, full application regression, performance and handoff.

## 5C · Product experience and verification

Delivered the application and test files listed in section 19, built and verified the preview, and recorded synthetic evaluation, timings and UI checks. See sections 15–18 for results. Personal data and production blockers remain in sections 20–21. The next checkpoint would be a separately requested Phase 6. No automatic continuation.

## Reproducing the checks

Use an isolated copy containing the application sources, tests, scripts, public assets, schema, intelligence-service and existing installed dependencies. Exclude dotenv files and user databases. The local Python interpreter is the one verified in [service setup](../../intelligence-service/README.md). Use disposable local connection settings for build tools. From intelligence-service run python -B -m unittest discover -s tests -v and python -B benchmark_forecast.py. From the isolated project root run npm test, npm run lint, npm run build and npm run typecheck. Set ROUTINEOS_PYTHON to that interpreter and ROUTINEOS_PHASE3, ROUTINEOS_TWIN, ROUTINEOS_FORECAST and ROUTINEOS_PHASE2_UI to 1 for npm run test:integration. That harness creates an independent database, Next.js server, synthetic fixture users and a private worker. Keep those four test flags out of the normal preview.

For this verified Windows copy a local relaunch uses the following from the project root in a clean PowerShell session with the preview stopped.

```powershell
$env:ROUTINEOS_PYTHON = (Resolve-Path 'scratch/phase3-venv/Scripts/python.exe').Path
$env:PORT = '41845'
$env:ROUTINEOS_COMPUTE_PORT = '41846'
Set-Location -LiteralPath 'scratch/predict-build'
node scripts/dev-isolated.mjs --intelligence
```

The preview is a separate copy as of this verification. Subsequent source edits require a fresh sync. A fresh demo login starts empty. Generate sample data in Settings and Privacy and return to Intelligence Hub → Study outlook. This demo should offer the statistical baseline without claiming historical model evaluation for backfilled records.
