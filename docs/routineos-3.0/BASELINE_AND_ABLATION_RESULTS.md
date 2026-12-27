# Baseline and component comparisons

No user was assigned to a treatment. B0–B4 are evaluation configurations. Only tasks with comparable inputs and defined outcomes admit numerical comparisons.

|Configuration|Observed evidence|Excluded inference|
|---|---|---|
|B0 manual tracking|Original proposed allocations checked against the same post-disruption budgets. Four open fixtures valid. All four constrained and four impossible originals have violations.|A synthetic original is a proxy for a submitted plan. No estimate of human planning skill.|
|B1 fixed rules|Priority-first scheduler found validated candidates in eight feasible fixtures. Four impossible cases were rejected.|No measured adherence improvement.|
|B2 statistical forecasts|[18 daily series/horizons](FINAL_ML_EVALUATION.md), six weekly families and seven suffix checks. Zero candidate promotions.|Personalized model advantage NOT YET EVALUABLE.|
|B3 simulation and search|Same inputs, protected time, deadlines and validation. Search comparisons restricted to six tasks.|Plan execution and real recovery NOT YET EVALUABLE.|
|B4 approved experiment and memory feedback|Consent off, stale evidence and source mismatch exclude context. Confirmed permitted records can be retrieved.|Incremental behavioral effect NOT YET EVALUABLE.|

## Recovery allocation ablation

Run python -B benchmark_optimization.py inside intelligence-service. Each synthetic case reserves rest, personal and fixed minutes and removes 60 minutes on day one. Compare the same priority objective. O0 is the original, O1 priority-first, O2 bounded search. Scores sum scheduled priorities. Coverage counts tasks scheduled by deadline. Latencies are medians of nine calls in milliseconds. Dashes mean no candidate or no search. [Detailed measurements](rc1/optimization.json).

|Tasks|Load|Original violations|O1 priority / covered|O2 priority / covered|Greedy ms|Search ms|Recovery ms|Result|
|---:|---|---:|---|---|---:|---:|---:|---|
|6|open|0|16 / 6|16 / 6|0.0592|8.2268|8.7788|FEASIBLE|
|6|constrained|1|10 / 4|11 / 5|0.0803|2.5293|2.2413|FEASIBLE|
|6|impossible|3|—|—|0.0324|0.0314|0.0154|INFEASIBLE|
|10|open|0|30 / 10|—|0.1033|—|0.6704|FEASIBLE|
|10|constrained|1|17 / 6|—|0.0952|—|0.6026|FEASIBLE|
|10|impossible|3|—|—|0.0661|—|0.0164|INFEASIBLE|
|25|open|0|69 / 22|—|0.4401|—|2.5543|FEASIBLE|
|25|constrained|1|49 / 13|—|0.6269|—|2.1511|FEASIBLE|
|25|impossible|3|—|—|0.3491|—|0.0497|INFEASIBLE|
|50|open|0|127 / 39|—|1.4123|—|7.0519|FEASIBLE|
|50|constrained|1|64 / 14|—|2.0326|—|6.7048|FEASIBLE|
|50|impossible|3|—|—|1.1592|—|0.0577|INFEASIBLE|

Independently check the [three-task control](../../intelligence-service/tests/test_optimization.py). With 60 usable minutes, the feasible subsets have priority sums 0, 4, 4, 5 and 8. The solver finds the two 30-minute tasks worth 8 versus greedy’s single 60-minute task worth 5. This is a small exact example. A bounded or timed-out search offers no general optimality guarantee.

Simulation tests repeat seeded samples, vary the seed, check budget arithmetic and perturbations, and abstain when inputs are insufficient. Removing consent changes eligible context. Removing practical or assessment evidence leaves the lecture-only objective undemonstrated. These are functional ablations. Longitudinal improvement would require the [prospective protocol](PROSPECTIVE_VALIDATION_PLAN.md).
