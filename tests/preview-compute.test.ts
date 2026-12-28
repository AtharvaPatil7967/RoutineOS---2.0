import assert from "node:assert/strict";
import { test } from "node:test";
import { checkPreview } from "../scripts/check-preview-compute";

const env = {
  VERCEL_ENV: "preview",
  VERCEL_GIT_COMMIT_REF: "develop",
  ROUTINEOS_ENV: "staging",
  ROUTINEOS_COMPUTE_MODE: "hosted",
  ROUTINEOS_COMPUTE_HOST: "routineos-intelligence-staging.onrender.com",
  ROUTINEOS_COMPUTE_URL: "https://routineos-intelligence-staging.onrender.com",
  ROUTINEOS_SCOPED_DB: "1",
};
const ready = { status: "ready", schemaVersion: "1", featureVersion: "1.0" };
const noop = () => {};

test("compute check skips production and unrelated previews without network", async () => {
  for (const changes of [
    { VERCEL_ENV: "production" },
    { VERCEL_GIT_COMMIT_REF: "other" },
  ]) {
    assert.equal(
      await checkPreview({ ...env, ...changes }, assert.fail, noop),
      "skipped",
    );
  }
});
test("compute check pins the staging destination and response version", async () => {
  await assert.rejects(
    checkPreview(
      { ...env, ROUTINEOS_COMPUTE_HOST: "example.org" },
      assert.fail,
      noop,
    ),
    /configuration/,
  );
  await assert.rejects(
    checkPreview(env, () => ({ ...ready, featureVersion: "2" }), noop),
    /version/,
  );
});
test("worker wakeup retries are bounded and omit upstream errors", async () => {
  const pauses: number[] = [];
  const fail = () => {
    throw Error("private detail");
  };
  await assert.rejects(
    checkPreview(env, fail, (ms: number) => pauses.push(ms)),
    /^Error: Worker unavailable after bounded retries$/,
  );
  assert.deepEqual(pauses, [8000, 16000, 24000]);
  let calls = 0;
  assert.equal(
    await checkPreview(env, () => (++calls === 1 ? fail() : ready), noop),
    "ready",
  );
});
