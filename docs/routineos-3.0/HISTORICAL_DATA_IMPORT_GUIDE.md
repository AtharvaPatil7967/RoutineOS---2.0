# Historical import preparation

**BLOCKED for personal history.** The isolated baseline contained no personal routines. The approximate 292 active days remain unverified. No workbook or personal backup was opened. Do not infer access from a filename. The [dry run](../../intelligence-service/dry_run.py) has no database connection, transaction, write switch or provider access.

## Supported synthetic trial

From the repository root after installing the locked venv, run in PowerShell

```powershell
Set-Location intelligence-service
../scratch/phase3-venv/Scripts/python.exe -B dry_run.py tests/synthetic.csv --owner fixture --zone UTC --start 2026-01-01 --as-of 2026-01-31T00:00:00Z --synthetic
```

The UTF-8 CSV limit is 2 MB and 1,100 records. Input needs date and at least one known measurement column. Date maps to day (YYYY-MM-DD), study_hours to studyHours, study_minutes to studyMinutes, sleep_hours to sleepHours, run_km to runKm, workout_minutes to workoutMinutes, bedtime to bedtime and wake to wake. Minutes are integers, hours and km decimal numbers, clocks HH:mm. Empty fields stay null. The owner, zone and provenance come from the operator, never CSV columns. Only synthetic is enabled. XLSX and database dumps require a separately reviewed conversion.

The test file has seven data rows. Three are accepted. Both duplicate days, an impossible date and negative minutes are rejected. One recorded zero and one missing study value remain distinct. Record numbers include the header. Repeating identical bytes and parameters yields stable SHA-256 file and normalized-row hashes. Issues expose categories and remedies without raw text.

## Later approval sequence

1. Confirm the owner, named source, permitted fields, timezone history, local destination, purpose, retention and operator. Obtain express source access. Prefer an owner-created export. A hosted source requires independent permission remediation first.
2. Keep an immutable checksum and provenance manifest outside Git, restricted to the owner. Agree on calendar dates, Leave, units, missing data and the definition of an active day. Separately approve any conversion of Excel date serials or regional dates. Exclude conversation text, secrets, account identifiers and unrelated notes.
3. Review and extend the synthetic-only tool for the approved format with imported classification. Resolve authenticated owner on the server. Dry run against an offline copy, compare distinct days, overlaps, totals, dates and null counts, inspect duplicate and correction conflicts with the owner and reconcile the claimed 292 days. Do not overwrite conflicting rows.
4. Obtain write approval separately. Back up the isolated destination and rehearse restore. Use an owner-scoped transaction, file checksum plus mapping version and owner as an idempotency key, and source row hashes for replay. Preserve provenance and version history. Reject unresolved collisions and roll back on any mismatch.
5. Reconcile post-write counts and aggregates, repeat to prove zero duplicate writes, rehearse rollback and purge temporary copies according to approval. This transaction and write ledger remain design work. No personal write path was enabled.
