# Behavioral data contract v1

The [strict wire models](../../intelligence-service/app/contracts.py) and [owner-scoped projection](../../src/lib/intelligence.ts) are the executable specification. Objects reject unknown fields and nonfinite numbers. There are no untyped units. A unit suffix is part of the field name. The original application records stay unchanged.

## Envelope and common fields

A batch requires schemaVersion string `1`, owner opaque string, source enum, zone IANA string, start civil date, asOf UTC instant with Z and rows array. Limit 6,000 records, 2,000,000 encoded bytes and 1–1,100 inclusive civil days through the cutoff in that zone. Each row requires kind, id and owner strings (IDs use 1–80 ASCII alphanumerics, underscores or hyphens), source, zone, day (YYYY-MM-DD) and knownAt UTC instant. No clock or zone is inferred from a duration.

The application uses UTC as an explicit review boundary because user profiles lack historical zone information. Existing date strings remain unchanged. The selected date itself is included. The API has no historical cutoff argument. Python also accepts an explicitly provided IANA zone in an authenticated batch. UTC capture and local occurrence have separate meanings.

## Source mapping

Fields listed without ? are required. Numeric values are finite. All minute durations are integers. Hours can be fractional. Negative durations, over-24-hour component totals and invalid calendar dates are rejected.

| Kind and source | Contract and unit | Interpretation |
| --- | --- | --- |
| routine · DailyRoutine | status enum defaults COMPLETED, studyHours? number, studyMinutes? int, subjectKey? ID, sleepHours?, nightHours?, napHours? numbers, bedtime?, wake? HH:mm, runKm? number, runMinutes?, workoutMinutes? ints, hobby? bool | One owner/day. Maps studySubject to keyed group, totalSleepHours, nightSleepHours, afternoonSleepHours, wakeTime, runDistanceKm, runDurationMinutes, workoutDurationMinutes and hobbyCompleted. Preserve zero. PLANNED excluded. A missed status alone supplies no duration. |
| plan · DailyPlan | studyHours? number, tasks array of at most 16 entries with minutes int 1–480, category study/exercise/personal/break, done bool | plannedStudyHours and validated customFields.timeBlocks. Derive checks by saved key. Unchecked is open. Aggregate daily study is the sole matched actual quantity. No actual per-task elapsed time exists. |
| habit · Habit | day is startDate, weekdays nonempty unique integer array 0–6 starting Sunday, paused bool | Current schedule only. No reconstructed schedule changes. |
| check · HabitCheck | habit ID, state done or missed | Parent must belong to same population and have started. One per habit/day. Unlogged is absence. |
| focus · FocusSession | minutes int 1–1,440, state complete/cancelled/running/paused | Focus mode only. Minutes are the stored session length. Breaks and notes excluded. |
| goal · Goal and GoalRevision | metric STUDY_HOURS, SLEEP_HOURS, RUN_KM, WORKOUT_MINUTES or HOBBY_DAYS, period DAILY/WEEKLY/MONTHLY, target positive number in metric units | Latest effective revision at cutoff or dated unversioned target. Preserve fractions. One target per metric/period/effective day. |
| preference · UserSettings | theme light/dark/system | Schema only. Never projected for current features. Provider settings, secrets and custom weights excluded. |
| availability | minutes int 0–1,440 | Reserved explicit user input. No persisted source. Never deduced from unlogged time. |

A historical record shares the same contract. Observed means an explicit measurement or check. Source identifies user-entered, imported or synthetic origin. Imported is a supported separate wire class, with no enabled personal importer. Derived output carries algorithm and evidence metadata. A missing field stays null or absent, a missing day stays outside measurement denominators, and a count of observed rows can legitimately be zero. Older booleans with database defaults cannot distinguish an explicit false from a default.

Demo workspaces are synthetic for their entire lifetime. The integration launcher tags its entire disposable database synthetic. Outside those boundaries the connector classifies entries as user-entered, which is **not verified provenance** for legacy imports. No cross-population merge is permitted. Do not enable this connector on mixed or unverified personal history.
