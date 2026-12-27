# Model evaluation · synthetic engineering exercise

[Reproduce with benchmark_forecast.py](../../intelligence-service/benchmark_forecast.py) using the isolated worker environment. Each family has 300 calendar dates ending 2026-01-31 UTC. The generator uses seed 502. The trend increases by approximately one minute every three days, the shift drops abruptly, the weekday fixture has two fixed levels, missing omits every fourth record and noisy is independent bounded variation. None represents a real person's behavior.

## Decisions

Zero candidates cleared every gate. Stable outcomes retained the baseline without a model. On exact weekday seasonality the weekday comparator already had zero error. The trend fit lowered next-day MAE from 4.833 to 0.783 minutes, but only 66.67% of final outcomes were inside the candidate interval. The sharp change also exposed poor coverage. A low average error alone cannot justify promotion. One control-flow unit test substitutes an approved synthetic decision to exercise comparison and rollback. It is excluded from these results.

### Final holdout

The comparator is chosen on validation only. All error values and widths are minutes. The reference is independent of the fixed weekday rule used on the live screen. MAE, RMSE and median absolute error apply to the final ridge predictions. The [full machine-readable evaluation](forecast/measurements.json) preserves all fold dates, support, method comparisons, daily baseline replays and coverage.

| Series | Day | Eligible | Test n | Comparator | Its MAE | Ridge MAE | RMSE | Median | Coverage | Width | Decision |
| --- | ---: | ---: | ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| stable | 1 | 285 | — | — | — | — | — | — | — | — | BASELINE_AVAILABLE |
| stable | 2 | 284 | — | — | — | — | — | — | — | — | BASELINE_AVAILABLE |
| stable | 3 | 283 | — | — | — | — | — | — | — | — | BASELINE_AVAILABLE |
| seasonal | 1 | 285 | 57 | weekday | 0 | 0.592 | 0.752 | 0.5 | 1 | 2.82 | VALIDATION_FAILED |
| seasonal | 2 | 284 | 57 | weekday | 0 | 0.645 | 0.793 | 0.52 | 1 | 2.84 | VALIDATION_FAILED |
| seasonal | 3 | 283 | 57 | weekday | 0 | 0.542 | 0.654 | 0.4 | 1 | 2.32 | VALIDATION_FAILED |
| trend | 1 | 285 | 57 | rolling | 4.833 | 0.783 | 0.849 | 0.68 | 0.6667 | 2.02 | VALIDATION_FAILED |
| trend | 2 | 284 | 57 | rolling | 5.167 | 0.778 | 0.843 | 0.87 | 0.5614 | 1.82 | VALIDATION_FAILED |
| trend | 3 | 283 | 57 | rolling | 5.5 | 0.78 | 0.806 | 0.78 | 0.5614 | 1.62 | VALIDATION_FAILED |
| noisy | 1 | 285 | 57 | mean | 64.794 | 65.218 | 76.678 | 64.25 | 0.8772 | 232.96 | VALIDATION_FAILED |
| noisy | 2 | 284 | 57 | mean | 64.818 | 65.247 | 76.722 | 61.94 | 0.8947 | 230.27 | VALIDATION_FAILED |
| noisy | 3 | 283 | 57 | mean | 64.797 | 65.75 | 77.445 | 65.75 | 0.8947 | 230.13 | VALIDATION_FAILED |
| missing | 1 | 211 | 43 | weekday | 10.629 | 11.042 | 13.08 | 10.24 | 0.907 | 42.36 | VALIDATION_FAILED |
| missing | 2 | 210 | 42 | weekday | 10.409 | 10.956 | 12.99 | 10.05 | 0.9524 | 46.28 | VALIDATION_FAILED |
| missing | 3 | 210 | 42 | weekday | 10.409 | 10.561 | 12.564 | 10.415 | 0.9048 | 40.96 | VALIDATION_FAILED |
| shift | 1 | 285 | 57 | mean | 83.388 | 51.987 | 60.664 | 40.53 | 0.1053 | 10.56 | VALIDATION_FAILED |
| shift | 2 | 284 | 57 | mean | 83.685 | 49.438 | 55.946 | 42.73 | 0.0526 | 10.38 | VALIDATION_FAILED |
| shift | 3 | 283 | 57 | mean | 83.979 | 52.169 | 58.169 | 48 | 0.0877 | 10.32 | VALIDATION_FAILED |

For the trend next-day target the two validation folds used 114 then 142 training labels. Validation ran August 13 through September 9, then September 10 through October 8, 2025. The fixed final model used 171 labels through October 8. The following 57 days calibrated the interval. Final evaluation covered December 5 through January 30, 2026. Different horizons purge overlapping labels. See [training pipeline](MODEL_TRAINING_PIPELINE.md).

The classifier utilities check a balanced known-probability fixture with Brier score 0.0625. A deliberately imbalanced 99-to-1 goal fixture fails minimum minority support and abstains. There are no reliable personal goal labels, calibration study, precision or recall claims. Task-level verification uses isolated category and sparse-label examples only.
