# Forecast uncertainty

Target coverage is 90%. Use the absolute residual at one-based order ceil(0.9 × (n+1)) on the earlier eligible segment. Daily live replays require at least 20 calibration and 20 subsequent assessment examples, with a gap of horizon minus one examples to prevent overlap. Weekly calibration uses non-overlapping aligned weeks. The candidate has its own purged 20% calibration block. Exclude labels with later edits from the live replay. Ranges are clipped to physical bounds and the observed weekly prefix. The weekly evaluation width below uses civil-week bounds before any additional current prefix clipping.

Historical coverage describes the fraction of later outcomes within the fixed radius. No exchangeability or time independence is assumed. The UI withholds the band when support is too low or empirical coverage falls below 80%. A measured constant sequence can have a zero-width interval. It provides no guarantee about a subsequent change.

## Daily weekday baseline

| Synthetic group | Horizon | Replay n | MAE (min) | Assessment n | Coverage | Mean width (min) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| stable | 1 | 285 | 0 | 143 | 1 | 0 |
| stable | 2 | 284 | 0 | 142 | 1 | 0 |
| stable | 3 | 283 | 0 | 141 | 1 | 0 |
| seasonal | 1 | 285 | 0.884 | 143 | 1 | 0 |
| seasonal | 2 | 284 | 0.825 | 142 | 1 | 0 |
| seasonal | 3 | 283 | 0.746 | 141 | 1 | 0 |
| trend | 1 | 285 | 26.659 | 143 | 0 | 49 |
| trend | 2 | 284 | 26.746 | 142 | 0 | 49 |
| trend | 3 | 283 | 26.833 | 141 | 0 | 49 |
| noisy | 1 | 285 | 61.656 | 143 | 0.9021 | 226.11 |
| noisy | 2 | 284 | 61.64 | 142 | 0.9014 | 226.11 |
| noisy | 3 | 283 | 61.568 | 141 | 0.9078 | 226.11 |
| missing | 1 | 211 | 11.608 | 106 | 0.9528 | 42.22 |
| missing | 2 | 210 | 11.618 | 105 | 0.9524 | 42.22 |
| missing | 3 | 210 | 11.599 | 104 | 0.9519 | 42.22 |
| shift | 1 | 285 | 18.917 | 143 | 0.6084 | 9.72 |
| shift | 2 | 284 | 18.968 | 142 | 0.6056 | 9.72 |
| shift | 3 | 283 | 19.031 | 141 | 0.6028 | 9.72 |

## Weekly baseline by remaining dates

A noisy 1,000-date series was cut at each weekday, leaving 994 to 1,000 records. Hold the same weekday across all origins for each assessment. Every-fourth-date missingness in the separate 300-day family left no eligible full weeks, so the weekly forecast abstained. Even the complete 300-date examples have only 39 comparable outcomes at this cutoff, too few for the live weekly interval.

| Remaining | Outcomes | MAE | RMSE | Median absolute error | Assessment n | Coverage | Width |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 139 | 63.613 | 75.804 | 60.25 | 70 | 0.8286 | 222 |
| 2 | 139 | 80.282 | 101.205 | 67.75 | 70 | 0.8143 | 275 |
| 3 | 139 | 106.712 | 135.711 | 83 | 70 | 0.9143 | 463.5 |
| 4 | 139 | 125.845 | 157.994 | 106.5 | 70 | 0.9286 | 572.5 |
| 5 | 139 | 148.215 | 178.668 | 140.75 | 70 | 0.8571 | 535 |
| 6 | 139 | 160.348 | 195.748 | 136.25 | 70 | 0.8429 | 610.5 |
| 7 | 138 | 176.178 | 217.538 | 140.5 | 69 | 0.8986 | 748.5 |

Both the sustained rising trend and sudden change show the danger of relying on historical residuals. No extrapolation to longer horizons is supported.
