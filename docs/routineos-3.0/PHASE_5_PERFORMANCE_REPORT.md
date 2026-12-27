# Performance · local synthetic workload

The [benchmark](../../intelligence-service/benchmark_forecast.py) runs single-process Python 3.11 in the existing isolated environment. CPU only. [Raw measurements](forecast/measurements.json) include the independent statistical experiments. Durations are milliseconds, except where marked. The trend fixture supplies one routine per date. No external AI provider is involved.

## Computation

| Dates | Dataset | Four baselines | Candidate evaluation | Ridge fit | Bytes | First ridge | Warm ridge | Traced peak KiB |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 30 | 1.829 | 0.063 | abstained | — | — | — | — | 74.8 |
| 300 | 12.821 | 0.305 | 6.867 | 2.094 | 757 | 0.015 | 0.003 | 1325.6 |
| 1000 | 103.026 | 2.434 | 48.455 | 11.733 | 766 | 0.02 | 0.006 | 7423.8 |

The first column of timings includes normalization and creation of one-day examples. Baseline evaluation scores four already projected streams. Candidate evaluation includes chronological validation, comparison, calibration and final scoring. Fit measures only the final ridge fit. Warm ridge measures a single prediction, median of 101 after the first call to that fitted object. Other warm calculations use medians of three. Bytes are the numeric JSON coefficients and scales. Tracemalloc measures incremental Python allocations during a manual evaluation including report construction. Native allocations, interpreter, operating system, Next.js, PostgreSQL and browser memory are outside this measurement.

## Private transport and complete API

Cold startup from process launch through the first authenticated readiness probe was 1623.09 ms. Only the first 30-date HTTP request was cold. Subsequent first calls are the first for that size on a running service. The warm private path includes body parsing, historical replay, forecast generation and serialization, without training.

| Dates | First private | Warm private | Full authenticated API |
| ---: | ---: | ---: | ---: |
| 30 | 51.545 | 10.201 | 155 |
| 100 | — | — | 153 |
| 300 | 65.082 | 49.289 | 179 |
| 1000 | 144.624 | 285.775 | 308 |

The authenticated test times the request through parsed response JSON with a disposable browser session cookie, a bounded 1,100-date projection and additional owner fixtures. It includes authorization, repeated database reads, worker and validation. The private benchmark and web timing use different data and system load. The first integration attempt, before the responsive chart fix, measured 184, 160, 510 and 697 ms respectively. The table shows the subsequent run. These are single observations on a shared laptop, with concurrent local checks. The older Phase 4 Twin workload is a different computation. These development measurements cannot establish production capacity.

A follow-up screenshot pass also ran the authenticated checks. Those samples took 427, 213, 180 and 305 ms respectively. The first cold development-page compilation on this laptop took considerably longer than a warm API request. Only the production-mode integration server is included in the authenticated timing table.
