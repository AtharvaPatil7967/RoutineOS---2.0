import test from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { signToken, verifyToken } from "../src/lib/session";
import { computeConnection, computeRequest } from "../src/lib/computeTransport";

test("rotation invalidates earlier sessions and a fresh login works", () => {
  const before = process.env.JWT_SECRET;
  const user = { userId: "fixture", email: "fixture@example.invalid" };
  try {
    process.env.JWT_SECRET = randomBytes(48).toString("hex");
    const old = signToken(user);
    assert.deepEqual(verifyToken(old), user);
    process.env.JWT_SECRET = randomBytes(48).toString("hex");
    assert.equal(verifyToken(old), null);
    assert.deepEqual(verifyToken(signToken(user)), user);
  } finally {
    if (before === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = before;
  }
});

test("hosted compute is opt-in and pinned to one TLS origin", async () => {
  const prev = { ...process.env };
  const key = randomBytes(32).toString("hex");
  const host = "test-worker.onrender.com";
  const cfg = {
    NODE_ENV: "production" as const,
    VERCEL: "1",
    ROUTINEOS_COMPUTE_HOST: host,
    ROUTINEOS_SCOPED_DB: "1",
    ROUTINEOS_COMPUTE_URL: "https://" + host,
    ROUTINEOS_COMPUTE_TOKEN: key,
    ROUTINEOS_COMPUTE_MODE: "hosted",
  };
  assert.equal(computeConnection(cfg).base, "https://" + host);
  for (const url of [
    "http://" + host,
    "https://" + host + "/other",
    "https://other.onrender.com",
    "https://user@" + host,
    "http://127.0.0.1:41840",
  ]) {
    assert.throws(() =>
      computeConnection({ ...cfg, ROUTINEOS_COMPUTE_URL: url }),
    );
  }
  for (const extra of [
    { ROUTINEOS_COMPUTE_MODE: "local" },
    { ROUTINEOS_SCOPED_DB: "0" },
    { JWT_SECRET: key },
    { NODE_TLS_REJECT_UNAUTHORIZED: "0" },
  ])
    assert.throws(() => computeConnection({ ...cfg, ...extra }));
  const original = globalThis.fetch;
  try {
    Object.assign(process.env, cfg);
    let calls = 0;
    globalThis.fetch = async (url, options) => {
      calls++;
      assert.equal(url, "https://" + host + "/internal/v1/readiness");
      assert.ok(
        new Headers(options?.headers).get("Authorization") === "Bearer " + key,
      );
      assert.equal(options?.redirect, "error");
      assert.equal(options?.cache, "no-store");
      assert.ok(options?.signal);
      return Response.json({ status: "ready" });
    };
    assert.deepEqual(await computeRequest("readiness"), { status: "ready" });
    await assert.rejects(computeRequest("../redirect"));
    await assert.rejects(computeRequest("features/build", "a".repeat(2000001)));
    assert.equal(calls, 1);
  } finally {
    globalThis.fetch = original;
    for (const k of Object.keys(cfg)) {
      if (prev[k] === undefined) delete process.env[k];
      else process.env[k] = prev[k];
    }
  }
});
