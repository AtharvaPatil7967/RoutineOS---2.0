# M11 and M14 · engineering evaluation

The synthetic account started empty with collection and planning off. Expectations were specified directly in the test fixtures. The dates in integration tests are relative to the UTC execution day. The clock-independent unit fixture uses 27 February 2026.

| Case | Expected and observed |
|---|---|
| Lecture only | 135 recorded minutes, zero demonstrated objectives |
| Linked focus | Duplicate link rejected. Source edit removes the copied 15 minutes |
| Graph | Dependent objective blocked, reverse dependency rejected, semantic link leaves availability unchanged |
| Objective scoring | 2 correct out of 3 scored questions despite two extra self-ratings. One correct and one blank gives 50% |
| Missing evidence | Blank-only and manual-only attempts have null objective scores |
| History | Two comparable scores of 0 and 100 are four days apart. An unrelated version and withdrawn score are excluded |
| Correction | Withdrawing the first 50% trial submission exposes the next 100% observation. The stored primary outcome stays fixed |
| Revision | Replacing a live trial key is rejected. A new version after cancellation requires fresh evidence |
| Practice | A user-verified artifact brings the count to two. Withdrawing it returns the count to one |
| Review | Full advances 27 February to 2 March. Partial backs up, Again resets, missed retains step, overrides persist and stale version fails |
| Plan | Preview writes no daily plan. Changed evidence rejects approval. Fresh approval and guarded restoration return to the empty plan |
| Privacy | Other-account reads and writes are isolated. Role-level owner checks hide records. Synthetic observations remain tagged and both controls remain off |

The harness moved an approved synthetic schedule to the observation date to avoid a dependency on remaining minutes late in the day. It also verifies the server rejects editing a running trial. Manual counts cannot override a linked score.

Application checks comprise 59 Node tests including 12 new test cases (one is a benchmark), 23 study-input checks and 30 duration checks. Python ran 84 tests. Browser runs and database assertions are separate. See [execution](PHASE_10_EXECUTION_REPORT.md) and [visual evidence](PHASE_10_VISUAL_ACCEPTANCE.md). No inference about personal learning, memory decay or intervention effectiveness follows from these checks.
