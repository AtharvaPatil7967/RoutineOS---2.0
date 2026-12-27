# Repeatable verification

[Manual workflow](../../.github/workflows/verify-release.yml) has read-only repository access and no publication or deployment stage. It specifies a Linux runner, Node 22.19.0, Python 3.11.14 and installed Chrome. No repository secrets are required. Do not add production, personal or model keys. Dependency downloads, runner availability and any billable infrastructure require separate authorization. Remote CI and container builds were not run. The local Windows equivalent ran with the installed Python 3.11.0 environment.

Use [installation](../../README.md) in a clean release directory. The local release verification used npm ci --offline --ignore-scripts --no-audit --no-fund with a populated npm cache. A new machine needs registry access including the locked SheetJS package and Prisma binaries. Use an installed Chromium and set CHROME_PATH if automatic detection fails. Keep the Python executable path absolute.

```powershell
$env:DATABASE_URL='postgresql://unused@127.0.0.1:1/routineos_build'
$env:DIRECT_URL=$env:DATABASE_URL
$env:AI_EXTERNAL_ENABLED='0'
$env:NEXT_TELEMETRY_DISABLED='1'
node scripts/check-release.mjs
npm.cmd run lint
npm.cmd run build
npm.cmd run typecheck
npm.cmd test
node node_modules/tsx/dist/cli.mjs scripts/evaluate-routing.ts
Push-Location intelligence-service
& $env:ROUTINEOS_PYTHON -B -m unittest discover -s tests -v
& $env:ROUTINEOS_PYTHON -B benchmark_forecast.py
& $env:ROUTINEOS_PYTHON -B benchmark_optimization.py
Pop-Location
'PHASE3','PHASE2_UI','AURORA','TWIN','FORECAST','SIMULATION','OPTIMIZATION','LAB','MEMORY','LEARNING','LIFE','COPILOT','INTEGRATIONS' | ForEach-Object {
  Set-Item -Path ("Env:ROUTINEOS_" + $_) -Value '1'
}
npm.cmd run test:integration
& $env:ROUTINEOS_PYTHON -B scripts/package-release.py
```

Stop on nonzero exits. Use a clean, non-elevated runner with enough storage for screenshots. The suite creates its own credentials, disposable database and local provider fixture. No hosted endpoint is required. Validate artifact SHA-256 and compare the manifest at transfer. An unsigned digest detects changes only against a trusted reference. Any new artifact changes require a new reviewed freeze.
