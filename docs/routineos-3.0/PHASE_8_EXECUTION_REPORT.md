# RoutineOS 3.0 · Phase 8 execution report

## 1. Executive summary

**Complete within isolated local engineering scope.** Personal Experiment Lab lets one person compare two productivity strategies, review assignments, record adherence and inspect a final result. A supported finding can lead to a pending plan only after the user asks for it. No personal benefit has been established.

[Local sign-in](http://127.0.0.1:41851/login) → One-Click Demo Login → [Experiment Lab](http://127.0.0.1:41851/experiments). This development server and its disposable database are local to this machine. The smoke test returned HTTP 200, scheduled 16 synthetic assignments, cancelled the trial and deleted the smoke data.

## 2. Experiment Lab architecture

[Architecture](EXPERIMENT_LAB_ARCHITECTURE.md) covers the authenticated Next.js workspace, transaction-scoped Prisma persistence and private Python evaluator. Existing simulation experiments remain separate from prospective assignment evidence. No live LLM is required.

## 3. Supported experiment templates

[Eight editable templates and a custom option](EXPERIMENT_TEMPLATE_REGISTRY.md) cover study timing, focus length, planning time, subject mix, task breakdown, scheduling flexibility, revision method and recovery order.

## 4. Protocol and assignment framework

The [versioned protocol](EXPERIMENT_DATA_CONTRACT.md) fixes the primary measure, optional secondary, eligibility, hypothesis, minimum, practical difference and time constraints before approval. [Randomized pairs, fixed crossover and manual assignments](EXPERIMENT_ASSIGNMENT_FRAMEWORK.md) cover 4–56 dates with optional washout days. The server preserves the sequence and seed. Approval repeats conflict and protected-time checks.

## 5. Experiment lifecycle

Draft, ready for review, scheduled, active, paused, completed, cancelled, insufficient and evaluated are guarded states. Users can stop without waiting for Python. Corrections never silently revise the approved protocol or move an assignment. No interim test is available.

## 6. Outcome tracking

Seven linked outcomes cover study, tasks, plan attainment, focus, habits, daily study goals and recovery. Manual counts and fractions support more specific productivity definitions. [Source and denominator rules](EXPERIMENT_EVIDENCE_FRAMEWORK.md) distinguish zero, missing, actual strategy and assignment.

## 7. Statistical methodology

The primary contrast is daily mean A minus B by original assignment. Secondary and adherent-only summaries are exploratory. The [paired randomization test](EXPERIMENT_STATISTICAL_METHODOLOGY.md) enumerates up to 16,384 valid sign patterns or samples 8,192. An eligible result must meet p ≤ 0.05 and the prespecified practical threshold. No unsupported confidence interval or confidence score is shown.

## 8. Experimental evaluation results

In a deterministic eight-pair fixture, means of 78.5 and 63.5 minutes yielded +15 minutes and two-sided p = 2/256. Reversing the shift yielded −15. The [evaluation report](PHASE_8_EVALUATION_REPORT.md) includes independent expectations and examples with no effect, unequal samples, missing readings, trend and carryover. Synthetic engineering results cannot establish genuine effectiveness.

## 9. Inconclusive-result handling

Missing coverage, insufficient observations, weak allocation, deviations, interruptions, late starts and order sensitivity limit conclusions. Manual and fixed comparisons remain descriptive. Uncertain or practically small differences produce no adoption recommendation. A user may review source errors, repeat prospectively or leave the routine unchanged.

## 10. Evidence and strategy proposals

Each result exposes the metric, revision, date window, sample sizes, adherence, effect, limitations, source class and daily evidence references. Only current supported results can prepare a labeled block for tomorrow. A pending Phase 7 proposal carries the originating evidence version and digest. Subsequent evidence changes block approval. Applying a plan requires a second, explicit planner decision. No preferences or behavioral memory are changed.

## 11. Database changes

[Local 3.3 upgrade](../../prisma/upgrades/3.3-lab-local.sql) adds one owner-indexed PersonalExperiment aggregate, scoped policy, grants and invalidation triggers. The isolated upgrade and rollback checks ran in disposable PostgreSQL. Production infrastructure was untouched.

## 12. API integration

The [API contract](EXPERIMENT_API_CONTRACT.md) describes GET and POST /api/intelligence/experiments and two private 8.0 POST operations for assignment and evaluation. Next.js validates requests, authorizes access and verifies worker receipts. With the worker stopped, review returned 503 while draft creation, cancellation and deletion succeeded.

## 13. UI screenshots

[Templates](lab/library.png) · [Creation](lab/creation.png) · [Assignment approval](lab/calendar.png) · [Desktop result](lab/midnight-1440.png) · [Phone result](lab/daylight-390.png). All 15 captures are indexed in [visual acceptance](PHASE_8_VISUAL_ACCEPTANCE.md).

## 14. Aurora theme verification

Midnight Aurora, Emerald Forest, Cosmic Violet and Daylight Studio passed the dedicated 1440, 390 and 320 px result checks. The general matrix also covered empty, light and dark Experiment Lab pages including 1024 and 768 px. The revised library and calendar avoid orphan cards at common widths. Reduced-motion captures, text labels and focusable bars were used. No formal screen-reader or physical-device audit was run.

## 15. Security verification

Unauthenticated access, injected owner or source, stale versions, unauthorized cross-account reads and writes, restricted-role SQL reads/deletes, duplicate observations, protocol mutation, conflicting dates and unsupported activation were exercised. Private routes rejected bad tokens, browser origins and malformed payloads. The tests compared existing plans before and after the Lab flow and confirmed stale planner approval is rejected. Local role tests do not certify hosted Supabase access.

## 16. Automated test results

| Final check | Outcome |
|---|---|
| Application tests | 91 passed, 0 failed, 0 skipped. 38 Node test cases + 23 and 30 legacy checks. Includes 6 new Lab tests. |
| Python unittest discovery | 84 passed, 0 failed, 0 skipped, including 12 new Lab tests. 22.066 seconds. |
| Full isolated PostgreSQL and Chromium integration | Passed, final run 132.24 seconds. Includes source corrections, measurement adapters, consent, cancellation and offline operation. |
| General responsive regression | 198 captures, 0 recorded errors or layout defects. |
| Dedicated Lab result matrix | 12 combinations passed. Three additional workflow captures are illustrative. |
| ESLint, TypeScript and production build | Passed. Final lint had no warnings. Build 16.34 seconds on a warm isolated copy. |

These groups are reported separately. Browser and integration assertions are not added to the application unit count. An earlier combined run hit HTTP 429 in the older planner outage check. The Lab now uses the second disposable owner to avoid sharing that request budget. Application throttling stayed intact. Two subsequent full runs passed, the latter including the additional measurement fixtures. An earlier hook dependency warning was fixed.

Verification used the environment-free scratch/lab-build copy. All 243 source, test, script, Prisma, public and service files compared against it matched. The integration flags were ROUTINEOS_PHASE3, ROUTINEOS_PHASE2_UI, ROUTINEOS_TWIN, ROUTINEOS_FORECAST, ROUTINEOS_SIMULATION, ROUTINEOS_OPTIMIZATION and ROUTINEOS_LAB. Run npm test, npm run lint, npm run typecheck, npm run build and npm run test:integration in the isolated copy with the local Python interpreter. Use unittest discovery from intelligence-service for worker tests.

## 17. Performance measurements

[Measurements](PHASE_8_PERFORMANCE_REPORT.md) cover 16, 28 and 56 assigned dates. Authenticated review took 13.62–14.92 ms, detail reads 9.98–11.33 ms and evaluation 18.24–40.67 ms in the recorded samples. Stored composites measured 1,915–2,230 bytes. Incremental traced Python evaluation peaks were 4.0–4.4 KiB. These are local samples and exclude process baseline and total storage overhead.

## 18. Remaining limitations

UTC daily windows cannot verify exact timing or eligibility expressed in free text. Pauses exclude the resumption day. Outcome quality depends on accurate source records and self-report. A user can selectively correct or repeat a trial. Carryover and confounding remain possible. The evaluation used time-shifted synthetic fixtures only. No private history, real prospective efficacy study, hosted permissions verification, live provider test, deployment, remote load test or physical-device accessibility audit occurred. Independent task-duration, forecasting and personal recovery effectiveness remain unverified.

## 19. Phase 8 acceptance status

**Accepted for local engineering only.** The isolated build, test evidence, UI captures, protocol safeguards and handoff meet this phase's local scope. Production approval and personal effectiveness remain open.

## 20. Phase 9 readiness

[Handoff prepared](PHASE_9_HANDOFF.md). Evidence is available for future authorized review. No Phase 9 implementation was started.

---

### Checkpoint log

**8A · Design and persistence.** Reviewed the requested 15 documents, repository instructions, installed Next.js guides, existing application logic and Phase 6 experiments.py. Git initially showed 63 modified and 335 untracked paths. Existing work was preserved. Verified the prior isolated local service and database through a synthetic request. Completed labContract.ts, schema.prisma, 3.3 SQL, dev-isolated.mjs, protocol validation and seeded assignment. Replay and contract checks passed. Free-text feasibility remains user-confirmed. Remaining work at this checkpoint was tracking, analysis and UI. Next checkpoint was 8B.

**8B · Tracking and inference.** Completed lab.ts, labSources.ts, the experiments route, main.py, app/lab.py, lab_fixture.py, benchmark_lab.py, test_lab.py and planner integration in optimization.ts. Python discovery passed 84 cases and application type checks passed. Only synthetic statistical evidence was available. Remaining work was visual integration, cross-owner verification, regression and handoff. Next checkpoint was 8C.

**8C · Experience and acceptance.** Completed the experiments workspace, navigation and proxy, Aurora summary, dashboard, My Day, Optimizer, integration.mjs, readiness.mjs, lab-ui.mjs, navigation and Lab tests, screenshots and documentation. The checks in sections 13–17 passed after correcting the shared test budget and hook warning. Remaining limitations are in section 18. The next checkpoint is a separately authorized Phase 9 kickoff. Stop here.
