# Local performance evidence

All numbers below use milliseconds on the local Windows host. The full run included concurrent local verification. Initial means the first successful observed request in that workflow. Warm is the upper median of subsequent successful calls, including varied synthetic fixtures. Timing ends at HTTP response headers unless specified. Do not interpret these as controlled cold-cache measurements or service guarantees.

|Workflow|Initial|Warm|Sample detail|
|---|---:|---:|---|
|Next production startup to auth response|27440|919|Two fresh process launches under different loads. Second from focused rerun|
|Command Center API|103|10|11 requests. Mobile navigation to visible heading 714|
|Twin|68|30|11 reads|
|Forecast|79|85|10 reads|
|Simulation run|75|55|6 runs|
|Optimization generation|41|26|9 generations|
|Experiment evaluation|18|20|7 evaluations|
|Graph traversal API|12|17|8 calls|
|Learning reads|18|12|28 calls|
|Timeline|20|21|19 calls|
|Strategy review|40|49|16 calls|
|Copilot replay|55.5|32.5|Paired full responses, sparse fixture|
|Copilot five-tool workflow|276.9|201.0|Paired full responses, sparse fixture|
|Routine synchronization|21|8|Initial insert then idempotent retry|
|One-event import|14|11|Two distinct inserts|

With 1,000 synthetic routines, Twin took 122, forecast 150 and simulation 121. At 1,000 graph nodes the traversal measurement was 26.9, render 204.9 and browser heap 8.46 MiB. With 202 learning objectives, retrieval averaged 30.81. At 2,010 timeline events the timeline took 37.45, replay 13.26, weekly review 86.62 and monthly review 89.98. A populated five-tool Copilot turn took 194.56. No previous-phase speedup inferred.

PostgreSQL 18.6 cloned and restored 1,472 rows across 23 tables in 568 and 606 ms. Database size was 13,014,719 bytes on both sides. Budget space for source, copy, restored database and write-ahead logs. The smaller 108-row rerun took 530 and 347 ms. These are distinct workloads. The full main Next process consumed 64 CPU seconds and peaked at 212,811,776 working-set bytes. The focused run used 12.52 CPU seconds and 193,208,320 peak bytes. Browser heap for Copilot rendering was 11.24 MiB. These process readings exclude build workers, PostgreSQL, Python and browser processes. Aggregate laptop peak, battery, sustained multi-user load and other hardware remain unmeasured. No additional service stack or GPU is required.
