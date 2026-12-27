import { PrismaClient } from "@prisma/client";
import { verifyStagingTarget } from "./staging-target";

if (
  process.env.VERCEL_ENV === "preview" ||
  process.env.ROUTINEOS_ENV === "staging"
) {
  verifyStagingTarget(process.env);
}

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    // Route handlers report bounded errors without query arguments or connection details.
    log: [],
  });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;

export default prisma;
