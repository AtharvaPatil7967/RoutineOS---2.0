// Manual staging runner. Pass only the two restricted runtime URLs in memory.
import { PrismaClient } from "@prisma/client";
import { verifyStagingTarget } from "../src/lib/staging-target";
import { verifyScopedModels } from "./hosted-isolation.mjs";
import { verifyPoolContext } from "./staging-pooling.mjs";

export async function verifyNeonStaging(env: Record<string, string>) {
  if (!env.ROUTINEOS_NEON_STAGING_HOST) throw Error("Missing Neon endpoint");
  verifyStagingTarget(env);
  const client = (datasourceUrl: string) =>
    new PrismaClient({ datasourceUrl, log: [] });
  await verifyScopedModels(client(env.DIRECT_URL));
  await verifyScopedModels(client(env.DATABASE_URL));
  return verifyPoolContext(client(env.DATABASE_URL), "transaction");
}
