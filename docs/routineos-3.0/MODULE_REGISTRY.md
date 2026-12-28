# Module registry

All 25 modules below are proposals or extensions. Existing overlap names code already present. Proposed API paths are indicative, under the same authenticated Next.js boundary. Routes inherit [owner, consent, version and error requirements](SYSTEM_ARCHITECTURE.md). Write proposals require explicit acceptance. Phases refer to the [roadmap](FEATURE_ROADMAP.md).

## M01 · Routine Management

Daily log, civil dates, editable history and source metadata. Existing overlap includes DailyRoutine, /daily-log, /api/routines. **Complexity medium · phases 2, 3.**

- **Inputs and outputs** — date, observation, source revision → day and change entries.
- **Dependencies and services** — Existing auth and scoped database. Routine service.
- **API and storage** — GET /api/v3/days/:date, PATCH /api/v3/days/:date with revision. SourceEvent linked to DailyRoutine.
- **UI** — My Day log/editor and Timeline history.
- **Acceptance and tests** — Verify round-trip mixed units, NULL/0/Leave, owner and conflicts. Track successful saves, data parity, edit conflicts.
- **Data limitations** — Legacy edit history and source zone absent.

## M02 · Smart Planner

Make, edit and save feasible daily plans and templates. Existing overlap includes DailyPlan, RoutineTemplate and /planner. **Complexity medium · phases 2, 3, 6.**

- **Inputs and outputs** — date, constraints and template → plan draft and revision.
- **Dependencies and services** — M01. Planning service.
- **API and storage** — POST /api/v3/plan-proposals, confirm via plan revision command. PlanSnapshot, optional TaskDefinition links.
- **UI** — My Day agenda, template drawer and visible diffs.
- **Acceptance and tests** — Verify template parity, stale revision, hard constraints. Track completion rate, edit distance, matched adherence.
- **Data limitations** — Legacy plan blocks do not link actual effort.

## M03 · Habits and Focus

Schedule habits, check them and run timestamp timers. Existing overlap includes Habit, HabitCheck, FocusSession. **Complexity medium · phases 2, 3.**

- **Inputs and outputs** — scheduled day and timer events → habit outcome or focus log.
- **Dependencies and services** — M01. Execution service.
- **API and storage** — GET /api/v3/execution/day, POST /api/v3/focus/:id/complete. Habit schedule revisions, focus effort observations.
- **UI** — My Day timer and habit queue.
- **Acceptance and tests** — Verify timer reload/merge, missing checks, DST and duplicate starts. Track timer recovery, scheduled coverage, duplicate merge rate.
- **Data limitations** — Intentional pauses and actual effort gaps.

## M04 · Personal Behavioral Digital Twin

Review an as-of profile of patterns, observations and confidence. Existing overlap includes behavior.summarize and /api/evidence. **Complexity high · phases 4.**

- **Inputs and outputs** — source events, as-of and zone → versioned profile with support.
- **Dependencies and services** — M01, M02, M03. Feature and profile service.
- **API and storage** — GET /api/v3/profile?asOf=…. BehavioralProfile, DailyFeatureSnapshot.
- **UI** — Digital Twin profile, evidence drill-down, freshness and unknowns.
- **Acceptance and tests** — Verify as-of replay, null masks, owner boundaries. Track coverage, stability, leakage failures.
- **Data limitations** — Sparse real history, no generalization claim.

## M05 · Predictive Intelligence

See forecasts and abstentions with evidence and uncertainty. Existing overlap includes behavior.forecast and goalProjection. **Complexity high · phases 5.**

- **Inputs and outputs** — feature snapshot, target, horizon → estimates, intervals, status.
- **Dependencies and services** — M04. Forecast service + private inference.
- **API and storage** — GET /api/v3/predictions?target=…. ModelVersion, Prediction, ObservedOutcome.
- **UI** — Intelligence Hub forecasts, observed overlays and error history.
- **Acceptance and tests** — Verify walk-forward, calibration, reproducibility and cold start. Track mAE, Brier skill, interval coverage.
- **Data limitations** — Insufficient verified historical windows.

## M06 · Routine Disruption Detection

