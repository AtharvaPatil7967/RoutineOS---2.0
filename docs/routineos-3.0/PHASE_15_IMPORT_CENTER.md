# Historical Data Import Center

## Safe workflow

1. Use a local account that you control. The isolated demo is temporary and intended for synthetic data. Never use a demo account for personal history.
2. In Settings and Privacy, open Historical Data Import Center. Choose day-first or month-first for ambiguous text dates. Prefer YYYY-MM-DD. Two-digit years are treated as 20xx.
3. Choose a trusted values-only Excel .xlsx or UTF-8 CSV file. The browser reads worksheets locally. The server checks just the valid dates against the signed-in account. Worksheet names, original files and rejected rows stay in the browser.
4. Check the detected fields and normalized values. Filter by sheet, repeated date or rows requiring review. The first valid row per new date is selected by default. Selecting another for that date replaces the selection. Existing dates cannot be replaced. Correct rejected rows in a separate source copy, then preview again.
5. Confirm the count before importing. For larger files, repeat the preview after each batch. Newly saved dates are excluded. Refresh intelligence after changes. Use import history to roll back a whole batch only while all its inserted records are unchanged.

## Format

Use a Date or Dates header within the first 25 rows. Excel serial dates use the workbook epoch. Dates after the current UTC day are rejected. Include at least one supported activity or status column. Unsupported columns are ignored. Empty activity rows are skipped. Missing numbers stay null and explicit zeros stay zero.

| Field | Interpretation |
| --- | --- |
| Study, StudyMinutes, Workout, WorkoutMinutes, RunDurationMinutes | Minutes by default. Use 1 hr 30 min or 1:30 for 90 minutes. |
| StudyHours, Night Sleep, Afternoon Sleep, SleepHours | Decimal hours by default. Use explicit minute units when necessary. |
| Running, RunKm | Running accepts minutes or a distance such as 3 km 20 min. RunKm takes a number. |
| Work on Hobby, HobbyCompleted | Yes/no, true/false or 1/0. The existing Boolean field defaults to false with a separate hobbyRecorded flag for missing values. |
| Steps, Status | Whole steps. Status defaults to PARTIALLY_COMPLETED. A Leave marker without explicit status maps to partial with workout type Leave. |

Use plain numbers or explicit units for durations. Excel time fractions should be converted to minutes or text before upload. Avoid decimal hours in minute columns. Files are limited to 4 MB, 20 sheets, 64 columns and 5,000 populated rows, with up to 2,000 dates per confirmation. File limits do not guarantee safe processing of hostile compressed files.

## Storage and security

Apply prisma/upgrades/3.9-history-local.sql to an isolated local database after the prior upgrades. Regenerate Prisma and rebuild. The isolated launcher includes this step. The HistoryImport table has row security enabled and no API role grants. Use the same private application database role as existing owner-scoped records.

GET /api/history lists batch summaries. POST actions preview, import and rollback require account matching. Writes require explicit confirmation. The server validates normalized records, computes routine scores, locks per owner and inserts a batch and its receipt in a serializable transaction. A repeated request ID or conflicting day fails the entire write. Rollback compares owner, immutable row identifiers and modification timestamps before removing only that batch's inserts. An edited or missing day blocks the entire rollback. Rolled-back receipts remain in account history and exports.

Timeline, Routine Replay, analytics and Digital Twin consume the same DailyRoutine records. No second activity stream is created. Refresh computed reports before relying on them. Previously exported files and snapshots outside the application are not recalled by rollback.

## Verification

Run npm test and the isolated integration suite described in CI_CD_GUIDE.md with ROUTINEOS_INTEGRATIONS=1 and ROUTINEOS_PHASE3=1. The fixtures in tests/history.test.ts and tests/history-ui.mjs use synthetic records. The legacy single-account import scripts are excluded from distribution. No hosted migration, deployment or personal import is part of the release procedure.
