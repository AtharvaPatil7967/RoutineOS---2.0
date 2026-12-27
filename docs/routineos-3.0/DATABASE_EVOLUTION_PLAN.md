# Database evolution plan

## Phase 3 local migration

The [additive SQL](../../prisma/upgrades/3.0-local.sql) introduces one IntelligenceSnapshot per owner, cascading user FK, unique computation digest and feature-version/as-of index. Quality, evidence and run metadata share the same JSON lifetime. Definitions live in versioned code and the [registry](FEATURE_REGISTRY.md). There is no trained model requiring its own table. Owner locks, transactional rechecks and mutation triggers prevent stale snapshots. The local harness exercises rollback, exact legacy comparisons, grants and a non-owner runtime role. [Security verification](PHASE_3_SECURITY_VERIFICATION.md) lists the remaining deployment gates. Earlier proposals below retain their original scope.

## Current schema and migration evidence

[Prisma schema](../../prisma/schema.prisma#L11) has 12 models. Direct children of User use app owner selectors and cascading foreign keys. AIMessage, HabitCheck and GoalRevision are scoped through their parents, with cascading delete. Identity includes unique email and one settings row per owner. DailyRoutine and DailyPlan are unique on owner/date and each also declares an index with the same order. Goal is unique on owner/type/period. HabitCheck and GoalRevision use parent/date composite primary keys, RoutineTemplate uses owner/name. Focus indexes owner/createdAt and owner/date/mode/state. Conversation indexes owner/updatedAt and message indexes parent/createdAt. Legacy date values are civil strings. Timer deadlines and audit timestamps are instants. There is no stored account IANA timezone. Goal revisions preserve day-level effective targets and replace same-day values.

Current history is an imperative SQL chain documented in [release readiness](../../RELEASE_READINESS.md). [2.0.sql](../../prisma/upgrades/2.0.sql) adds five tables, [hardening](../../prisma/upgrades/protect-existing-tables.sql) enables RLS and revokes table/column access, and [2.1-local.sql](../../prisma/upgrades/2.1-local.sql) adds templates, revisions, focus notes and an index. The persistent dev launcher uses schema push. A newly pushed schema alone does not prove grants or RLS. Preserve IDs, legacy durations, recorded zeroes, NULLs, Leave, plan custom fields and revision-compatible API behavior.

## Proposed entities

All names are design candidates. Use owner id on sensitive records. Where a row references another owned entity, use a composite owner/id reference or equivalent database-enforced same-owner constraint. Keep read indexes owner-first. Reserve restrictive deletion for shared model metadata, with scoped cascades or explicit purge for private derived data. Retention must reconcile source erasure with audit needs.

| Slice | Additive structures | Relationships, uniqueness and changes |
| --- | --- | --- |
| Context and input time | BehavioralProfile, SourceEvent, DailyFeatureSnapshot, source and feature versions | Profile per owner with effective IANA timezone, local day, capture/effective timestamps, source kind, confidence, revision. Snapshot unique owner/day/as-of/version. Preserve original local dates and disambiguate DST only when source zone known. |
| Models and predictions | ModelVersion, Prediction, ObservedOutcome, ComputeJob | Immutable artifact manifest, training cutoff, scope and visibility. Unique owner/task/as-of/horizon/model/feature-snapshot. Outcome references scored label version and observedAt. Owner/status and next-attempt indexes for durable jobs. |
| Simulation and recovery | Scenario, ScenarioResult, RecoveryPlan, RecoveryOutcome | Snapshot and model links, seed, constraints, baseline and comparison, unique input hash/version. Acceptance references immutable proposal and current plan revision. |
| Experiments | Experiment, ExperimentAssignment, ExperimentObservation, ExperimentResult | Versioned protocol, consent and stop rule. Unique owner/experiment/period assignment. Label cutoff, actual exposure, carryover/exclusion metadata. Result includes effect/interval and missingness and an interpretable inconclusive state. |
| Memory and knowledge | EvidenceMemory, EvidenceReference, KnowledgeNode, KnowledgeEdge | Typed relational graph in Postgres. Unique endpoints/type per owner where appropriate. Store typed references, freshness, provenance, evidence vs hypothesis. Redact, revoke or invalidate derived edges when sources disappear. |
| Goals and learning | Skill, Milestone, GoalActionLink, LearningItem, LearningAssessment, RevisionSchedule | Existing Goal and GoalRevision remain authoritative. Owner-scoped goal links and milestones, concept/task IDs, attempt timestamps, recall outcomes and due intervals with versioned policy. |
| Planning and decisions | TimeBudget, AvailabilityBlock, PlanSnapshot, TaskDefinition, TaskDurationObservation, Decision, DecisionOutcome | Estimate provenance, proposed/accepted plan versions and linked tasks. Actual start/stop, interruption and censoring, task effort distinct from wall time. Decisions link to optional evidence and outcome; private text scoped to this domain. |
| Feedback and controls | Recommendation, RecommendationFeedback, ToolExecution, ConsentEvent, PrivacyPreference, AuditEvent | Immutable evidence-linked recommendation version and accept/decline/outcome. Idempotency on confirmed run/write. Store granular purpose/retention/model-export consent, parameters schema/version and redacted outcome. Audit export/access/deletion with bounded metadata. |

## Migration sequence and rollback

1. Rehearse with synthetic legacy snapshots in a fresh cluster. Compare per-owner checksums, null counts, distinct keys, and referential constraints before and after. Keep migration and application release versions separate.
2. Expand with additive tables, safe defaults and named constraints. Explicitly revoke unintended client/default grants and verify RLS, owner role and feature-job scopes. Batch backfill idempotently with source version, checkpoint, exclusion reason, time provenance, bounded transactions and dry-run counts. Unknown timestamps or zones stay unknown.
3. Shadow compare and verify read/write compatibility with the old application. Switch readers behind a flag, then write new families via the owning service and transactionally publish source revisions. Queue backfills after imports or edits without rewriting prior as-of observations.
4. On failures pause writers, turn off flags, roll app back, and retain new data for investigation. Transactional rollback for unapplied/failed schema batches and recovery via a dated restore rehearsal for post-commit failures. Delay any contract/removal until backups, clients, parity and erasure propagation are proven. Preserve the staging target guard. Production operations need separate authorization.

## Phase 6 local additive change

The [3.1 upgrade](../../prisma/upgrades/3.1-simulation-local.sql) follows the isolated 3.0 setup and checks for the loopback server and expected database. It creates or secures SimulationScenario with owner foreign key, created-time index, JSON proposal and nullable report. The local app role receives scoped access. The owner policy uses the transaction setting routineos.owner_id. Public and Data API roles have no grants. The trigger function fixes its search path and runs for DailyRoutine, DailyPlan, Goal and GoalRevision.

Source changes acquire the same per-owner advisory lock as publication. Edits invalidate, source deletes erase summaries, account deletion cascades and explicit scenario deletion removes the whole row. An individual proposal survives source deletion only as hypothetical inputs plus metadata. No new model-history store. See [contract](SCENARIO_DATA_CONTRACT.md). This upgrade is restricted to disposable or isolated local databases. Production permissions remain a separate release gate.

## Phase 7 local additive change

The [3.2 upgrade](../../prisma/upgrades/3.2-optimization-local.sql) follows the local Studio upgrade. PlanProposal stores one owner-scoped review packet, source class, decision and timestamps. The database adds an index, user cascade, RLS policy and source-erasure triggers. The app stores checked keys, assignment metadata and dependencies in existing DailyPlan custom fields. [Lifecycle and retention](PLAN_PROPOSAL_LIFECYCLE.md) cover restore and historical evidence. The disposable upgrade and rollback passed. Hosted application remains outside scope.

## Phase 8 · Personal Experiment Lab

The proposed experiment entities above are consolidated in one owner-indexed [PersonalExperiment aggregate](EXPERIMENT_DATA_CONTRACT.md) for up to 56 assigned dates. [3.3-lab-local.sql](../../prisma/upgrades/3.3-lab-local.sql) adds a local table, scoped grants and invalidation triggers. Run after 3.2 only in verified loopback databases. Pending PlanProposal JSON may include the originating trial version and digest for a final eligibility check. No hosted migration was performed.

## Phase 9 · Memory and Knowledge

The [3.4 local upgrade](../../prisma/upgrades/3.4-memory-local.sql) follows Phase 8. MemoryControl, KnowledgeNode and KnowledgeEdge consolidate the proposed memory and graph entities. The [contract](MEMORY_DATA_CONTRACT.md) binds user and class. Composite endpoint keys prevent cross-owner edges. Local invalidation clears derived evidence and deletion cascades links. Production grants have not been changed.

## Learning · local 3.5

[Additive SQL](../../prisma/upgrades/3.5-learning-local.sql) follows 3.4. The single LearningRecord table references scoped objective nodes. It enforces owner RLS, revokes Data API roles and invalidates linked session observations and affected trial reports on corrections. The migration is restricted to isolated loopback databases. No hosted grants changed.

## Life Intelligence · local 3.6

[Local SQL](../../prisma/upgrades/3.6-life-local.sql) adds LifeRecord for private decisions, dated milestones, saved reviews and original numeric plan targets. The latter are inserted by a fixed-path trigger for new plans only. Account and plan deletion cascade. Journal changes invalidate dependent candidate records. No remote migration was made.

## Phase 12 · Isolated upgrade

[3.7](../../prisma/upgrades/3.7-copilot-local.sql) adds nullable copilot and requestKey fields to AIMessage with a unique request index, plus nullable interventions on UserSettings. Conversation and account deletion retain their existing cascades. Local preview and disposable integration clusters initialize with UTF-8. Rehearsal verifies rollback of all three columns and preserves original legacy fields. There is no hosted migration in this phase.

## Phase 13 · local integration

After 3.7, [3.8](../../prisma/upgrades/3.8-integrations-local.sql) adds the external AI veto, owner-scoped CalendarCommitment and SyncReceipt. Preview and migration rehearsal use the same definitions. Rehearse rollback and legacy projections before any change. No hosted authorization is implied.
