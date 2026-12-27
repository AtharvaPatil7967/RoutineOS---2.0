import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";

export async function verifyEndpoints(base) {
  assert.match(base, /^http:\/\/127\.0\.0\.1:\d+$/);
  const routes = readdirSync("src/app/api", { recursive: true })
    .map((p) => p.replaceAll("\\", "/"))
    .filter((p) => p.endsWith("/route.ts"));
  let methods = 0;
  for (const file of routes) {
    const path = file.slice(0, -9).replace("[id]", "synthetic-id");
    if (/^(health|auth\/(register|login|logout|demo))$/.test(path)) continue;
    const source = readFileSync("src/app/api/" + file, "utf8");
    const exports = [...source.matchAll(/export (?:(?:async )?function|const) (GET|POST|PUT|PATCH|DELETE)\b/g)];
    assert.ok(exports.length, file);
    for (const [, method] of exports) {
      for (const cookie of ["", "routine_auth_token=invalid"]) {
        const res = await fetch(base + "/api/" + path, {
          method, redirect: "manual",
          headers: { cookie, "content-type": "application/json" },
          body: method === "GET" ? undefined : "{}",
        });
        await res.body?.cancel();
        assert.equal(res.status, 401, method + " " + path + " returned " + res.status);
      }
      methods++;
    }
  }
  const res = await fetch(base + "/api/history", {
    method: "POST", headers: { origin: "https://unrelated.invalid" },
  });
  assert.equal(res.status, 403);
  console.log("PASS anonymous and invalid sessions rejected on", methods, "methods plus cross-origin rejection");
}
