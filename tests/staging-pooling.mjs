// Manual staging check. Supply the restricted runtime password in memory.
import { PrismaClient } from "@prisma/client";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

export async function checkPool(runtime, caPath, mode) {
  assert(runtime && caPath);
  assert(["direct", "session", "transaction"].includes(mode));
  const direct = mode === "direct";
  const transaction = mode === "transaction";
  const ref = "fdqazjrwknzwpfjhffwm";
  const host = direct
    ? "db." + ref + ".supabase.co"
    : "aws-1-ap-south-1.pooler.supabase.com";
  const url = new URL(
    "postgresql://" + host + ":" + (transaction ? 6543 : 5432) + "/postgres",
  );
  url.username = direct ? "routineos_runtime" : "routineos_runtime." + ref;
  url.password = runtime;
  url.search = new URLSearchParams({
    sslmode: "require",
    sslaccept: "strict",
    sslcert: caPath,
    connection_limit: "2",
    connect_timeout: "15",
    pool_timeout: "20",
    ...(transaction ? { pgbouncer: "true" } : {}),
  }).toString();
  const p = new PrismaClient({ datasourceUrl: url.href, log: [] });
  return verifyPoolContext(p, mode);
}

export async function verifyPoolContext(p, mode) {
  const transaction = mode === "transaction";
  try {
    const start = Date.now();
    const probe = async (tx) => {
      const read = async () =>
        (
          await tx.$queryRawUnsafe(
            "SELECT pg_backend_pid() AS pid, current_user AS actor, nullif(current_setting('routineos.owner_id',true),'') AS owner, nullif(current_setting('routineos.login_email',true),'') AS email",
          )
        )[0];
      const before = await read();
      assert(
        before.actor === "routineos_runtime" &&
          before.owner === null &&
          before.email === null,
        "Unexpected role or leftover context",
      );
      const marker = randomUUID(),
        email = marker + "@example.invalid";
      await tx.$queryRawUnsafe(
        "SELECT set_config('routineos.owner_id',$1,true), set_config('routineos.login_email',$2,true)",
        marker,
        email,
      );
      const after = await read();
      assert(
        after.pid === before.pid &&
          after.owner === marker &&
          after.email === email,
        "Context mismatch",
      );
      return before.pid;
    };
    await p.$connect();
    const jobs = await Promise.all(
      Array.from({ length: 12 }, () =>
        p.$transaction(probe, { maxWait: 20000, timeout: 10000 }),
      ),
    );
    const backends = new Set(jobs).size;
    assert(backends < jobs.length, "Backend reuse was not observed");
    if (!transaction) assert(backends <= 2);
    return {
      mode,
      transactions: jobs.length,
      backends,
      elapsedMs: Date.now() - start,
    };
  } catch (e) {
    const reason = /authentication failed/i.test(e.message)
      ? "authentication rejected"
      : /certificate/i.test(e.message)
        ? "certificate failed"
        : "probe failed";
    throw Error(mode + " " + reason);
  } finally {
    await p.$disconnect();
  }
}
