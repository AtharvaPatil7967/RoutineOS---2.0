import { spawn, execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { resolve } from "node:path";
import { LocalPostgres, stopChild, waitForChild } from "./local-processes.mjs";
import { startCompute } from "./compute-local.mjs";

const intelligence = process.argv.includes("--intelligence");
if (
  intelligence &&
  ["", ".local", ".development", ".development.local"].some((s) =>
    existsSync(".env" + s),
  )
)
  throw Error(
    "Run the intelligence preview from a clean copy without dotenv files.",
  );
const root = resolve(
  intelligence ? "scratch/local-intelligence" : "scratch/local-workspace",
);
mkdirSync(root, { recursive: true });
const keyFile = resolve(root, "local-keys.json");
if (!existsSync(keyFile)) {
  writeFileSync(
    keyFile,
    JSON.stringify({
      database: randomBytes(32).toString("hex"),
      signing: randomBytes(32).toString("hex"),
    }),
    { flag: "wx", mode: 0o600 },
  );
}
const keys = JSON.parse(readFileSync(keyFile, "utf8"));
const probe = createServer();
await new Promise((resolve, reject) =>
  probe.once("error", reject).listen(0, "127.0.0.1", resolve),
);
const port = probe.address().port;
await new Promise((resolve) => probe.close(resolve));
const databaseDir = resolve(root, "data");
const postgres = new LocalPostgres({
  databaseDir,
  user: "routineos_local",
  password: keys.database,
  port,
  authMethod: "scram-sha-256",
  persistent: true,
  postgresFlags: ["-h", "127.0.0.1"],
  initdbFlags: ["--encoding=UTF8"],
  onLog: () => {},
  onError: () => {},
});
const url =
  "postgresql://routineos_local:" +
  keys.database +
  "@127.0.0.1:" +
  port +
  "/postgres";
const env = {
  ...process.env,
  DATABASE_URL: url,
  DIRECT_URL: url,
  JWT_SECRET: keys.signing,
  ROUTINEOS_ISOLATED_DEMO: "1",
  OPENAI_API_KEY: process.env.OPENAI_API_KEY || "",
  GEMINI_API_KEY: process.env.GEMINI_API_KEY || "",
};
if (
  new URL(env.DATABASE_URL).hostname !== "127.0.0.1" ||
  env.DIRECT_URL !== env.DATABASE_URL
) {
  throw new Error(
    "The isolated launcher requires matching loopback database URLs.",
  );
}
let child, compute;
try {
  if (!existsSync(resolve(databaseDir, "PG_VERSION")))
    await postgres.initialise();
  await postgres.start();
  execFileSync(
    process.execPath,
    ["node_modules/prisma/build/index.js", "db", "push", "--skip-generate"],
    { env, stdio: "inherit" },
  );
  if (intelligence) {
    env.OPENAI_API_KEY = env.GEMINI_API_KEY = "";
    const db = postgres.getPgClient("postgres", "127.0.0.1");
    await db.connect();
    try {
      const {
        rows: [target],
      } = await db.query(
        "SELECT current_database() AS name, host(inet_server_addr()) AS host",
      );
      if (target.name !== "postgres" || target.host !== "127.0.0.1")
        throw Error("Wrong preview database");
      await db.query("BEGIN");
      await db.query(readFileSync("prisma/upgrades/3.0-local.sql", "utf8"));
      await db.query(readFileSync("prisma/upgrades/3.1-simulation-local.sql", "utf8"));
      await db.query(readFileSync("prisma/upgrades/3.2-optimization-local.sql", "utf8"));
      await db.query(readFileSync("prisma/upgrades/3.3-lab-local.sql", "utf8"));
      await db.query(readFileSync("prisma/upgrades/3.4-memory-local.sql", "utf8"));
      await db.query(readFileSync("prisma/upgrades/3.5-learning-local.sql", "utf8"));
      await db.query(readFileSync("prisma/upgrades/3.6-life-local.sql", "utf8"));
      await db.query(readFileSync("prisma/upgrades/3.7-copilot-local.sql", "utf8"));
      await db.query(readFileSync("prisma/upgrades/3.8-integrations-local.sql", "utf8"));
      await db.query(readFileSync("prisma/upgrades/3.9-history-local.sql", "utf8"));
      await db.query("COMMIT");
    } finally {
      await db.end();
    }
    compute = await startCompute(
      env,
      Number(process.env.ROUTINEOS_COMPUTE_PORT || 41840),
    );
  }
  if (process.argv.includes("--check")) {
    const db = postgres.getPgClient("postgres", "127.0.0.1");
    await db.connect();
    try {
      await db.query(
        'SELECT "FocusSession"."notes" FROM "AIConversation", "Habit", "FocusSession", "RoutineTemplate", "GoalRevision" LIMIT 0',
      );
      console.log("Isolated development schema verified.");
    } finally {
      await db.end();
    }
  } else {
    child = spawn(
      process.execPath,
      [
        "node_modules/next/dist/bin/next",
        "dev",
        "-H",
        "127.0.0.1",
        "-p",
        process.env.PORT || "3000",
      ],
      { env, stdio: "inherit", windowsHide: true },
    );
    const stop = () => {
      void stopChild(child, { tree: true }).catch(() => {
        process.exitCode = 1;
      });
    };
    process.once("SIGINT", stop);
    process.once("SIGTERM", stop);
    const result = await waitForChild(child);
    process.removeListener("SIGINT", stop);
    process.removeListener("SIGTERM", stop);
    process.exitCode = result ?? 0;
  }
} finally {
  try {
    await stopChild(child, { tree: true });
  } finally {
    try {
      await compute?.stop();
    } finally {
      await postgres.stop();
    }
  }
}
