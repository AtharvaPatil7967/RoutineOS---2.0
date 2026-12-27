# Phase 7 performance

[Local benchmark](../../intelligence-service/benchmark_optimization.py) ran nine sequential repetitions per operation using [synthetic fixtures](../../intelligence-service/optimization_fixture.py). Times below are medians in milliseconds. Validation audits the original plan. Greedy and search are isolated solver calls. Generation includes feasibility checks, alternatives and verification. Comparison recomputes the returned candidates’ metrics. Infeasible cases exit early with no candidates to compare. Peak is the incremental Python allocation peak in KiB measured separately using tracemalloc for a fresh generation. This excludes interpreter startup, native memory, Next.js, Chromium and PostgreSQL.

| Tasks | Case | Validation | Greedy | Search | Generation | Comparison | Peak KiB |
| ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 6 | open | 0.04 | 0.1014 | 6.7056 | 7.2968 | 0.0541 | 20 |
| 6 | constrained | 0.0307 | 0.0699 | 2.1702 | 2.056 | 0.0763 | 16.7 |
| 6 | impossible | 0.0342 | 0.0426 | 0.0396 | 0.0196 | 0.0005 | 1.6 |
| 10 | open | 0.0374 | 0.1507 | — | 0.9302 | 0.0635 | 17.3 |
| 10 | constrained | 0.0248 | 0.0848 | — | 0.6062 | 0.0466 | 12 |
| 10 | impossible | 0.0322 | 0.0744 | — | 0.0193 | 0.0004 | 1.6 |
| 25 | open | 0.0967 | 0.5778 | — | 2.0763 | 0.1228 | 42.9 |
| 25 | constrained | 0.0674 | 0.3522 | — | 2.0927 | 0.1476 | 19.7 |
| 25 | impossible | 0.1142 | 0.4432 | — | 0.0639 | 0.0004 | 2.2 |
| 50 | open | 0.1059 | 1.7864 | — | 7.5928 | 0.1951 | 66.1 |
| 50 | constrained | 0.0864 | 1.1223 | — | 6.4474 | 0.1997 | 23.8 |
| 50 | impossible | 0.1355 | 1.5052 | — | 0.0882 | 0.0006 | 3 |

The solver has no extra installation, GPU or thread pool. Search runs on at most eight duration tasks with an 80 ms or 12,000-node cutoff. Dashes mark ineligible workloads. Larger cases use four bounded deterministic passes over at most 50 tasks and seven dates. The app uses a four-second private service fetch timeout. These measurements are local engineering observations for the target laptop class. They do not establish a service-level or whole-system memory guarantee.

## Authenticated local endpoint

The [integration harness](../../tests/optimization-ui.mjs) supplied one signed-in seven-day generation request per size with 35-minute study tasks. The timer includes server reads, private computation, verification, local proposal persistence and response parsing. One observation per size is reported. There is no percentile estimate.

| Tasks | End-to-end ms |
| ---: | ---: |
| 10 | 37 |
| 25 | 33 |
| 50 | 44 |

Reproduce the pure benchmark with `python -B benchmark_optimization.py` from intelligence-service using the isolated interpreter. See [evaluation](PHASE_7_EVALUATION_REPORT.md) for the full application procedure and comparison definitions.
