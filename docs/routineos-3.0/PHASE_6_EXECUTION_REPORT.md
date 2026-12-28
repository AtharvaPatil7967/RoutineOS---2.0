# Phase 6 execution report

**Complete within local engineering scope.** M07 and M12 are operational in the isolated RoutineOS app. Personal behavioral effectiveness and real-world predictive validity remain unverified.

## 1. Executive summary

[Open the local demo](http://127.0.0.1:41847/login), choose One-Click Demo Login and open [Simulation Studio](http://127.0.0.1:41847/simulation). For a first run, keep the example or edit the inputs and choose Run simulation. Each demo login creates a new workspace. Use Settings and Privacy → Generate 30-Day Realistic Sample Data for optional synthetic history. The preview is local to this machine and session.

## 2. Architecture

The [architecture](SIMULATION_ARCHITECTURE.md) reuses the Phase 3 canonical projection, Phase 5 study calculations and existing private worker. The browser edits proposals. The application scopes, validates and persists. Python performs pure in-memory calculations.

## 3. Time budget

The [ledger](TIME_BUDGET_ENGINE.md) accounts for unelapsed UTC time, gross availability, fixed intervals, sleep and personal reserves, existing allocations, new proposals and remaining time. A positive balance on one date cannot clear another date’s overload.

## 4. Scenario contract

[Version 6.0](SCENARIO_DATA_CONTRACT.md) supports one to seven dates starting within 28 days, custom or linked weekly study goals, recurring amounts, exact additions, explicit assumptions, historical adherence, seed, source and cutoff. Saved snapshots keep versioned numeric evidence.

## 5. Constraints

The engine reports simultaneous blocks, conflicting fixed intervals, elapsed or outside-window work, overloads and deadlines. The spare-time preference is separate. The overlap test reserved the union once while still reporting a conflict and 75 excess minutes. There is no dependency data to validate.

## 6. Deterministic results

In the authenticated empty-history demo, two 120-minute study allocations at 75% produced 180 estimated minutes, a 20-minute shortfall and 300 spare minutes. After generating sample plans, the same add-mode proposal yielded 840 due and 630 nominal minutes with no spare capacity. It was infeasible and sampling was withheld. Results remain conditional.

## 7. Uncertainty

[Monte Carlo methodology](MONTE_CARLO_METHODOLOGY.md) uses explicit uniform bounds and one rate per trial shared across all dates. Up to 5,000 draws per proposal. Repeated runs with identical seed and ledger agreed. In the 500-trial test with bounds 60–80%, zero draws reached 200 minutes on 240 due. Frequencies describe only the assumed experiment.

## 8. Sensitivity

[One-at-a-time changes](SENSITIVITY_ANALYSIS_FRAMEWORK.md) cover study minutes, study days, execution, availability, tasks, fixed time and target. Adding 30 study minutes on each of two dates increased estimated study by 45 minutes at 75%.

## 9. Comparison

[Compare up to three drafts](SCENARIO_COMPARISON_FRAMEWORK.md). The synthetic desktop comparison gave 8 versus 12 estimated study hours against the same 20-hour target. The latter used five additional planned hours. Differing dates, deadlines and goals receive separate labels and no shared comparison bar.

## 10. Disruption

Six disruptions expose revised capacity, completion, spare time, feasibility and gap. In the two-day example, skipping one session increased the shortfall to 110 minutes. Losing two hours instead left 180 spare minutes. No work was moved.

## 11. Persistence

The additive [local SQL upgrade](../../prisma/upgrades/3.1-simulation-local.sql) supports up to 20 saved scenarios per owner and source class. Save explicitly recalculates. Edits invalidate snapshots and source deletion erases derived summaries. The library preserves proposed inputs until deleted. The earlier forecast registry remains session-only.

## 12. Integration

The [authenticated app API and private worker](SIMULATION_API_CONTRACT.md) use one comparison request for consistent evaluation. The Studio and dashboard returned HTTP 200 in a demo session. Stopping the test worker left the library readable and produced a visible offline error for simulation requests.

## 13. Screenshots

Open the [12 browser captures](PHASE_6_VISUAL_ACCEPTANCE.md), including [desktop comparison](simulation/midnight-1440.png) and [narrow mobile](simulation/daylight-320.png). Images show the real synthetic Chromium session.

## 14. Aurora themes

Midnight Aurora, Emerald Forest, Cosmic Violet and Daylight Studio passed at widths of 1,440, 390 and 320 pixels. Reduced motion and the standard output animation were checked. Existing artwork was retained.

## 15. Security and integrity

[Isolation checks](PHASE_6_EVALUATION_REPORT.md) verified ownership at API and local database role boundaries, withdrawal of derived reports, immutable routines, plans and goals, source cutoff, denied worker requests and synthetic classification. No deployment, production Supabase operation, personal file import or live provider call occurred.

## 16. Tests

81 application checks and 60 Python tests passed. Lint, type checking, production build and isolated database and Chromium integration passed. The broader UI matrix recorded 187 checks. Application, test, asset, service, script and schema trees matched the verified copy across 216 files. See [evaluation](PHASE_6_EVALUATION_REPORT.md).

## 17. Performance

With 1,000 synthetic rows, seven-day ledger and deterministic calculation medians were 0.0324 and 0.0503 ms with prepared context. A 5,000-trial sampler took 3.4169 ms and a full three-way comparison took 74.5416 ms. The private HTTP median was 94.6587 ms. The authenticated application request took 114 ms in the final run. Incremental traced Python peak was 2,129.8 KiB. See [measurement boundaries](PHASE_6_PERFORMANCE_REPORT.md).

## 18. Limitations

UTC only. Untimed records establish durations only. Remaining protected sleep and workouts can be conservative. Unknown availability, unrecorded obligations, incomplete observed progress and missing independent task duration labels limit interpretation. There is no promoted personalized model, causal effectiveness evidence or durable model history. Production permissions and live AI verification remain open.

## 19. Acceptance

Complete for isolated local engineering. Current synthetic checks do not establish individual effectiveness, real-world prediction accuracy or hosted readiness.

## 20. Phase 7 readiness

[Handoff](PHASE_7_HANDOFF.md) describes reusable data, open decisions and safety requirements. No optimizer, schedule application or adaptive recovery was started.

# Checkpoint record

## 6A · Budget and validation foundation

Audited the Phase 5 handoff, model decisions, prediction limits, evidence, feature pipeline, database, security, evaluation and Aurora documents, AGENTS.md, local Next.js route and component guides. Git started with 63 modified and 262 untracked paths. The existing isolated setup was verified from a separate clean local copy with the installed dependencies, local PostgreSQL and private Python worker. Existing work and the previous preview were left in place.

Added intelligence-service/app/simulation.py, scenario_fixture.py and the first six budget checks in tests/test_simulation.py. Verified UTC and midnight boundaries, partial days, interval union and conflicts, protected time, missing evidence, goals and forecast horizons. The overlapping test also incurred a 75-minute deficit, confirmed by hand. No clock positions were inferred from totals. Historical task labels and real-world effect validation remain unavailable. Next checkpoint was 6B.

## 6B · Alternative scenarios and uncertainty

Added app/experiments.py, the simulation endpoint in main.py, benchmark_simulation.py and six experiment tests. All 60 Python tests passed, including the original 48. Verified same-seed reproduction, abstention, disruptions, sensitivity, comparisons, private authentication and owner mismatch. Added SimulationScenario to prisma/schema.prisma, an isolated 3.1-simulation-local.sql upgrade, scripts/dev-isolated.mjs support and application contract, connector and route. The local schema and worker check passed and the connector type checked. The next checkpoint was 6C, Studio integration, persistence and isolation tests, visual and regression checks, reports and handoff. The time budget remains conditional on user inputs and coverage.

## 6C · Studio and acceptance

Activated src/app/simulation/page.tsx and studio.css, dashboard entry, route map, navigation, Aurora planned destinations and proxy. Added tests/simulation.test.ts and tests/simulation-ui.mjs and updated navigation, readiness and isolated migration coverage. A linked goal test exposed a cutoff race. Synthetic fixture times in the readiness, Twin, forecast and simulation checks now precede the request. Future versions are rejected with 409. Added missing-goal handling and separate incomparable displays. Verified the final build, tests, all four themes, library, local preview, evidence, performance, reports and screenshots as described above.

No remaining Phase 6 local engineering blocker. Review personal validation, dependency data and hosted release gates separately. The next checkpoint is a future decision on the Phase 7 handoff.
