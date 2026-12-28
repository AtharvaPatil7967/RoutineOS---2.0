import { execFileSync } from "node:child_process";
import { readFileSync, readdirSync } from "node:fs";
import "./profile.mjs";
const run = (args, input) =>
  execFileSync(
    process.execPath,
    ["node_modules/prisma/build/index.js", "db", ...args],
    { input, stdio: ["pipe", "ignore", "ignore"] },
  );
try {
  run(["push", "--skip-generate"]);
  const root = "prisma/upgrades/";
  const files = readdirSync(root)
    .filter((name) => /^3\.[0-9]-.*local\.sql$/.test(name))
    .sort();
  if (files.length !== 10) throw Error();
  run(
    ["execute", "--schema", "prisma/schema.prisma", "--stdin"],
    [
      "BEGIN;",
      ...files.map((name) => readFileSync(root + name, "utf8")),
      "COMMIT;",
    ].join("\n"),
  );
} catch {
  console.error(
    "Local schema initialization failed. Inspect volume state before retrying.",
  );
  process.exitCode = 1;
}
