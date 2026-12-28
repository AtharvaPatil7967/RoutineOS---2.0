# Phase 3 local performance

Measurements use synthetic data on the Windows development laptop. The audit identified the Intel Core i5-12500H, 16,463,204 KiB visible RAM, 3,841,172 KiB free at sampling, and about 115.7 GiB free on D. The computation path uses CPU and standard-library arithmetic. It does not depend on a dedicated GPU. The drive figures describe the working volume, not a measurement of disk model or total physical capacity.

## Python phases

[Benchmark code](../../intelligence-service/benchmark.py) · [local results](../../scratch/phase3-benchmark.log). With the worker launched from the venv, time to the first successful authenticated readiness response was **8,291.54 ms**, one cold sample including interpreter spawn and HTTP polling during other local activity. The following are five-run medians using fixed deterministic daily rows. Each phase receives its prepared input. Warm HTTP includes serialization on the worker and parsing of the response. It is measured separately after one warmup. Values are milliseconds except memory.

| Days | Validate | Normalize | Feature vector | Quality | Warm HTTP | Peak traced KiB |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 30 | 0.560 | 0.201 | 0.224 | 0.053 | 7.033 | 159.6 |
| 100 | 1.722 | 0.755 | 0.350 | 0.100 | 16.186 | 531.9 |
| 300 | 5.098 | 2.015 | 0.717 | 0.281 | 20.403 | 1,619.9 |
| 1,000 | 18.900 | 10.214 | 4.137 | 0.890 | 126.999 | 5,469.6 |

Peak is Python tracemalloc for a separate in-process compute call with the batch already allocated. The program does not measure total service RSS, interpreter startup allocations, browser RAM, GPU activity or battery. The input object contract and cutoff are checked before the validate timer starts. The timing sample preceded removal of synthetic diagnostic logging. Successful computations do not execute that error branch.

## Application and storage

[Readiness scenario](../../tests/readiness.mjs) · [final log](../../scratch/phase3-build/test-integration.log). Single samples with the original synthetic application records, added calendar rows and owner checks. The Next.js timer measures the worker HTTP request through JSON decode. The end-to-end column includes session validation, availability probe, owner retrieval, computation, validation, source recheck and upsert. PostgreSQL pg_column_size measures the owner's stored row, excluding table/index overhead and WAL.

| Days | Next.js to Python ms | End to end ms | Snapshot bytes |
| ---: | ---: | ---: | ---: |
| 30 | 8.26 | 68 | 4,898 |
| 100 | 10.98 | 81 | 11,244 |
| 300 | 36.88 | 126 | 24,844 |
| 1,000 | 76.84 | 321 | 72,444 |

After correction at 1,000 days, the replacement measured 82.09 ms for the worker round trip, 255 ms overall and 72,448 bytes. A single snapshot remained. Changes in payload and system load make the two tables independent samples. Source reference lists account for part of the growth. No comparison to real history or model accuracy is possible.

The measured bounded workloads fit this machine. Keep one local worker, explicit checks and limits of 1,100 dates, 6,000 rows and 2 MB. Avoid overlapping cold builds and new preview compilation where possible. The 1,000-day trial covers daily observations with some related data. Heavy mixed histories may hit limits sooner. Re-measure before increasing concurrency, date range, row density or introducing fitting.
