# Simulation architecture · Phase 6

M12 maintains a daily ledger. M07 runs alternatives against a common observation cutoff. An explicit action in [Simulation Studio](../../src/app/simulation/page.tsx) sends up to three proposals to the [application route](../../src/app/api/intelligence/simulation/route.ts). A local preview shows only draft totals before a run. The Command Center link opens an editor without computing or applying anything.

1. The [server adapter](../../src/lib/simulation.ts) establishes the session owner and synthetic or user-entered class. It uses the Phase 3 projection with up to 1,100 UTC dates and a separate query for duration commitments in selected plans. It leaves out proposal names, raw identifiers and task descriptions from the computation request.
2. The [private worker](../../intelligence-service/main.py) authenticates the internal caller. Strict validation precedes [budgeting](../../intelligence-service/app/simulation.py). The Phase 5 quality masks, study rows, weekly goal calculation and daily reference rule remain authoritative. No training, model selection or forecast issue occurs.
3. The [experiment runner](../../intelligence-service/app/experiments.py) calculates base, perturbation, disruption and optional sampling per draft. It operates sequentially in memory. No provider, background job, database credential or schedule writer is required by the worker.
4. Next.js checks the owner digest, cutoff, source class, version, per-day accounting, ordered results, forecast dates, rate, deadline and sampling parameters. It takes the per-owner database lock and rereads the projection before publishing or saving. A changed projection requires another run.
5. Only explicit save or delete operations write to the scenario table. No simulated activity becomes training data, actual activity, a task, a goal or a plan.

## Local operation

Use an isolated copy with installed dependencies and no environment files. Set ROUTINEOS_PYTHON to the existing virtual environment interpreter. Run `npm run dev:isolated -- --intelligence` with free local PORT and ROUTINEOS_COMPUTE_PORT values. The launcher provisions the isolated database and starts the private worker. Keep the existing cloud guards in place. A demo login creates a synthetic workspace. The Studio can run a proposed target and rate on empty history.

See the [data contract](SCENARIO_DATA_CONTRACT.md), [API](SIMULATION_API_CONTRACT.md), [evaluation](PHASE_6_EVALUATION_REPORT.md) and [handoff](PHASE_7_HANDOFF.md).
