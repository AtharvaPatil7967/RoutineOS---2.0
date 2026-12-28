# Phase 8 performance · isolated CPU measurements

## Worker operations

[Benchmark script](../../intelligence-service/benchmark_lab.py) using [deterministic synthetic trials](../../intelligence-service/lab_fixture.py). Each timing is the median of nine sequential in-process calls measured with perf_counter. Validation parses the full JSON trial, checks fields and replays assignments. Aggregation calculates both arm summaries. Evaluation includes aggregation, inference and explanations. Columns overlap and should not be added.

| Days | Validation ms | Assignment ms | Aggregation ms | Evaluation ms | Peak traced KiB | Patterns |
|---:|---:|---:|---:|---:|---:|---|
| 16 | 0.0766 | 0.0349 | 0.0185 | 0.3790 | 4.0 | 256 exact |
| 28 | 0.1086 | 0.0472 | 0.0215 | 38.6545 | 4.2 | 16,384 exact |
| 56 | 0.2189 | 0.0968 | 0.0383 | 33.0535 | 4.4 | 8,192 sampled |

Peak memory is incremental Python allocation during one additional evaluation using tracemalloc after the fixture was built. It excludes interpreter baseline, parsed input, native libraries, PostgreSQL, Next.js, browser and operating system. Sign patterns are streamed one at a time. Enumeration switches to sampling after 14 pairs.

## Authenticated loopback application

One observed request per operation per trial size from the [isolated integration run](../../tests/lab-ui.mjs). Review includes constraints, worker assignment and persistence. Detail is a GET of the closed trial including account lookup, source queries, aggregation, provenance and JSON. Evaluate includes a fresh read, validation, worker and report write. Times include local transport and response parsing. The timing excludes browser rendering.

| Days | Review ms | Detail ms | Evaluate ms | PostgreSQL bytes |
|---:|---:|---:|---:|---:|
| 16 | 14.57 | 9.98 | 18.24 | 1,915 |
| 28 | 13.62 | 10.09 | 40.67 | 1,939 |
| 56 | 14.92 | 11.33 | 40.48 | 2,230 |

Storage is pg_column_size of one evaluated PersonalExperiment composite. The 16-date case recorded each observation through the API. The larger time-passage fixtures bulk-loaded adherence with empty notes. Compression, revisions and note size affect storage. These figures exclude indexes, related source rows, page and WAL overhead, backups and bloat. The measurements are engineering samples, not service-level targets or capacity predictions. No remote, cold-start, concurrent load, long-term growth or process RSS benchmark was run.
