# Personal data inventory · schema 3.8

PostgreSQL rows below are scoped by authenticated User.id directly or through the stated parent. They persist until changed, removed through their workspace or cascaded on account deletion unless otherwise noted. JSON v1 includes all listed categories with the exclusions below. Routine CSV has no relationships. Processing stays on the local server and private worker by default. Only a specifically authorized AI request can send its limited context through a configured provider. No database export, queue, calendar file or password is an AI permission.

|Tables|Export keys|Dependencies and retention|
|---|---|---|
|User, UserSettings|user, settings|Profile, weights, theme, intervention history and account veto. Password hash, legacy AI key and operational configuration excluded.|
|DailyRoutine, DailyPlan, RoutineTemplate|routines, plans, templates|Dated activities and notes, planner metadata, reusable copies. Change invalidates dependent views. Deleting a plan removes its original target via FK.|
|Goal, GoalRevision|goals, goalRevisions|Effective target history follows goal identity.|
|Habit, HabitCheck, FocusSession|habits, checks, focus|Checks follow habit. Sessions can supply learning observations.|
|IntelligenceSnapshot|snapshots|Latest features and version metadata, invalidated on relevant changes. Twin and predictive reports are computed from current observations. No separate per-owner trained model.|
|SimulationScenario, PlanProposal|scenarios, proposals|Inputs, reports, optimization/recovery state and guarded restore details. Prior decisions are historical. Source changes require freshness checks.|
|PersonalExperiment|experiments|Protocol, history, assignments, evidence, report and version. Source invalidation applies to linked reports.|
|MemoryControl, KnowledgeNode, KnowledgeEdge|memory, nodes, edges|Owner and provenance partition. Consent and records differ. Edges follow both endpoints. Graph includes objectives and memory evidence.|
|LearningRecord|learning|Attempts, activities and review history follow scoped graph nodes.|
|LifeRecord|life|Decisions, milestones, strategy reviews and original numeric plans. Timeline and replay are projections. Journal observations also live in routine notes.|
|AIConversation, AIMessage|conversations, messages|Message follows conversation. Default 30-day access window, configurable 1–365 days. Expired threads purged on list access. Export includes still-stored receipts and chats, excludes request keys.|
|CalendarCommitment, SyncReceipt|calendar, sync|Local fixed events and immutable idempotency metadata. Removal of a routine does not release an old mutation ID. Receipt digest excluded.|
|Browser session storage|excluded|Optional tab drafts. Clear in Settings or at account change.|
|Browser preferences, cookies, service-worker cache|excluded|Device preferences may survive sign-out. HTTP-only auth cookie is separate. Cache contains public assets only.|
|Downloads and operator backups|excluded|Independent copies under operator control. Protect and erase separately.|
