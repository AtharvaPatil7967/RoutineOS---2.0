import { Prisma, PrismaClient } from "@prisma/client";
import { cookies } from "next/headers";
import { TOKEN_COOKIE, verifyToken } from "./session";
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

const database =
  globalForPrisma.prisma ??
  new PrismaClient({
    // Route handlers report bounded errors without query arguments or connection details.
    log: [],
  });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = database;

const scoped = process.env.ROUTINEOS_SCOPED_DB === "1";

async function accountId() {
  const token = (await cookies()).get(TOKEN_COOKIE)?.value;
  const owner = token && verifyToken(token)?.userId;
  if (!owner) throw Error("Authentication required");
  return owner;
}

// Only login and registration may set this narrowly scoped lookup context.
export function withLogin<T>(
  email: string,
  run: (tx: Prisma.TransactionClient) => Promise<T>,
) {
  if (!scoped) return run(database);
  return database.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT set_config('routineos.login_email', ${email}, true)`;
    return run(tx);
  });
}

function scopedClient() {
  const client = database.$extends({
    query: {
      $allModels: {
        async $allOperations({ query, args }) {
          const id = await accountId();
          const [, value] = await database.$transaction([
            database.$queryRaw`SELECT set_config('routineos.owner_id', ${id}, true)`,
            query(args),
          ]);
          return value;
        },
      },
    },
  });
  // Interactive callbacks use the raw transaction with context installed once.
  // Never open an independent transaction inside a callback.
  return new Proxy(client, {
    get(target, key, receiver) {
      if (key !== "$transaction") return Reflect.get(target, key, receiver);
      return async (
        run: (tx: Prisma.TransactionClient) => Promise<unknown>,
        options?: { isolationLevel?: Prisma.TransactionIsolationLevel },
      ) => {
        if (typeof run !== "function")
          throw Error("Use an interactive owner transaction");
        const id = await accountId();
        return database.$transaction(async (tx) => {
          await tx.$queryRaw`SELECT set_config('routineos.owner_id', ${id}, true)`;
          return run(tx);
        }, options);
      };
    },
  }) as unknown as PrismaClient;
}

export const prisma = scoped ? scopedClient() : database;

export default prisma;
