# Behavioral profile schema 4.0.0

The profile inherits the Phase 3 [canonical contract](BEHAVIORAL_DATA_CONTRACT.md) v1, [feature inventory](FEATURE_REGISTRY.md) v1.0, ten readiness checks and provenance. The normalized feature vector contains 42 fields plus its availability count. No second ingestion or unit conversion pipeline exists.

## Field mapping

| Family | Feature 1.0 inputs and canonical sources | Twin result and minimum support |
| --- | --- | --- |
| Context | weekday, weekend, isoWeek, month, observationCount, missingDays, coverage, freshness, studyCoverage, studyDays, availableFeatures | Use actual dates for each group. Routine coverage is measured entries over requested days. Study coverage since first observation differs from selected-window coverage. Recency is days since last routine. |
| Study | studyMinutes, actualMinutes, subjects, studyStd, studyMean7/14/30, studyCount7/14/30, daily normalized study | Mean, median and positive-day percentage require one measured date. Population spread takes two. Keyed subject totals require a subject and minutes. Study duration is in minutes. Each trailing summary intersects the selected dates. The chart applies a stronger five-of-seven rule. |
| Planning | plannedMinutes, planRatio, planDelta, matchedPlans, planMAE, incomplete, checkedRate, saved plans and recorded study | Planned minutes use explicit study hours or study blocks. Duration summaries need one measure, spread two. Actual, signed and absolute gaps need a same-date pair. Reached percentage needs a positive plan. Open blocks and completion checks do not measure task elapsed time. |
| Habits | habitRate, habitChecks, habitCheckDays, habitMissing, dated checks and current schedules | One explicit check for done percentage or longest run per habit. Runs count consecutive calendar dates with done checks. Missing opportunities use only active current schedules and may differ from prior schedules. A schedule alone can establish an estimated count of unchecked dates. |
| Focus | completedSessions, focusMinutes, focusMean, cancelled, scheduled minutes and state | One closed session for totals, counts or rates. Median requires one completed session. Cancelled is a recorded interruption. Pauses do not establish an abandoned session. Scheduled minutes are proxies for elapsed time. |
| Sleep | sleepMinutes, bedtimeShift, wakeShift, pairedDays, normalized sleep and clocks | One measured duration, two for spread, two valid readings per clock for mean shortest successive clock shift. Missing clocks can leave a valid reported duration. Explicit conflicts exclude the sleep measures, leaving other valid fields. |
| Exercise | exerciseRate, exerciseMinutes, run distance, run minutes and workout minutes | One recorded duration or distance for the activity fraction. One available duration for the minutes summary, two for spread. Distance alone supplies no minutes. Partial component totals may undercount. |
| Goals | goals and its target, progress, remaining, observedDays and observedRate, revision history | Use original goal units. Current progress requires the whole period within selection and at least one observation. Remaining is floored at zero. Variation uses at least two measured days. Historical attainment requires a closed calendar period, a stable effective target and every date measured. daysLeft and pace are excluded from prediction. |
| Recovery | No adjudicated interruption and return or strategy history | Unavailable. Missing data never labels a disruption. |

## Nested fields

The envelope supplies start, end, UTC asOf, computedAt, source class, version, quality, warnings, tasks and revision digest. Each metric supplies dimension, stable id, label, value, unit, n, days with evidence, span, latest, method, references and state. The default period is the selected window. Trailing and current-period labels narrow it. The source array maps each zero-based reference to a date and kind. The evidence drawer numbers records from one. References are report-local. Counts of supporting records may exceed the number of matched observations.

Missing measures are null. A measured zero is valid. Rates use 0–100 percent over explicitly stated denominators. There is no aggregate score. Source errors invalidate the profile and suppress the results. Metric states distinguish empty, insufficient and available. The overall report also distinguishes stale observations older than seven dates, invalid records and an unavailable service. A valid single-day measure can coexist with insufficient comparisons.