Detect meaningful deviations and request context. Existing overlap includes Streaks, incomplete and Leave states. **Complexity high · phases 5.**

- **Inputs and outputs** — expectation, new observations and rest → suggested flag.
- **Dependencies and services** — M04, M05. Deviation rules and signal service.
- **API and storage** — GET /api/v3/disruptions, PATCH /api/v3/disruptions/:id/review. DisruptionEvent with observed/confirmed/rejected state.
- **UI** — Intelligence Hub review queue.
- **Acceptance and tests** — Verify no alerts from missing days alone, feedback replay. Track precision, recall, delay and alert burden.
- **Data limitations** — No ground-truth disruption labels.

## M07 · What-if Simulation Studio

Compare proposed strategies with explicit assumptions. Existing overlap includes Planner estimates and summaries. **Complexity high · phases 6.**

- **Inputs and outputs** — scenario parameters, eligible observed data and optional seed → ledgers, conditional estimates and optional sampled outcomes.
- **Dependencies and services** — M04, M05, M12. Scenario service and CPU simulation.
- **API and storage** — [GET and POST /api/intelligence/simulation](SIMULATION_API_CONTRACT.md). Local SimulationScenario snapshots.
- **UI** — Scenario editor and baseline comparison.
- **Acceptance and tests** — Verify reproducibility, bounds, abstention, range warnings, sensitivity, isolation and runtime. No queued jobs.
- **Data limitations** — Scenario results depend on assumptions and evidence.

## M08 · Adaptive Routine Recovery

Propose an editable recovery plan and measure follow-through. Existing overlap includes Planner and focus/habit workflows. **Complexity high · phases 7.**

- **Inputs and outputs** — disruption, budget, constraints → draft, accepted action and outcome.
- **Dependencies and services** — M06, M12, M23. Recovery service.
- **API and storage** — [Optimization API](OPTIMIZATION_API_CONTRACT.md). Local PlanProposal with [computed outcomes](ADAPTIVE_RECOVERY_ENGINE.md).
- **UI** — My Day recovery card with deferral and explanation.
- **Acceptance and tests** — Verify conflict, infeasibility, intentional rest and no auto-apply. Track time to recovery, adherence, burden.
- **Data limitations** — No pre-existing recovery exposure or outcomes.

## M09 · Personal Experiment Lab

Design, consent to and evaluate reversible personal experiments. Existing overlap includes Plan outcomes and dated routines. **Complexity high · phases 8.**

- **Inputs and outputs** — protocol, consent, assignments and observations → effect and uncertainty.
- **Dependencies and services** — M04, M08. Experiment service and CPU evaluator.
- **API and storage** — [GET and POST /api/intelligence/experiments](EXPERIMENT_API_CONTRACT.md). Scoped PersonalExperiment aggregate, approved sequence and live evidence.
- **UI** — [Experiment Lab](PHASE_8_VISUAL_ACCEPTANCE.md) at /experiments with builder, calendar, daily log and results.
- **Acceptance and tests** — Verify allocation replay, missing exposure, stop and inconclusive state. Track protocol fidelity, interval width, carryover.
- **Data limitations** — Few periods, compliance and measurement needed.

## M10 · Evidence-Based Behavioral Memory

Review, correct, forget and retrieve evidence-backed insights. Existing overlap includes Verified coach facts and saved conversations. **Complexity high · phases 9.**

- **Inputs and outputs** — scoped evidence IDs and consent → editable memory with provenance.
- **Dependencies and services** — M04, M09. Memory service, shared evidence resolver.
- **API and storage** — [GET and POST /api/intelligence/memory](ADAPTIVE_MEMORY_ARCHITECTURE.md). MemoryControl and typed KnowledgeNode records.
- **UI** — Memory cards, freshness and review controls.
- **Acceptance and tests** — Verify source access, expiry, correction and erasure propagation. Track traceability, stale result rate and deletion completeness.
- **Data limitations** — A coach summary can represent a limited window.

## M11 · Goal-to-Action Graph

Connect target revisions, actions, milestones and progress. Existing overlap includes Goal, GoalRevision and /goals. **Complexity medium · phases 10.**

