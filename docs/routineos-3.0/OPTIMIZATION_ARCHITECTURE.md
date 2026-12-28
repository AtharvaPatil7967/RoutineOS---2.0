# Schedule optimization architecture · 7.0

M23 schedules whole tasks. M08 derives a new set of limits and remaining work after one reported disruption. Both paths use the same validation, comparison and decision lifecycle.

1. [My Day](../../src/app/planner/Optimizer.tsx) loads an authenticated date range. The Command Center opens the planner. A saved [Studio](../../src/app/simulation/page.tsx) link supplies a scenario ID and date range. None of these entry points generates or applies a plan.
2. The [Next.js adapter](../../src/lib/optimization.ts) reads scoped plans, checks, weekly goal revisions, observations and an optional saved scenario in a consistent transaction. It separates retained work from movable tasks. It uses the existing block keys, observed study conversion, UTC date helpers and Phase 6 snapshot validators.
3. The user sets priorities, dependencies, due dates, gross capacity, reserves, execution assumptions and an optional disruption. The server rereads the source revision and constructs a bounded problem. Only scheduling fields and opaque references are sent to [FastAPI](../../intelligence-service/main.py). Task labels, notes and raw history remain in Next.js.
4. The [Python engine](../../intelligence-service/app/optimization.py) detects contradictions, generates alternatives and audits each independently. The [app verifier](../../src/lib/optimizationContract.ts) checks identity, outputs, accounting and eligibility. The server validates the actual proposed planner writes before persisting a review packet.
5. A confirmed decision references the stored proposal and strategy. A serializable transaction rechecks the latest sources, task keys and current time, applies guarded writes and records the decision. The worker cannot write to PostgreSQL. No proposal modifies a routine, recorded study, goal, historical date or model registry.

## Local launch

Use the existing isolated Python interpreter in ROUTINEOS_PYTHON. From a clean project copy without dotenv files, generate the local Prisma client, set PORT to 41849 and ROUTINEOS_COMPUTE_PORT to 41850 and run `npm run dev:isolated -- --intelligence`. The launcher applies the local upgrades through 3.2. It does not provision cloud services. The worker has no live provider or database role.

See [data contract](OPTIMIZATION_DATA_CONTRACT.md), [constraints](CONSTRAINT_FRAMEWORK.md), [comparisons](MULTI_OBJECTIVE_OPTIMIZATION.md), [recovery](ADAPTIVE_RECOVERY_ENGINE.md) and [decisions](PLAN_PROPOSAL_LIFECYCLE.md).
