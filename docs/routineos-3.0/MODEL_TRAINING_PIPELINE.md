# Training and replay pipeline

[Target registry](PREDICTION_TARGET_REGISTRY.md) · [data code](../../intelligence-service/app/forecast_data.py) · [fit and evaluation](../../intelligence-service/app/forecast_model.py)

## Construction

Input schema 1, feature version 1.0, study dataset study-5.0, engine 5.0. The private worker reuses validation, canonical duration normalization, sorting and warning masks. Invalid observations stop the projection. Each example has an owner pseudonym, source class, origin, horizon, outcome date, historical row identifiers, current version timestamps through the source rows, label ID, label availability date, observed minutes or null, model vector and four comparator values. The browser receives summary statistics and dates only.

The UTC spine advances one date at a time. A record enters once both its occurrence and last update lie on or before the historical origin. The outer batch also enforces the exact issue instant. A late correction can remove old evidence from a replay. An earlier superseded version cannot be recovered. A seeded month created today may supply 30 current observations and zero usable historical replays. Exclude labels missing, revised after their date or dated today from live comparisons and training. Upcoming commitments are passed separately, outside the learning features. Labels train only within the same scope, target and horizon.

## Estimators

Daily comparators are expanding mean and median, measured 28-day mean and target-weekday mean using at least three matching dates, otherwise the 28-day mean. The UI consistently serves the last rule. The feature vector uses measured 7-day and 28-day means, the weekday estimate, most recent measured minutes, measured count in 28 dates and seven known target weekday indicators. At least 14 measured dates in 28 and one in the last three are required. No missing-day imputation. The candidate is ridge with standardized inputs, unpenalized intercept and fixed penalty 8 solved by Cholesky in Python. Scaling and constant-column handling use only training rows. Constant outcomes retain a baseline. No dependency changes, feature search or optimizer sweep.

Weekly examples use disjoint weeks at the same origin weekday. The observed prefix includes today's provisional value. Sunday starts a forecast of the next full week. Compare corresponding remaining dates in the most recent four and up to 52 complete weeks. Require three fully measured past weeks. For a current full week this reduces to the recent and historical weekly means. An incomplete prefix withholds the estimate.

## Chronological decisions

For n eligible labeled examples require n ≥ 140. Boundaries are floor(n × 0.4, 0.5, 0.6, 0.8) applied individually. The first two expanding fits precede the next 10% each. Purge labels later than the next segment's first origin at every boundary. Require at least 40 fit rows and 10 validation rows per fold, 50 fit rows for the final model, 20 calibration and 20 final examples. Select the comparator by pooled validation MAE. Freeze the candidate after fitting through the first 60% subject to purging. Estimate error radius from the next 20%. Score the untouched last 20% once per configuration. Repeat benchmark runs use identical rules.

Require training density ≥65%, training outcome population SD ≥1 minute, at least 5% lower pooled MAE, improvement on both validation folds, lower final MAE, final coverage ≥80%, mean width ≤360 minutes and ≤8 times the larger of one minute and final comparator MAE. These are conservative engineering gates. Passing only permits a synthetic side-by-side comparison. No automatic personal promotion. See [measured results](MODEL_EVALUATION_REPORT.md).