- **Inputs and outputs** — goal version, action links and observed outcomes → trace.
- **Dependencies and services** — M01, M02, M17. Goal trace service.
- **API and storage** — [Phase 9 foundation](GOAL_TO_ACTION_GRAPH.md) via /api/intelligence/memory with graph actions mode. Phase 10 adds [objective traces](SKILL_AND_OBJECTIVE_SCHEMA.md) and the shared learning ledger.
- **UI** — Goals and Growth progress, graph and accessible list.
- **Acceptance and tests** — Verify scope, stale revisions, cycles and unresolved links. Track trace coverage, goal attainment, link validity.
- **Data limitations** — Historical target versions and links are sparse.

## M12 · Personal Time Budget Engine

Reserve realistic capacity, breaks and locked time. Existing overlap includes DailyPlan duration blocks. **Complexity medium · phases 6.**

- **Inputs and outputs** — availability, zone, locks and estimates → remaining minutes and conflicts.
- **Dependencies and services** — Phase 3 projections and planner durations. Shared [budget function](TIME_BUDGET_ENGINE.md).
- **API and storage** — POST /api/intelligence/simulation. Daily ledgers stored only with explicit scenario saves.
- **UI** — Simulation Studio allocation and overload review.
- **Acceptance and tests** — Verify UTC boundaries, elapsed time, interval union, caps, protection and integer minutes.
- **Data limitations** — Actual availability and obligations unobserved.

## M13 · Intelligent Task Duration Estimation

Estimate task effort and show uncertainty. Existing overlap includes FocusSession.task and planned blocks. **Complexity high · phases 5.**

- **Inputs and outputs** — normalized task, historical effort, censor flag → duration quantiles.
- **Dependencies and services** — M02, M03, M04. Duration service and private inference when justified.
- **API and storage** — GET /api/v3/tasks/:id/duration-estimate. TaskDefinition, TaskDurationObservation.
- **UI** — Task detail evidence and editable estimate.
- **Acceptance and tests** — Verify censoring, sparse groups and fallback. Track mAE, underestimation, quantile coverage.
- **Data limitations** — Configured timer duration is an imperfect effort label.

## M14 · Learning Retention Engine

Track recall and create an editable revision queue. Existing overlap includes Study subject and focus notes. **Complexity high · phases 10.**

- **Inputs and outputs** — concept, timestamps, attempts and recall correctness → due schedule.
- **Dependencies and services** — M03, M11. Learning service.
- **API and storage** — [GET and POST /api/intelligence/learning](LEARNING_API_CONTRACT.md), LearningRecord and existing graph endpoints.
- **UI** — Goals and Growth skills, assessment and due review.
- **Acceptance and tests** — Verify replay, missed assessment, consent and schedule overrides. Track observed delayed recall, calibration and adherence.
- **Data limitations** — No item-level assessments exist.

## M15 · Behavioral Pattern Discovery

Explore recurring observations and confounders. Existing overlap includes behavior.correlation, analytics and reports. **Complexity high · phases 5.**

- **Inputs and outputs** — paired observations, slices and controls → associations with support.
- **Dependencies and services** — M04. Pattern service and optional CPU statistics.
- **API and storage** — GET /api/v3/patterns?window=…. Versioned evidence result, shared snapshots.
- **UI** — Intelligence Hub pattern cards with sample sizes.
- **Acceptance and tests** — Verify confounder warnings, low variance and small sample suppression. Track stability, coverage and false discoveries.
- **Data limitations** — Observational patterns cannot establish causality.

## M16 · Personal Decision Journal

Record rationale and later compare outcomes. Existing overlap includes Free-text notes with no decision lifecycle. **Complexity medium · phases 11.**

- **Inputs and outputs** — private rationale, evidence refs and later outcomes → linked decision.
- **Dependencies and services** — M10, M17. Journal service.
- **API and storage** — Private, versioned decisions via GET journal and POST lifecycle operations on /api/intelligence/life.
- **UI** — Journal write/review, library filters and privacy controls.
- **Acceptance and tests** — Verify scope, export and deletion tests, stale evidence. Track review completion, export coverage.
- **Data limitations** — Optional journal content is sensitive and incomplete.

## M17 · Personal Knowledge Graph

