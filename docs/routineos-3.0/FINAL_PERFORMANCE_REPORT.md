# RC1 performance · synthetic production-mode rehearsal

Windows 11 Home, Intel Core i5-12500H, 16,858,320,896 bytes physical memory, about 4.58 GB free memory and 107 GB free disk at preflight. Node 22.19.0, Next 16.4.6, Python 3.11.0, PostgreSQL 18.6. One laptop with other local processes. No dedicated benchmark host. The production build took 46.97 s. First HTTP auth response at 905 ms after application spawn. Mobile dashboard navigation to heading 571 ms.

Each sample below times through receipt of response headers for successful instrumented HTTP calls. First means first recorded success in that workflow. Warm denotes remaining requests in the process. The workload varies by fixture size and action. A first call can benefit from earlier module use. These are descriptive first/warm measurements. A true cold OS cache, repeated process startup distribution and controlled concurrent loads were not measured. No endpoint reached 100 comparable samples for a reliable tail estimate. Maxima are reported directly. [Raw millisecond samples](rc1/benchmark.json).

|Endpoint and action|n|First ms|Warm median ms|All median ms|Max ms|
|---|---:|---:|---:|---:|---:|
|dashboard GET|11|97|10.5|11|97|
|intelligence/readiness POST|8|69|58|62.5|154|
|intelligence/simulation run|6|71|58|64.5|140|
|intelligence/forecast GET|10|73|89|87|160|
|intelligence/twin GET|11|50|29|31|122|
|intelligence/optimization generate|9|46|23.5|24|46|
|intelligence/experiments evaluate|7|17|20|18|69|
|intelligence/memory context|13|8|11.5|9|20|
|intelligence/memory graph|8|11|15|14.5|21|
|intelligence/learning GET|28|14|13|13|36|
|intelligence/life timeline|19|20|21|20|54|
|intelligence/life journal|15|11|10.5|11|17|
|intelligence/life review|16|43|45|44.5|116|
|integrations import|2|14|9|11.5|14|
|integrations routine|2|15|7|11|15|

The integrations routine pair is a new write and an idempotent repeat. The two calendar imports are different one-event inserts. Full-response Copilot pairs measured 24.3 / 16.0 ms for replay and 186.8 / 185.7 ms for a five-tool workflow. The populated multi-tool case took 225.55 ms. Mock-provider timings do not project live latency.

At 1,000 synthetic routines, Twin took 124 ms, forecast 161 ms and simulation 142 ms. At 1,000 added graph nodes, traversal took 20.27 ms, context 20.79 ms and render 188.84 ms with 18.94 MiB reported heap. Learning retrieval over 202 objectives averaged 30.67 ms. With 2,010 events the timeline took 46.88 ms, replay 15.02 ms, journal 17.67 ms, weekly strategy 83.3 ms and monthly strategy 100.82 ms.

The main Next process used 63.77 CPU seconds and peaked at 226,705,408 working-set bytes. This excludes the worker, database, browser and build processes. The database measured 13,170,367 bytes. The separate local clone and restore took 576 and 474 ms. Plan disk space for additional copies, WAL, dependencies and build output. No production capacity or multi-tenant service-level objective follows from this sample.
