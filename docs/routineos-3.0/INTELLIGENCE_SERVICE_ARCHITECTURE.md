# Local intelligence service architecture

## Phase 5 · Local forecasts

The same loopback worker now serves [forecast and model operations](PREDICTIVE_API_CONTRACT.md). The [bounded session registry](MODEL_REGISTRY_SPECIFICATION.md) requires a single process. Restart clears temporary models and forecast history.

## Phase 4 · Private computation

The [Digital Twin operation](DIGITAL_TWIN_API_CONTRACT.md) shares the Phase 3 worker, loopback configuration, validation and owner boundary. Its transient report carries dimensions, temporal comparisons, relationships, chart series and evidence in one request. It does not use the readiness snapshot as input. [Architecture and lifecycle](DIGITAL_TWIN_ARCHITECTURE.md).

[Next.js](../../src/lib/intelligence.ts) owns authentication, authorization, source selection, keyed pseudonyms, response validation and PostgreSQL. [Python](../../intelligence-service/main.py) runs one stateless CPU worker with FastAPI, Pydantic, tzdata and Uvicorn. It receives only the batch and an internal bearer credential. No model, scheduler, GPU, second database or provider is needed. See the [flow](DATA_PIPELINE.md).

The [local preview wrapper](../../scripts/phase3-preview.ps1) copies only application inputs and installed Node dependencies into a dedicated, marked scratch directory, excludes dotenv files and starts a process with an allowlist of OS variables. It creates a separate local PostgreSQL workspace, generates the client, synchronizes the schema and applies the private-table upgrade transactionally after verifying the host and database. The normal isolated development command remains available without the worker. Use a fresh preview directory when removing source files because the copy is additive.

[Service management](../../scripts/compute-local.mjs) checks the chosen loopback port, generates a fresh random 32-byte secret and gives Python only runtime paths, port, token and parent-lifetime configuration. Python receives no database or provider variables. The supervisor probes readiness before launching Next.js. In the combined workflow a startup error fails that launch with a diagnostic. If a running compute service disappears, the application stays up. Stop the preview with Ctrl+C in its own terminal. Python watches its parent's pipe, allowing the launcher to await clean exit without scanning for processes.

The preview app uses port 41839, worker 41840 and an ephemeral private PostgreSQL port. Test runs additionally allocate their own ephemeral ports. Neither interface is a hosted deployment. See [Windows setup](../../intelligence-service/README.md), [API](INTELLIGENCE_API_CONTRACT.md), [security](PHASE_3_SECURITY_VERIFICATION.md) and [measurements](PHASE_3_PERFORMANCE_REPORT.md).

## Phase 6 extension

[Simulation API](SIMULATION_API_CONTRACT.md) adds one synchronous operation using the existing authentication and canonical projection. [Budgeting](TIME_BUDGET_ENGINE.md), [sampling](MONTE_CARLO_METHODOLOGY.md) and [sensitivity analysis](SENSITIVITY_ANALYSIS_FRAMEWORK.md) run within one worker. The Phase 6 preview uses 41847 and 41848. Only the application reads and writes local scenario storage.

## Phase 7 extension

[Optimization API](OPTIMIZATION_API_CONTRACT.md) adds the loopback /internal/v1/optimization/generate route with typed reduced inputs, bounded computation and independent feasibility checks. The Phase 7 demo runs on 41849 with the worker on 41850. No Python dependency or persistence service was added.

## Phase 8 · Personal Experiment Lab

The private 8.0 [assign and evaluate routes](EXPERIMENT_API_CONTRACT.md) share service authentication and bounded validation. app/lab.py operates on paired assignments and daily readings. app/experiments.py retains the Phase 6 simulation contract. No new storage client, ML model or worker daemon is required.

## Phase 9 · Memory and Knowledge

M10 requests the established private behavioral/profile computation only after an explicit 90-day Twin request. The [memory adapter](../../src/lib/memory.ts) verifies the normalized input fingerprint under its own transaction. Conflict checks and graph traversal run locally in the app. No raw graph or memory content, production credentials or new provider capability reaches Python.