Browse typed goal, action, learning and evidence relations. Existing overlap includes Foreign keys and coach links. **Complexity high · phases 9.**

- **Inputs and outputs** — typed nodes, proof links and owner → scoped neighborhood.
- **Dependencies and services** — M04, M10. Graph repository in PostgreSQL.
- **API and storage** — [GET and POST /api/intelligence/memory](KNOWLEDGE_GRAPH_ARCHITECTURE.md) with graph view and scoped relationship commands. KnowledgeNode and KnowledgeEdge use composite endpoint keys.
- **UI** — Memory and Knowledge graph plus accessible list.
- **Acceptance and tests** — Verify cycles where disallowed, tenant denial, erasure. Track edge validity, provenance coverage and traversal runtime.
- **Data limitations** — Sparse links and mixed evidence/hypotheses.

## M18 · Automatic Strategy Review

Generate an on-demand review of outcomes and choices. Existing overlap includes On-demand weekly and monthly reviews. **Complexity high · phases 11.**

- **Inputs and outputs** — time range, decisions, plans and outcomes → review with cited metrics.
- **Dependencies and services** — M09, M10, M15, M16. Review service, worker and templates.
- **API and storage** — On-demand weekly and monthly reviews plus saved LifeRecord snapshots via /api/intelligence/life.
- **UI** — Reports, comparison and accept/snooze controls.
- **Acceptance and tests** — Verify stable as-of, no causal language and canceled jobs. Track review completion, evidence and adoption.
- **Data limitations** — Outcome eligibility, consent and bias.

## M19 · Context-Aware Interventions

Offer low-burden, timely and dismissible suggestions. [In-app evaluation](CONTEXT_AWARE_INTERVENTIONS.md) is opt-in. **Phase 12.**

- **Inputs and outputs** — consent, quiet hours, trigger context and prior responses → suggestion.
- **Dependencies and services** — M06, M08, M10. Intervention rules and delivery service.
- **API and storage** — GET and POST /api/copilot with per-owner preferences and category cooldowns in UserSettings.
- **UI** — AI Copilot → Privacy & reminders → Check now.
- **Acceptance and tests** — Verify quiet hours, duplicate delivery, opt-out and muted periods. Track dismissal, burden, meaningful uptake.
- **Data limitations** — Notification and outcome histories absent.

## M20 · Voice Intelligence

Transcribe optional input into a reviewable draft. Existing overlap includes Local text draft /api/draft. **Complexity high · phases 12.**

- **Inputs and outputs** — consented audio or transcript → editable typed proposal.
- **Dependencies and services** — M01, M24. Voice adapter and existing draft service.
- **API and storage** — [Browser recognition](VOICE_INTELLIGENCE_ARCHITECTURE.md) with per-session consent. Only submitted text enters /api/assistant.
- **UI** — Copilot push-to-talk, transcript review and cancel.
- **Acceptance and tests** — Verify manual fallback, permission denial and no unconfirmed saves. Track draft accuracy, correction time, opt-out.
- **Data limitations** — Device and transcription availability vary.

## M21 · Life Timeline

Explore source records and annotated events by time. Existing overlap includes Calendar and historical edits. **Complexity medium · phases 11.**

- **Inputs and outputs** — owner, interval and filters → dated pages of scoped events.
- **Dependencies and services** — M01, M03, M04. Timeline service.
- **API and storage** — Owner-scoped GET timeline on /api/intelligence/life. Canonical source projection with 12-event pages.
- **UI** — Timeline date navigation and source detail.
- **Acceptance and tests** — Verify pagination, time boundaries and empty dates. Track retrieval latency, date accuracy.
- **Data limitations** — Legacy import capture times may be unknown.

## M22 · Routine Replay

Compare what was known, planned and observed over time. Existing overlap includes Calendar and existing plan comparisons. **Complexity high · phases 11.**

- **Inputs and outputs** — source/plan revisions and as-of cutoff → replay frames.
- **Dependencies and services** — M02, M04, M21. Replay service using versioned evidence.
- **API and storage** — GET replay and compare on /api/intelligence/life. Original numeric plan targets and latest validated blocks.
- **UI** — Timeline play/scrub, text step and unavailable state.
- **Acceptance and tests** — Verify as-of reconstruction, missing revisions and deterministic frames. Track replay coverage and mismatch.
- **Data limitations** — Past overwritten versions cannot be reconstructed.

