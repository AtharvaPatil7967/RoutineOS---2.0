# Task duration · M13

The planner holds estimated minutes and completion flags. There is no linked, independent start-to-finish task history. The active UI retrieves the first non-break estimate on tomorrow's validated plan when present. It labels that value as entered. Otherwise it reports that elapsed labels are unavailable. Neither study totals nor scheduled focus time are valid task labels.

The [fallback function](../../intelligence-service/app/forecast_rules.py) takes already owner-scoped independent whole-minute observations. At least five comparable category labels yield a category median. A global personal median requires an explicit comparability decision and at least fifteen independent labels. Return sample size and median absolute deviation as observed variation. Then use an entered estimate of 1–480 minutes or abstain. No trained task model, interval or personal accuracy is claimed. The current web path always passes an empty independent-label set.

[Tests](../../intelligence-service/tests/test_forecast.py) cover category support, sparse labels, constrained global fallback, user estimate, absent evidence and invalid elapsed minutes. A future trained candidate requires task IDs, immutable estimates, completion and interruption definitions, known-at times, scope and chronological validation.
