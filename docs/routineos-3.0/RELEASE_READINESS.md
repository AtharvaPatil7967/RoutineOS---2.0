# RoutineOS 3.0.0-rc.1 · release decision

|Dimension|Status|Decision evidence|
|---|---|---|
|Local engineering|COMPLETE for the tested Windows environment|Production build, isolated rehearsal, module and regression checks passed.|
|Research validation|PARTIAL · synthetic only|Reproducible fixture results. Historical and prospective personal outcomes are untested.|
|Deployment readiness|PREPARATION COMPLETE · execution blocked|Manual workflow and local container configuration prepared. Docker runtime, hosted connectivity, current advisory audit and remote rehearsal pending.|
|Production release|BLOCKED|Critical Supabase grant finding remains unresolved. Separate owner authorization required.|

Freeze the source archive and matching SHA-256 sidecar in scratch/releases. Use its manifest, not Git HEAD, to identify the exact working-tree files. The archive excludes personal workbooks, databases, secrets, logs and historical administrative import/export scripts. The declared configuration template holds placeholders only. Do not publish any artifact automatically.

Allow only reviewed fixes with repeated evidence. No public deployment, paid provisioning, Git tag, push or automatic follow-on development. Follow the [security checklist](PRODUCTION_SECURITY_RELEASE_GATE.md) and [live register](LIVE_INTEGRATION_ACCEPTANCE.md).
