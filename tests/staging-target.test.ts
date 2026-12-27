import assert from "node:assert/strict";
import { test } from "node:test";
import { verifyStagingTarget } from "../src/lib/staging-target";

test("staging accepts matching Supabase URLs and refuses production, missing or unknown targets", () => {
  const staging = "a".repeat(20);
  const production = "b".repeat(20);
  const env = {
    ROUTINEOS_STAGING_PROJECT_REF: staging,
    ROUTINEOS_PRODUCTION_PROJECT_REF: production,
    DATABASE_URL:
      "postgresql://prisma." +
      staging +
      "@aws-0-test.pooler.supabase.com:6543/postgres",
    DIRECT_URL:
      "postgresql://prisma@db." + staging + ".supabase.co:5432/postgres",
  };
  assert.doesNotThrow(() => verifyStagingTarget(env));
  assert.throws(
    () =>
      verifyStagingTarget({
        ...env,
        DIRECT_URL: env.DIRECT_URL.replace(staging, production),
      }),
    /DIRECT_URL/,
  );
  assert.throws(
    () =>
      verifyStagingTarget({
        ...env,
        DATABASE_URL: "postgresql://prisma@localhost/postgres",
      }),
    /DATABASE_URL/,
  );
  assert.throws(
    () => verifyStagingTarget({ ...env, DATABASE_URL: undefined }),
    /DATABASE_URL/,
  );
  assert.throws(
    () =>
      verifyStagingTarget({
        ...env,
        ROUTINEOS_PRODUCTION_PROJECT_REF: staging,
      }),
    /distinct/,
  );
});
