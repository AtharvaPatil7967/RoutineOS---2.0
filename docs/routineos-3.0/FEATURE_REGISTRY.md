# Behavioral feature registry · version 1.0

## Phase 5 · Local forecasts

The [study-5.0 dataset](MODEL_TRAINING_PIPELINE.md) projects existing normalized study minutes and calendar information at each cutoff. It keeps commitments separate. The 42-field descriptive contract remains unchanged.

## Phase 4 · Profile consumers

The [field map](BEHAVIORAL_PROFILE_SCHEMA.md) documents consumption by dimension, support rules, units and exclusions. Version 1.0 is unchanged. Version 4.0.0 of the descriptive profile applies additional warning masks before feature calculation and supplies its own metric references, coverage, comparisons and matched-day rank results. These derived findings do not extend the 42 source features. Missing values remain distinct from recorded zeroes. [Pattern registry](BEHAVIORAL_INSIGHT_REGISTRY.md).

Every field below uses [schema 1](BEHAVIORAL_DATA_CONTRACT.md). The implemented [feature function](../../intelligence-service/app/features.py) produces a single vector at the UTC cutoff. Today means the cutoff's civil date. History means the requested inclusive range. Unless stated otherwise a measurement requires one observed value and is null without it. Integer counts measure available records and may be zero. Ratios are numeric fractions with null for a missing or zero denominator. Means use measured values only, rounded to four decimals.

| Identifier | Definition, required inputs and minimum | Output type and units | Possible evaluation use |
| --- | --- | --- | --- |
| weekday, weekend, isoWeek, month | Cutoff date only. ISO weekday 1–7, Saturday/Sunday, ISO week and calendar month | int, bool, int, int | Seasonality |
| observationCount, missingDays, coverage | Routine dates, requested days less routine count, count divided by requested days | int days, int days, fraction | Availability |
| freshness | Cutoff minus most recent routine day | int days | Staleness |
| studyMinutes, actualMinutes | Same normalized study minutes for today, with the second name for plan comparisons | int min | Study and adherence |
| studyDays, studyCoverage | Count of study measurements including zero and fraction of days since first routine | int days, fraction | Label reliability |
| studyMean7, studyMean14, studyMean30 | Arithmetic means over last 7, 14, 30 calendar days including today. One measured day each | number min/day | Rolling baselines |
| studyCount7, studyCount14, studyCount30 | Observed study days in each matching window | int days | Support |
| studyStd | Population standard deviation, two measured days | number min | Variability |
| subjects | Sum of study minutes by keyed nonblank subject. No split across multiple names | map of int min | Subject context |
| plannedMinutes | Planned study hours normalized or sum of explicitly categorized study blocks | int min | Plan baseline |
| planRatio, planDelta | Actual divided by planned study without clamping, actual minus planned. Both measures required. Zero plan permits only a difference | fraction, int min | Adherence |
| incomplete, checkedRate | Open tasks and checked fraction across today's saved blocks. At least one block | int tasks, fraction | Self-reported completion |
| matchedPlans, planMAE | Days with both measures, mean absolute minute difference over those days | int days, number min | Planning accuracy |
| habitRate, habitChecks, habitCheckDays | Done fraction over explicit done/missed checks, number of checks and distinct dates checked | fraction, int checks, int days | Observed consistency |
| habitMissing | Expected weekday occurrences since active schedule start within window minus matching checks. Requires active schedule. Current-schedule approximation | int checks | Missingness |
| completedSessions, focusMinutes, focusMean, cancelled | Completed count, sum and mean completed scheduled length, cancelled count. At least one session for counts and sum, one completion for mean | int sessions, int min, number min, int sessions | Focus context |
| sleepMinutes | Today's explicit sleep total or both components | int min | Sleep context |
| bedtimeShift, wakeShift | Mean shortest clock distance between consecutive available bedtimes or wakes. Two relevant clocks. May span unlogged days | number min | Timing regularity |
| exerciseMinutes | Sum of today's recorded run and workout durations. Needs one duration | int min | Activity context |
| exerciseRate | Share of days with positive known duration or distance among days with either measure | fraction | Activity frequency |
| pairedDays | Measured sleep and study on same date | int days | Pattern support |
| goals | Latest eligible goal keyed by period and metric. No goals gives null | map | Goal context |
| goals.target, goals.progress, goals.remaining | Positive target, sum of measured values within enclosing calendar period to date, nonnegative target gap. Progress needs an observed value and a window reaching period start | numbers in hours, km, minutes or days | Recorded progress |
| goals.daysLeft, goals.pace | Dates after cutoff through period end, remaining divided by that count when positive. Monday starts weeks | int days, number in target units/day | Required pace |
| goals.observedDays, goals.observedRate | Number and mean of recorded period values | int days, number in target units/day | Historical rate |
| availableFeatures | Number of other non-null top-level fields, including zero counts and date features | int fields | Feature completeness |

Goals have calendar periods, not arbitrary deadlines. A current habit streak cannot be reconstructed reliably without dated schedule revisions. No elapsed task labels, inferred clock times, health interpretations or predictive scores are generated. Future models should select features for their own cutoff and avoid feeding aliases twice.

## Learning contract 10.0

[Progress and gaps](SKILL_PROGRESS_METHODOLOGY.md) derive from current evidence at read time. [Comparisons](LEARNING_RETENTION_FRAMEWORK.md) require the same assessment version. These descriptive outputs are separate from prediction features. Do not backfill historical predictors from today's progress.