## M23 · Multi-Objective Schedule Optimization

Propose feasible schedules with editable tradeoffs. Existing overlap includes Planner and verified daily study budget. **Complexity high · phases 7.**

- **Inputs and outputs** — task times, locks, budgets and weights → feasible candidates or status.
- **Dependencies and services** — M07 and M12. Bounded whole-task optimization with independent validation.
- **API and storage** — [GET and POST /api/intelligence/optimization](OPTIMIZATION_API_CONTRACT.md). Local PlanProposal.
- **UI** — Simulation Studio tradeoffs and My Day diff.
- **Acceptance and tests** — Verify conflicts, timeout, deterministic ordering and independent feasibility. Track measured generation time, changes and coverage.
- **Data limitations** — Real commitments, duration ranges and preferences missing.

## M24 · Personal AI Copilot

Explain scoped evidence and propose explicit actions across workflows. Existing overlap includes Assistant route, keyless coach and provider gateway. **Complexity high · phases 12.**

- **Inputs and outputs** — question, history, consent and tools → verified explanation or draft.
- **Dependencies and services** — M05, M07, M08, M09, M10, M11, M14, M18. Tool registry, orchestrator and provider gateway.
- **API and storage** — POST /api/assistant NDJSON and POST /api/copilot for decisions. [Tool summaries](VERIFIED_TOOL_REGISTRY.md), proposals and evidence references use AIMessage.
- **UI** — AI Copilot modes, evidence and cancel/retry.
- **Acceptance and tests** — Verify numerical fidelity, owner/consent denies, fallback and no silent writes. Track grounding, time to first result, cost per turn.
- **Data limitations** — Live provider and unrestricted query support unverified.

## M25 · Integrations and Data Control

Connect opt-in sources, review scopes and export or erase data. Existing overlap includes JSON/CSV export, demo seed and local backups. **Complexity high · phases 3, 13.**

- **Inputs and outputs** — owner consent, source and ingest records → accepted/rejected batch.
- **Dependencies and services** — M01 for contracts; consuming modules before complete export/erasure. Integration adapters, consent and data stewardship.
- **API and storage** — GET/POST /api/v3/connections, POST /api/v3/privacy/exports and /erasure-requests. ConsentEvent, inbound receipt, checkpoint and AuditEvent.
- **UI** — Settings and Privacy source scope, import preview and erasure.
- **Acceptance and tests** — Verify deduplication, staging guard, revoked sources and purge lineage. Track import parity, revocation latency, export completeness.
- **Data limitations** — No hosted credentials or device evidence.

## Implementation dependency graph

Phase 3 lays shared consent, event, evidence and revision contracts below the early 2.0 interface reuse. M25 foundations land there, with full data controls after derived domains. Each phase can keep later endpoints disabled. The graph shows release dependencies, with additional service reuse listed on the module entries.

```mermaid
flowchart TD
  A["2–3 · M01 M02 M03 / M25 data contracts"] --> B["4 · M04"]
  B --> C["5 · M05 M06 M13 M15"]
  C --> D["6 · M12 then M07"]
  D --> E["7 · M23 then M08"]
  E --> F["8 · M09"]
  F --> G["9 · M10 then M17"]
  G --> H["10 · M11 then M14"]
  H --> I["11 · M16 M18 / M21 then M22"]
  I --> J["12 · M24 M19 M20"]
  J --> K["13 · M25 complete"]
  K --> L["14 · comparative evaluation and release gates"]
```

Reuse the same evidence resolver, dated event/feature pipeline and plan feasibility rules across forecast, simulation, scheduling, recovery and Copilot. Forecast probabilities and experimental results originate in their domain services. Journal, timeline, graph and replay are views over shared source references and snapshots.

## Phase 13 · local integration

The [M01–M25 acceptance matrix](MODULE_ACCEPTANCE_MATRIX.md) records implemented local boundaries. M25 includes owner-bound calendar events, sync receipts, privacy, export and isolated recovery. Device and cloud integrations have independent acceptance gates.
