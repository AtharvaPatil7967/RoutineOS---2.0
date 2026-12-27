# Module acceptance matrix

Each row requires an authenticated server owner, scoped reads and writes, same-origin mutations and no shared private caching. Approval, memory consent, review and opt-in gates apply where named. Routes use / and APIs use /api/. Intelligence endpoints twin, forecast, simulation, optimization, experiments, memory, life and learning use /api/intelligence/. A star indicates a private Python computation path. Other entries use local Next.js services or browser features and may delegate through linked modules. Suite names correspond to tests/*.mjs. Local status describes fixture acceptance only. Production is blocked across all rows by the open permissions issue.

|Module|Local / production|Workspace|API|Key storage|Suite|Verified scope|Limit|
|---|---|---|---|---|---|---|---|
|M01 · Routine Management|LOCAL / BLOCKED|daily-log|routines|DailyRoutine|integration|Duration and revisions|Self-entered|
|M02 · Smart Planner|LOCAL / BLOCKED|planner|plans, planner|DailyPlan, RoutineTemplate|integration|Planning and templates|Untimed targets|
|M03 · Habits and Focus|LOCAL / BLOCKED|habits, focus|habits, focus|Habit, HabitCheck, FocusSession|integration|Scheduled checks and timer|Browser execution|
|M04 · Personal Behavioral Digital Twin|LOCAL / BLOCKED|digital-twin|twin*|DailyRoutine, IntelligenceSnapshot|twin-ui|Evidence and readiness|Descriptive|
|M05 · Predictive Intelligence|LOCAL / BLOCKED|analytics|forecast*|DailyRoutine, GoalRevision|forecast-ui|Baseline, abstention|No validated personal model|
|M06 · Routine Disruption Detection|LOCAL / BLOCKED|planner|optimization*|PlanProposal, DailyPlan|optimization-ui|Reported disruption|No passive detection|
|M07 · What-if Simulation Studio|LOCAL / BLOCKED|simulation|simulation*|SimulationScenario|simulation-ui|Comparisons, staleness|Assumptions|
|M08 · Adaptive Routine Recovery|LOCAL / BLOCKED|planner|optimization*|PlanProposal|optimization-ui|Recovery approval and outcomes|Impact unknown|
|M09 · Personal Experiment Lab|LOCAL / BLOCKED|experiments|experiments*|PersonalExperiment|lab-ui|Assignments and evaluation|Protocol-specific|
|M10 · Evidence-Based Behavioral Memory|LOCAL / BLOCKED|memory|memory|MemoryControl, KnowledgeNode|memory-ui|Confirmed retrieval, permission revocation|Both consents off|
|M11 · Goal-to-Action Graph|LOCAL / BLOCKED|goals|learning, memory|Goal, KnowledgeNode, KnowledgeEdge|learning-ui|Linked actions and evidence|Explicit links|
|M12 · Personal Time Budget Engine|LOCAL / BLOCKED|planner|optimization*|DailyPlan, CalendarCommitment|optimization-ui|Capacity constraints|Declared availability|
|M13 · Intelligent Task Duration Estimation|LOCAL / BLOCKED|planner|optimization*|DailyPlan, DailyRoutine|optimization-ui|Estimated task durations|Heuristic inputs|
|M14 · Learning Retention Engine|LOCAL / BLOCKED|goals|learning|LearningRecord, KnowledgeNode|learning-ui|Assessment and revision|No retention guarantee|
|M15 · Behavioral Pattern Discovery|LOCAL / BLOCKED|digital-twin|twin*|IntelligenceSnapshot|twin-ui|Observed patterns|No causality|
|M16 · Personal Decision Journal|LOCAL / BLOCKED|journal|life|LifeRecord|life-ui|Decisions and outcomes|Self-report|
|M17 · Personal Knowledge Graph|LOCAL / BLOCKED|memory|memory|KnowledgeNode, KnowledgeEdge|memory-ui|Relationship checks|Bounded graph|
|M18 · Automatic Strategy Review|LOCAL / BLOCKED|weekly-analysis, monthly-review|life*|LifeRecord, GoalRevision|life-ui|Saved strategy reviews|Coverage dependent|
|M19 · Context-Aware Interventions|LOCAL / BLOCKED|assistant|copilot|UserSettings|copilot-ui|Opt-in, feedback, cooldown|In-app only|
|M20 · Voice Intelligence|FIXTURE / BLOCKED|assistant|assistant|AIConversation, AIMessage|copilot-ui|Synthetic voice and text confirmation|Physical speech pending|
|M21 · Life Timeline|LOCAL / BLOCKED|calendar|life|LifeRecord, DailyPlan, DailyRoutine|life-ui|Timeline aggregation|Available records|
|M22 · Routine Replay|LOCAL / BLOCKED|calendar|life|DailyPlan, LifeRecord|life-ui|Original and actual comparison|No pre-capture reconstruction|
|M23 · Multi-Objective Schedule Optimization|LOCAL / BLOCKED|planner|optimization*|PlanProposal, CalendarCommitment|optimization-ui|Guarded approval and restore|Bounded solver|
|M24 · Personal AI Copilot|LOCAL / BLOCKED|assistant|assistant, copilot|AIConversation, AIMessage|copilot-ui|Local tools and action approvals|Paid models blocked|
|M25 · Integrations and Data Control|LOCAL / BLOCKED|settings, calendar|integrations, backup/export|UserSettings, SyncReceipt, CalendarCommitment, all export tables|integrations-ui|File exchange, tab sync, privacy and erasure|No live sync|

See [module definitions](MODULE_REGISTRY.md) and [journeys](END_TO_END_VERIFICATION.md).
