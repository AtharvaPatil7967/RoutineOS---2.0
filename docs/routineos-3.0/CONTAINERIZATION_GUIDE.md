# Local container rehearsal · prepared, runtime blocked

[Compose](../../compose.yaml) passed docker compose config --quiet with Compose 5.8.1. Docker CLI 29.10.2 was present. The local Docker Desktop Linux engine pipe was unavailable. No pull, Dockerfile build or container startup ran. Configuration parsing alone cannot verify installed system libraries, file mounts or connectivity.

The [web image](../../deploy/Dockerfile.web) uses Node 22.19.0, clean npm installation, Prisma generation, separate migration and production targets and a non-root runtime. The [worker](../../deploy/Dockerfile.worker) builds a wheel directory from pinned dependencies and runs as UID 1000 with a read-only root. Its Python 3.11.14 patch differs from local 3.11.0 and needs runtime verification. Base version tags are pinned. Record audited image digests before a hosted build.

The database owns a shared internal network namespace. Worker, schema job and web join it, preserving loopback-only Host and database checks. The only published mapping is host 127.0.0.1 port 41890 to the web process. DB 5432 and compute 41840 stay on namespace loopback. A named volume holds local PostgreSQL 18.6. Admin credentials mount only into the database. A bootstrap script creates a non-superuser application owner. The schema job applies the fresh Prisma shape and 3.0–3.8 inside this synthetic profile. This job must never target existing personal or hosted data.

## Future rehearsal on an approved machine

1. Use an extracted RC in a private directory. Ensure only the operator and Docker engine can read scratch. Run node deploy/secrets.mjs once. It fails on an existing key directory. The parent is private on Unix and files are readable by mapped service UIDs. Check Windows ACLs and bind-mount access separately. Never commit or print these files.
2. Run docker compose config --quiet. Once image acquisition and execution are authorized, run docker compose build, then docker compose up -d. Verify the migration job exited successfully and inspect health with docker compose ps -a. If permissions or networking fail, keep the stack isolated and diagnose the mount or namespace.
3. Check /api/health, ?probe=ready and ?probe=compute at the loopback mapping. Register a synthetic account. Demo login must be absent. Rehearse two-account isolation, worker restart, health recovery, backup and restore. Do not infer acceptance from a successful image build.
4. Run docker compose down to stop the stack and retain the volume. Keep matching secrets. Replacing database password files alone does not change initialized roles. Use a separate project and volume for a new rehearsal. No production proxy, ingress or deployment is included.
