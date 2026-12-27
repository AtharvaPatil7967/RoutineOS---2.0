# Phase 4 evaluation · local synthetic only

## Reproducible checks

In a clean project copy with the existing dependencies, generated Prisma client and no dotenv files, use inert build credentials and a local Python environment from [Phase 3](INTELLIGENCE_SERVICE_ARCHITECTURE.md). Run npm test, npm run lint, npm run build and npm run typecheck. For npm run test:integration set ROUTINEOS_PHASE2_UI, ROUTINEOS_PHASE3 and ROUTINEOS_TWIN to 1 and ROUTINEOS_PYTHON to the local Python executable. The integration harness creates and stops its own PostgreSQL, Next.js and worker processes on loopback. From intelligence-service run python -B -m unittest discover -s tests -v and python -B benchmark_twin.py with the same environment. A separate dev preview uses node scripts/dev-isolated.mjs --intelligence. Avoid starting it during a cold integration run on a busy machine.

| Layer | Evidence |
| --- | --- |
| Application | 75 passed, comprising 22 Node tests, 23 input checks and 30 duration checks. Three new [checks](../../tests/twin.test.ts) cover demo clock arithmetic, metric bounds and relationship gates. Navigation now verifies the live route and remaining four planned workspaces. |
| Python | 36 passed in 19.813 s. All previous 24 and 12 [Twin tests](../../intelligence-service/tests/test_twin.py) including private HTTP. |
| Engineering | Lint, production build and type checking passed. The isolated production build took 224 s in this run. |
| Database | Disposable PostgreSQL verified legacy row comparison and migration rollback. All three tested Data API roles were denied on all thirteen local tables. No new migration. |
| Integration | Session, range and override checks, source class, another owner's empty report and evidence, edits, removal, service shutdown and normal routine access passed. |
| Browser | [Twin exercise](PHASE_4_VISUAL_ACCEPTANCE.md) with four persisted themes, five widths, evidence and motion. The broader UI run captured 176 views with no recorded defects. The worker was intentionally offline during that matrix. The dedicated Twin exercise ran before shutdown. |
| Demo seed | A fresh demo session moved from 0 observed dates and empty to 30 observed dates and available. Both were synthetic with valid quality. All 30 sleep durations were accepted. |

## Known answers

- Two sets of seven measured days at 90 and 30 minutes give a +60 minute recent difference and equal spread. Ten dates cannot support the same comparison. A separate 75 versus 30 minute weekday fixture returns +45 minutes. The fixture with a deliberately different weekly cycle in the screenshots gives its own result.
- Ordered and reversed series give rank correlations of +1 and −1. The four-value permutation 2, 4, 1, 3 against increasing order gives zero. A constant variable leaves the coefficient undefined. Nineteen pairs fail the support gate. Statistical findings are exploratory.
- The tests also cover a clock crossing midnight, absent endpoints, a conflicting duration, an Asia/Kolkata date boundary, explicit zero and missing minutes, gaps in a streak, goal history, recalculation, traceability and no recovery evidence. The generator correction preserves the intentionally invalid fixtures.

## Timings and memory

Five-call medians in milliseconds from the [worker benchmark](../../intelligence-service/benchmark_twin.py). The columns measure dimensions, discovery, template creation and prioritization, the full Python pipeline, and warm HTTP round trips to the private service for Twin and Phase 3 readiness. Peak is incremental Python allocation during one full computation using tracemalloc, in KiB. It excludes interpreter baseline, native memory, browser, Next.js and PostgreSQL.

| Daily rows | Dimensions | Discovery | Templates | Full Python | Twin HTTP | Readiness HTTP | Peak KiB |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 30 | 1.862 | 1.914 | 0.046 | 5.139 | 32.804 | 21.321 | 159.3 |
| 100 | 4.293 | 2.268 | 0.050 | 11.505 | 47.774 | 18.218 | 531.8 |
| 300 | 12.536 | 4.961 | 0.046 | 30.590 | 55.107 | 20.691 | 1619.7 |
| 1,000 | 49.572 | 14.883 | 0.046 | 119.864 | 188.436 | 62.144 | 5440.8 |

Worker startup to readiness took 8,330.94 ms. The first 30-row request after startup took another 56.51 ms. Only that request represents a first service call. Component medians exclude some shared work and need not sum to the full pipeline.

### Authenticated application requests

[Integration measurements](../../tests/readiness.mjs) cover the HTTP request through parsed JSON, including sign-in checks, database reads, worker, validation and a consistency reread. They use the 1,100-day projection and also include auxiliary fixture rows. Readiness persists a snapshot. Twin is transient. These are single samples from separate runs on the same laptop. Earlier runs completed the timing stage before later browser test failures. The second run also recorded 282 ms for 1,000 daily routines. The third sample ran alongside dev preview compilation.

| Routine days | Twin A ms | Twin C ms | Readiness A ms | Readiness C ms |
| ---: | ---: | ---: | ---: | ---: |
| 30 | 129 | 158 | 73 | 122 |
| 100 | 73 | 125 | 86 | 104 |
| 300 | 119 | 123 | 126 | 124 |
| 1,000 | 270 | 496 | 276 | 521 |

The [earlier Phase 3 report](PHASE_3_PERFORMANCE_REPORT.md) measured 321 ms for the 1,000-date readiness request. The two operations have different outputs and storage costs. Local times vary with system load and sample size. They do not establish a production SLA or predictive accuracy.

## Scope

One early test assumed the old planned-workspace count. An exact accessibility query also missed the lowercase recovery label. The new browser exercise initially left a shared fixture in light mode, affecting the next test. The updated exercise ends in Midnight Aurora. A subsequent server startup timed out during concurrent dev compilation. The unchanged isolated integration suite passed on retry in 272.79 s, including shutdown checks. No production permissions, live providers, personal historical records, forecasts, causal effects or behavioral outcomes were evaluated.
