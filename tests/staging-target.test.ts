import assert from "node:assert/strict";
import { test } from "node:test";
import { verifyStagingTarget } from "../src/lib/staging-target";

test("Neon staging requires a pinned Singapore runtime pair and scoped transactions", () => {
  const host = "ep-example-123.c-1.ap-southeast-1.aws.neon.tech";
  const base = "postgresql://routineos_runtime:" + "x".repeat(48) + "@";
  const suffix =
    ":5432/neondb?sslmode=require&sslaccept=strict&connection_limit=1";
  const env = {
    ROUTINEOS_STAGING_PROJECT_REF: "a".repeat(20),
    ROUTINEOS_PRODUCTION_PROJECT_REF: "b".repeat(20),
    ROUTINEOS_NEON_STAGING_HOST: host,
    ROUTINEOS_ENV: "staging",
    VERCEL_ENV: "preview",
    ROUTINEOS_SCOPED_DB: "1",
    DIRECT_URL: base + host + suffix,
    DATABASE_URL:
      base + host.replace(".", "-pooler.") + suffix + "&pgbouncer=true",
  };
  assert.doesNotThrow(() => verifyStagingTarget(env));
  for (const override of [
    { VERCEL_ENV: "production" },
    { ROUTINEOS_SCOPED_DB: "0" },
    { ROUTINEOS_ENV: "production" },
    { ROUTINEOS_NEON_STAGING_HOST: undefined },
    { ROUTINEOS_PRODUCTION_PROJECT_REF: env.ROUTINEOS_STAGING_PROJECT_REF },
    { DIRECT_URL: env.DATABASE_URL },
    { DATABASE_URL: env.DIRECT_URL },
    { DATABASE_URL: env.DATABASE_URL + "&host=localhost" },
    {
      DATABASE_URL: env.DATABASE_URL.replace("strict", "accept_invalid_certs"),
    },
    { DIRECT_URL: env.DIRECT_URL.replace("routineos_runtime", "neondb_owner") },
    { DIRECT_URL: env.DIRECT_URL.replace("example", "other") },
    { DIRECT_URL: env.DIRECT_URL + "&sslmode=disable" },
    { DIRECT_URL: undefined },
  ]) {
    assert.throws(() => verifyStagingTarget({ ...env, ...override }));
  }
});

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
