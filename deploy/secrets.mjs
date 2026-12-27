import { mkdirSync, writeFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
const path = "scratch/compose-rc1";
mkdirSync("scratch", { recursive: true });
mkdirSync(path, { mode: 0o700 });
for (const name of ["db_pass", "admin_pass", "worker", "signing"]) {
  writeFileSync(path + "/" + name, randomBytes(32).toString("hex"), {
    mode: 0o444,
    flag: "wx",
  });
}
console.log(
  "Local files created. Keep scratch private. Existing files are never overwritten.",
);
