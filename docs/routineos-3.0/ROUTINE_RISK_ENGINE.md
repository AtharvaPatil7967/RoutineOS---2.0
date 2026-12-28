# Routine checks · P06

The [rule engine](../../intelligence-service/app/forecast_rules.py) returns a code, kind, measured or forecast value, comparison value, sample count and UTC issue instant. The Hub maps codes to explanations and thresholds. These indicators are engineering rules. They have no learned likelihood or verified clinical meaning.

| Signal | Trigger and evidence | Interpretation and limits |
| --- | --- | --- |
| Sparse | Fewer than 14 measured study dates in the last 28, unless stale takes precedence | Check measurement coverage. Missing does not mean zero. |
| Stale | Latest study date older than two dates before issue | Shows age and count. Check recency. |
| Plan gap | Positive next-day plan exceeds the study baseline by at least 15 minutes | Forecast comparison. Plan size is not a verified time budget. |
| Adherence drop | At least five matched dates in each prior complete seven-date window and a 15 percentage point fall in daily capped attainment | Observed difference. Editing plans can change this rule. |
| Pace gap | Remaining weekly study target above past measured pace times remaining dates | Descriptive arithmetic. Requires the entire elapsed prefix and 14 measured dates from the 28 before Monday. No available-time claim. |

The latest effective weekly study goal uses hours converted to minutes. Recorded progress already at target is sufficient to report reached. Otherwise show insufficient when missing a date, remaining time or rate. Assume today's measurement is final for the pace comparison. Deadlines are strictly calendar Sundays. Explicit capacity, historical frozen plans, disruption events and calibrated goal outcomes are unavailable. No classifier or recovery scheduler runs. Plan adherence uses the average capped fraction for matched positive saved plans over the prior 28 dates, with at least seven matches, one in the prior seven dates and a positive plan tomorrow. Removed plans contribute nothing. This is a historical baseline, sensitive to retrospective changes.
