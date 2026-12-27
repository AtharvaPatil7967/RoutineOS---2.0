import { randomBytes } from "node:crypto";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { validate } from "../deploy/config.mjs";
const key = () => randomBytes(32).toString("hex");
const url =
  "postgresql://routineos_local:" + key() + "@127.0.0.1:5432/postgres";
const fixture = {
  DATABASE_URL: url,
  DIRECT_URL: url,
  JWT_SECRET: key(),
  ROUTINEOS_COMPUTE_URL: "http://127.0.0.1:41840",
  ROUTINEOS_COMPUTE_TOKEN: key(),
};
validate(fixture);
for (const name of Object.keys(fixture))
  assert.throws(() => validate({ ...fixture, [name]: undefined }));
for (const bad of [
  { ROUTINEOS_COMPUTE_URL: "http://localhost.invalid:8080" },
  { ROUTINEOS_COMPUTE_URL: "http://127.0.0.1:99999" },
  { JWT_SECRET: "weak" },
  { JWT_SECRET: fixture.ROUTINEOS_COMPUTE_TOKEN },
  { AI_EXTERNAL_ENABLED: "1" },
  { VERCEL: "1" },
  { ROUTINEOS_ISOLATED_DEMO: "1" },
  { DATABASE_URL: "bad", DIRECT_URL: "bad" },
])
  assert.throws(() => validate({ ...fixture, ...bad }));
const lock = JSON.parse(readFileSync("package-lock.json", "utf8"));
for (const [name, dep] of Object.entries(lock.packages)) {
  if (name)
    assert.ok(
      dep.integrity && dep.resolved.startsWith("https://"),
      "Check lock entry: " + name,
    );
}
const requirements = readFileSync(
  "intelligence-service/requirements.txt",
  "utf8",
)
  .trim()
  .split(/\r?\n/);
assert.ok(
  requirements.every((line) => /^[\w.-]+==\d+\.\d+(?:\.\d+)?$/.test(line)),
);
console.log(
  "Local configuration, dependency pins and lock integrity metadata passed",
);
