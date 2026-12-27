# Database plan · schema 3.8

The repository uses [Prisma schema](../../prisma/schema.prisma) plus ordered SQL upgrades. There is no Prisma migration-history directory to deploy blindly.

|Group|Relations|
|---|---|
|Original owner records|User, DailyRoutine, DailyPlan, Goal, UserSettings|
|Chat and execution|AIConversation, AIMessage, Habit, HabitCheck, FocusSession, RoutineTemplate, GoalRevision|
|Intelligence|IntelligenceSnapshot, SimulationScenario, PlanProposal, PersonalExperiment|
|Graph, learning and life|MemoryControl, KnowledgeNode, KnowledgeEdge, LearningRecord, LifeRecord|
|Integration|CalendarCommitment, SyncReceipt|

## Verified local paths

For an empty preview, the [launcher](../../scripts/dev-isolated.mjs) provisions the Prisma shape then installs the 3.x triggers and protections. The [upgrade rehearsal](../../tests/integration.mjs) creates a five-table synthetic legacy schema. It checks original values, revoked role access and rollback. Its first transaction applies 2.0, protect-existing-tables, 2.1-local, 3.7-copilot-local and 3.8-integrations-local. These last two depend on the chat and user tables. The second applies 3.0 through 3.6 in order for intelligence, simulation, optimization, experiments, graph, learning and life. Both rollback and commit paths were exercised. New deployment design should preserve that tested dependency order until revalidated.

After shutdown of the first test process, [restoration](../../tests/restore.mjs) creates a separate backup database, then a separate restored database, compares all row digests and counts, constraints, owner metadata and RLS flags and verifies Prisma reads under the application role. The 1,472 rows matched. This is same-cluster recovery only.

## Future authorized environment

1. Compare actual server version, extensions, encoding, timezone, roles, migration state, constraints, triggers, policies, indexes and grants. Stop on unexplained drift. Identify hosting-specific objects before drafting target migrations.
2. Freeze writes or capture a consistent change boundary. Obtain operator-protected backups of data, schema, roles and policies. Verify a restore on separate infrastructure. Establish acceptable data loss and recovery time with the owner.
3. Adapt the reviewed SQL for a staging clone. The local scripts contain intentional host and database guards. Never point them or db push at production. Apply least privilege, verify old and new application compatibility, compare original columns, new defaults and scoped aggregates, then rehearse synthetic cross-user checks.
4. Roll back failed transactions. For failure after commit, isolate writes and preserve logs, use compatible previous application code or restore to a new protected instance. Reconcile writes and deletion requests since backup before approved cutover. Avoid silently dropping new tables.
5. The [production gate](PRODUCTION_SECURITY_RELEASE_GATE.md) must close independently. No remote operation was performed.
