# Phase 3 handoff · Data readiness

Phase 3 has not begun. The [screen migration](SCREEN_MIGRATION_MATRIX.md) retains the existing models. No personal data was retrieved for Phase 2. The Phase 0 isolated baseline contained **zero historical routines**. The report of approximately 292 active days has no verified source, date range, account match or count in this workspace. Demo examples and the 90-day regression fixture are synthetic and unsuitable for personal evaluation.

## Proposed acquisition process for later approval

1. Obtain explicit authorization for a named source, owning account, local destination, permitted fields and purpose, retention period, operator and disposal policy. Prefer an owner-provided local export. Do not infer consent to contact Supabase or copy an existing personal workspace. A hosted extraction would require a separate decision after permission remediation.
2. Review field names and units without loading personal values into a model. Agree on local date boundaries and time zone, definitions of active versus recorded days, partial days, Leave, duplicate dates, planned records, missing values and explicit zeros. Confirm whether goals, habits and focus data are in scope independently. Exclude unrelated free text, conversations, credentials and identifiers by default.
3. After approval only, preserve an immutable source copy and record its checksum. Use restricted storage outside Git and an isolated loopback database with its own credentials. Verify the intended owner and empty destination, disable providers, and rehearse restore with synthetic data. Do not merge demo accounts into personal history.
4. Run a read-only validation and present aggregate counts, date boundaries, distinct local days, overlaps, invalid rows, source-to-target mapping, coverage by field and a reconciliation of the reported count. Review legacy study hours/minutes for double counting, sleep crossing midnight, precision and incompatible units. Quarantine conflicts. Ask for a decision on discrepancies before any write.
5. With explicit write approval, use a transactional, repeatable import into a separate local copy. Preserve source provenance and revision history. Compare row counts, null and zero frequencies, totals and representative daily/weekly/monthly aggregates. Repeat to check idempotence and rehearse rollback. Share only non-identifying aggregate results and remove temporary material according to the approved policy.

## Remaining gates

- Establish source coverage and provenance before selecting an evaluation window. Verify missingness, owner isolation, reproducibility and separation between observations and plans. Insufficient evidence must remain visible. No new ML, simulation, memory or experiment engine belongs in this handoff.
- Review the existing [data readiness](DATA_READINESS_REPORT.md), [architecture](SYSTEM_ARCHITECTURE.md) and [evaluation](EVALUATION_PLAN.md) before considering infrastructure changes. Plan checkmarks are self-reported task state. They do not establish study hours, activity timestamps, or verified goal outcomes.
- The [critical hosted permissions issue](SECURITY_AUDIT.md) remains open. Production access, deployment, live provider acceptance, device testing, screen-reader review and independent user acceptance remain separate work. No authorization for those actions follows from this document.
