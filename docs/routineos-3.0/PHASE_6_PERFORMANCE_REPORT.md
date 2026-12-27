# Local performance · Phase 6

Synthetic measurements only. [Python benchmark](../../intelligence-service/benchmark_simulation.py) values are medians of seven sequential runs per operation. The seven-date ledger, deterministic calculation and one set of 5,000 draws use prepared inputs. The comparison includes projection processing, three seven-day alternatives with 5,000 trials each, sensitivity and disruption. The private HTTP test includes loopback authentication and serialization through the Python worker.

| History rows | Ledger ms | Deterministic ms | Sampling ms | Compare ms | Private HTTP ms | Peak traced KiB |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 30 | 0.0327 | 0.0498 | 3.2778 | 12.0808 | 39.4553 | 393.2 |
| 300 | 0.0331 | 0.0469 | 3.3620 | 28.1959 | 36.4063 | 619.1 |
| 1,000 | 0.0324 | 0.0503 | 3.4169 | 74.5416 | 94.6587 | 2,129.8 |

Peak allocations were measured separately using Python tracemalloc around one comparison after setup. They cover incremental traced Python allocations only. Whole-process RAM, Chromium, Next.js, PostgreSQL and native allocation peaks were outside this measurement. HTTP and computation medians are independent runs.

## Authenticated application path

[Browser integration harness](../../tests/simulation-ui.mjs) makes a session-authenticated HTTP request to the local production build. The timer runs through the parsed response, including database reads, private request, validation and source recheck. The fixture has three alternatives, seven dates and 5,000 trials per alternative. Each value is a single observation during the final suite, so these timings cannot establish a percentile or throughput guarantee.

| Synthetic routine rows | End to end ms |
| ---: | ---: |
| 30 | 82 |
| 100 | 58 |
| 300 | 78 |
| 1,000 | 114 |

One private worker, eight concurrent connections at most, sequential alternatives, 6,000 canonical rows and 1,100 observation dates bound computation. Runs require explicit user action. No parallel simulation pool, GPU, provider, training or load testing was used. The first application sample includes startup effects. These numbers apply only to the local setup.
