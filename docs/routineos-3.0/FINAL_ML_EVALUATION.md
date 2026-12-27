# Forecast decision · retain statistical baseline

The isolated rerun used [benchmark_forecast.py](../../intelligence-service/benchmark_forecast.py) with the existing six deterministic 300-date families ending 2026-01-31. Source observations are synthetic. The model, folds and decision thresholds were frozen. No selection was made on the final holdout. [Fold-level results](rc1/forecast.json) include the calibration and holdout dates, error summaries, weekly replays and support.

The online rule forecasts study minutes at one, two and three days, with a separate remaining-week calculation. Rows use prior observations available at the origin. Horizon gaps prevent using delayed outcomes as training labels. Chronological validation selects a comparator and separates interval calibration from final evaluation. Missing outcomes are excluded. The table distinguishes the fixed weekday replay over eligible dates from the selected comparator on the later holdout. Compare the last two MAE columns only within a row.

|Series|Days ahead|Replay n|Weekday MAE|Holdout n|Comparator|Comparator MAE|Ridge MAE|Ridge coverage|Decision|
|---|---:|---:|---:|---:|---|---:|---:|---:|---|
|stable|1|285|0|—|—|—|—|—|BASELINE_AVAILABLE|
|stable|2|284|0|—|—|—|—|—|BASELINE_AVAILABLE|
|stable|3|283|0|—|—|—|—|—|BASELINE_AVAILABLE|
|seasonal|1|285|0.884|57|weekday|0|0.592|1|VALIDATION_FAILED|
|seasonal|2|284|0.825|57|weekday|0|0.645|1|VALIDATION_FAILED|
|seasonal|3|283|0.746|57|weekday|0|0.542|1|VALIDATION_FAILED|
|trend|1|285|26.659|57|rolling|4.833|0.783|0.6667|VALIDATION_FAILED|
|trend|2|284|26.746|57|rolling|5.167|0.778|0.5614|VALIDATION_FAILED|
|trend|3|283|26.833|57|rolling|5.5|0.78|0.5614|VALIDATION_FAILED|
|noisy|1|285|61.656|57|mean|64.794|65.218|0.8772|VALIDATION_FAILED|
|noisy|2|284|61.64|57|mean|64.818|65.247|0.8947|VALIDATION_FAILED|
|noisy|3|283|61.568|57|mean|64.797|65.75|0.8947|VALIDATION_FAILED|
|missing|1|211|11.608|43|weekday|10.629|11.042|0.907|VALIDATION_FAILED|
|missing|2|210|11.618|42|weekday|10.409|10.956|0.9524|VALIDATION_FAILED|
|missing|3|210|11.599|42|weekday|10.409|10.561|0.9048|VALIDATION_FAILED|
|shift|1|285|18.917|57|mean|83.388|51.987|0.1053|VALIDATION_FAILED|
|shift|2|284|18.968|57|mean|83.685|49.438|0.0526|VALIDATION_FAILED|
|shift|3|283|19.031|57|mean|83.979|52.169|0.0877|VALIDATION_FAILED|

Errors are minutes. Coverage is an observed fraction, not a personal probability. Three stable tasks retained the baseline without fitting. All 15 attempted candidate configurations failed validation. On the trend day-one holdout ridge reduced MAE to 0.783 from 4.833, yet covered only 66.67% of outcomes. On the seasonal holdout the weekday comparator was already exact. The abrupt shift and sparse examples limit generalization. No candidate was promoted.

Weekly feasibility compares observed progress and an estimate against an effective target. Absent targets, unsupported history or inadequate classes require qualification or abstention. No validated individualized goal-success probability, disruption cause, retention probability, health state or decision outcome model is available.
