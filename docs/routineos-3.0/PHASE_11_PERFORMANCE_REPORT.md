# Life Intelligence performance · local engineering measurements

All times are milliseconds. These are measurements on the local test host with generated records, isolated PostgreSQL and the private worker. The Next.js build was served locally. No GPU workload or external provider was used.

## Authenticated API

| Recorded days | Events matching range | Timeline | Replay | Journal | Compare | Weekly | Monthly |
|---:|---:|---:|---:|---:|---:|---:|---:|
| 30 | 70 | 12.81 | 12.24 | 9.35 | 19.30 | 33.61 | 34.10 |
| 300 | 610 | 22.70 | 13.45 | 11.87 | 18.22 | 46.59 | 48.72 |
| 1,000 | 2,010 | 37.69 | 12.37 | 16.69 | 19.57 | 90.66 | 100.47 |

[Integration fixture](../../tests/life-ui.mjs) grows the same account using a deterministic study duration for each added date. It times sequential requests including response parsing. Means cover three reads per cell, two for each report. The first two timeline pages were read before timing to check disjoint IDs. Timeline returns 12 items from a full-range query. Replay reads one day. Comparison uses adjacent seven-day windows. Journal size stays small while routine history grows. Review windows stay fixed by calendar rules.

## Grouping and memory

| Days | Events | Weekly grouping and first page, ms | Node heap used, MiB |
|---:|---:|---:|---:|
| 30 | 90 | 0.823 | 15.3 |
| 300 | 900 | 4.884 | 15.5 |
| 1,000 | 3,000 | 10.567 | 14.9 |

The [in-process test](../../tests/life.test.ts) uses three events per day and averages 20 invocations including the count assertion. The heap is sampled after each loop. Garbage collection can reduce later samples.

On the account with 1,000 recorded dates, opening the default timeline from the loaded calendar by keyboard took **124.5 ms** in one Chromium run. Timing includes the first visible event, two animation frames and debugger session setup. Browser JavaScript heap used was **7.8 MiB**. This covers the default date window.

The small samples characterize typical work in this fixture. They do not establish tail latency, total RAM usage across services, peak heap, cold starts, concurrent load, large archives or a hardware guarantee. Keep the date limits and measure larger source mixes before increasing them.
