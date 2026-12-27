# Phase 4 handoff

Phase 4 has not started. [Phase 3](PHASE_3_EXECUTION_REPORT.md) supplies a descriptive feature snapshot, owner-scoped readiness, private compute and a synthetic-only dry run. No model has been trained or registered. A successful demo or timing measurement does not establish personalized readiness.

## Data and authorization gates

- The historical baseline contained zero personal routines. The previously reported approximately 292 active days remain unverified. The project workbook and backup contents were not opened. Use the [import guide](HISTORICAL_DATA_IMPORT_GUIDE.md) only after explicit source approval. Personal writes require a separate authorization and implemented transaction and provenance ledger.
- Resolve account timezone and legacy source classification, exact capture versus occurrence, missing values, defaults, unit conflicts, duplicates, coverage and periods of Leave. Reconcile the active-day definition with the owner. Retain a separate synthetic population.
- Introduce prospective event/version capture for mutable schedules, plans, revisions and completed sessions before point-in-time evaluation. The latest snapshot is invalidated on mutation and cannot reconstruct overwritten values. Decide consent, expiry, revocation and retention before retaining more derived history.
- Review each [task gate](DATA_QUALITY_FRAMEWORK.md) and [feature definition](FEATURE_REGISTRY.md). Define the forecast origin, label horizon, leakage gap, naive baseline, calibration metrics and chronological holdout before fitting anything. A candidate status only opens evaluation review.
- Preserve the [local role tests](PHASE_3_SECURITY_VERIFICATION.md), offline behavior and bounded compute. Repeat measurements on any approved workload beyond the 1,100-day or 6,000-row limits. Hosted Supabase access and live AI remain separate unresolved decisions.

The next decision is approval of a named local data source and scope. No automatic import, training, inference, simulation, intervention, deployment or background job is scheduled.
