# Experimental evidence and provenance

## Reading a result

Inspect the locked question, primary endpoint, period, strategy definitions, protocol revision, assignment design and source class alongside the effect, readiness status and reasons. A supported result speaks only to the tested period and assumptions. A synthetic result demonstrates a calculation. An observation, forecast, scenario or planner suggestion cannot establish experimental benefit.

Each day records its assigned strategy, actual strategy if reported, deviation flag, optional note, manual counts or missing marker, timestamp, linked outcome and source fingerprints. Source references are short hashes of stable record identifiers and relevant version or snapshot fields. The server binds the full row set to a SHA-256 digest. The evidence drawer shows the date-level audit trail. No raw journal text is sent to Python.

| Outcome | Reading on the assigned date | Missing case |
|---|---|---|
| Study | Reconcile legacy hours and minutes, convert to whole minutes. Exclude PLANNED logs. | Absent, unknown or outside 0–1440 |
| Task completion | Checked non-break blocks / all non-break blocks | No qualifying plan blocks |
| Plan attainment | Actual study / planned study, capped at 100% | Missing study or no positive target |
| Focus | Complete / (complete + cancelled), focus mode only | No resolved focus sessions |
| Habit | Done / (done + missed) across recorded checks | No applicable checks |
| Daily goal | Study / daily study target effective that date, capped at 100% | No dated target, positive denominator or reading |
| Recovery | Checked matched plan tags / distinct matched blocks from applied recovery proposals | No surviving date and ID match |
| Manual count | Completed items, integer 0–10,000 | No entry |
| Manual completion | Completed / planned, numerator 0 through denominator, denominator 1–10,000 | Missing entry or invalid denominator |

Dates use the existing application date keys interpreted as UTC calendar windows. The app cannot verify the time within a date a person actually performed an activity. Unreported adherence remains unknown even when an automatic measurement exists. An explicit missed entry suppresses that day's outcomes. Entries are keyed by date and immutable assignments cannot be duplicated. Paused spans and future windows are excluded. Source reads fail closed beyond 6,000 focus sessions or habit checks, 1,000 goal revisions or 100 applied proposals on a relevant lookup.

## Corrections and decisions

Editing or removing a daily observation clears the stored report. Database triggers invalidate affected primary or secondary evidence following linked changes. Some invalidations are deliberately broad, such as owner-level goal or applied recovery edits. Detail reads and proposal requests recheck the digest. Refresh a currently open page to see changes from another tab.

A supported result unlocks an optional preview for tomorrow. Phase 7 receives a required study block with the strategy label and budget, then rechecks planner constraints. The stored pending proposal also references the trial version and evidence digest. A corrected or deleted trial blocks approval of stale evidence. Rejection is still available. Already approved plans are independent and use the existing guarded restoration flow. Deleting an experiment does not delete an independently requested planner record or rewrite personal activity logs. No finding is stored as a learned preference.
