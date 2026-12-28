"""Freeze an allowlisted local source release. Never recurse from the repository root."""
from hashlib import sha256
from pathlib import Path
from zipfile import ZipFile, ZipInfo
import json
import re

root = Path(__file__).resolve().parents[1]
release = "RoutineOS-3.0.0-phase15-dev"
docs = "docs/routineos-3.0/"
reports = "PHASE_15_IMPORT_CENTER PHASE_14_EXECUTION_REPORT FINAL_PROJECT_VISION FINAL_SYSTEM_ARCHITECTURE FINAL_MODULE_ACCEPTANCE_MATRIX RESEARCH_EVALUATION_REPORT BASELINE_AND_ABLATION_RESULTS FINAL_ML_EVALUATION FINAL_AGENTIC_AI_EVALUATION PROSPECTIVE_VALIDATION_PLAN DEPLOYMENT_ARCHITECTURE CONTAINERIZATION_GUIDE CI_CD_GUIDE DATABASE_MIGRATION_RELEASE_PLAN PRODUCTION_SECURITY_RELEASE_GATE OPERATIONS_RUNBOOK FINAL_PERFORMANCE_REPORT FINAL_VISUAL_ACCEPTANCE PRODUCT_DEMONSTRATION_GUIDE RELEASE_READINESS ROUTINEOS_3_0_FINAL_REPORT LIVE_INTEGRATION_ACCEPTANCE".split()
fixed = """.gitignore AGENTS.md README.md package.json package-lock.json tsconfig.json next.config.ts
eslint.config.mjs postcss.config.mjs .dockerignore .gitattributes compose.yaml
.github/workflows/verify-release.yml prisma/schema.prisma
deploy/config.mjs deploy/secrets.mjs deploy/profile.mjs deploy/bootstrap.mjs
deploy/staging-init.sql deploy/staging-verify.sql
deploy/recovery-roles.sql deploy/recovery-check.sql
scripts/staging-backup.ps1
deploy/init-role.sh deploy/local.env.example deploy/Dockerfile.web deploy/Dockerfile.worker
scripts/package-release.py scripts/check-release.mjs scripts/check-staging-target.ts scripts/evaluate-routing.ts scripts/scan-secrets.py
scripts/test-study-input.ts scripts/test-duration-calculations.ts scripts/local-processes.mjs
scripts/compute-local.mjs scripts/dev-isolated.mjs intelligence-service/requirements.txt
intelligence-service/tests/synthetic.csv""".split()
inputs = set(fixed + [docs + name + ".md" for name in reports])
patterns = """src/**/*.ts src/**/*.tsx src/**/*.json src/**/*.css src/app/favicon.ico
public/*.svg public/*.png public/*.webp public/aurora/*.webp public/offline.html public/sw.js
prisma/upgrades/*.sql tests/*.test.ts tests/*.mjs tests/roles-local.sql intelligence-service/*.py
intelligence-service/app/*.py intelligence-service/tests/test_*.py
docs/routineos-3.0/rc1/*.png docs/routineos-3.0/rc1/*.json""".split()
for pattern in patterns:
    inputs.update(p.relative_to(root).as_posix() for p in root.glob(pattern))
bad = re.compile(rb"-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY|(?:sk-[a-zA-Z0-9_-]{32,}|AIza[\w-]{35})|postgres(?:ql)?://[^:/\s]+:[^@/\s]{16,}@(?!127\.0\.0\.1|localhost)|eyJ[\w-]{20,}\.[\w-]{15,}\.[\w-]{15,}")
files = {}
for name in sorted(inputs):
    p = root / name
    if p.resolve() != p or not p.is_file() or re.search(r"(?i)(?:^|/)(?:\.env|backups/|private/)|\.(?:dump|bak|xlsx?|db|sqlite|pem|log)$", name):
        raise SystemExit("Unsafe or missing input " + name)
    raw = p.read_bytes()
    if p.suffix not in {".png", ".webp", ".ico"}:
        raw = raw.replace(b"\r\n", b"\n")
        if bad.search(raw):
            raise SystemExit("Review possible sensitive content in " + name)
    files[name] = raw
if not any(x.endswith("/routing.json") for x in files):
    raise SystemExit("Missing research evidence")
out = root / "scratch" / "releases"
if out.resolve() != out:
    raise SystemExit("Use a normal release directory")
out.mkdir(parents=True, exist_ok=True)
manifest = dict(release=release, migration="3.9", files={n: sha256(b).hexdigest() for n,b in files.items()})
files["manifest.json"] = (json.dumps(manifest, indent=2, sort_keys=True)+"\n").encode()
# Stored entries and fixed metadata make the artifact independent of zlib versions and mtimes.
archive = out / (release + ".zip")
with ZipFile(archive, "w") as z:
    for name, data in files.items():
        info = ZipInfo(name, (2026, 1, 1, 0, 0, 0))
        info.create_system = 3
        info.external_attr = 0o100644 << 16
        z.writestr(info, data)
with ZipFile(archive) as z:
    if z.testzip() or any(sha256(z.read(k)).hexdigest() != h for k,h in manifest["files"].items()):
        raise SystemExit("Archive integrity check failed")
digest = sha256(archive.read_bytes()).hexdigest()
archive.with_suffix(".sha256").write_bytes((digest+"  "+archive.name+"\n").encode())
print(release, len(inputs), "inputs", archive.stat().st_size, "bytes", digest)
