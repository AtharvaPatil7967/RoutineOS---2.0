// Local only. Receive the authenticated pg_dump custom archive via binary stdin.
import { LocalPostgres } from "../scripts/local-processes.mjs";
import { createServer } from "node:net";
import { randomBytes } from "node:crypto";
import { readFileSync, writeFileSync, unlinkSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import assert from "node:assert/strict";
const archive = readFileSync(0);
assert.equal(archive.subarray(0, 5).toString(), "PGDMP");
const restore = resolve(process.argv[2]);
const env = Object.fromEntries(
  Object.entries(process.env).filter(([name]) =>
    /^(Path|SystemRoot|TEMP|TMP|WINDIR)$/i.test(name),
  ),
);
const toc = spawnSync(restore, ["--list"], {
  env,
  input: archive,
  encoding: "utf8",
  windowsHide: true,
});
assert.equal(toc.status, 0);
const entries = toc.stdout
  .split(/\r?\n/)
  .filter((x) => !x.startsWith(";") && x.trim());
assert.equal(entries.filter((x) => x.includes(" TABLE DATA ")).length, 24);
const selected = entries.filter(
  (x) =>
    !/ DEFAULT ACL public .* (postgres|supabase_admin)\s*$| SCHEMA - public | (COMMENT|ACL) - SCHEMA public /.test(
      x,
    ),
);
assert(!selected.some((x) => /supabase_admin| pg_database_owner/.test(x)));
const s = createServer();
await new Promise((r) => s.listen(0, "127.0.0.1", r));
const port = s.address().port;
await new Promise((r) => s.close(r));
const password = randomBytes(32).toString("hex"),
  databaseDir = mkdtempSync(join(tmpdir(), "routineos-test-"));
const pg = new LocalPostgres({
  user: "postgres",
  password,
  port,
  databaseDir,
  persistent: false,
  initdbFlags: ["--encoding=UTF8"],
  postgresFlags: ["-h", "127.0.0.1"],
  onLog: () => {},
  onError: () => {},
});
const file = (n) =>
  readFileSync(new URL("../deploy/" + n, import.meta.url), "utf8");
let db;
const total = performance.now();
try {
  await pg.initialise();
  await pg.start();
  db = pg.getPgClient("postgres", "127.0.0.1");
  await db.connect();
  assert.equal(
    (await db.query("select host(inet_server_addr()) as ip")).rows[0].ip,
    "127.0.0.1",
  );
  await db.query(file("recovery-roles.sql"));
  const list = join(databaseDir, "restore.list");
  writeFileSync(list, selected.join("\n") + "\n", { flag: "wx" });
  const start = performance.now();
  const result = spawnSync(
    restore,
    [
      "--no-password",
      "--single-transaction",
      "--exit-on-error",
      "--use-list",
      list,
      "-h",
      "127.0.0.1",
      "-p",
      String(port),
      "-U",
      "postgres",
      "-d",
      "postgres",
    ],
    {
      input: archive,
      env: { ...env, PGPASSWORD: password },
      windowsHide: true,
    },
  );
  unlinkSync(list);
  if (result.status !== 0) {
    throw Error("pg_restore failed. Inspect local diagnostics securely.");
  }
  console.log(
    "restore ms",
    Math.round(performance.now() - start),
    "TOC included",
    selected.length,
    "excluded",
    entries.length - selected.length,
  );
  await db.query(file("recovery-check.sql"));
  await db.query(file("staging-verify.sql"));
  const tables = (
    await db.query(
      "select relname from pg_class where relnamespace='public'::regnamespace and relkind='r'",
    )
  ).rows;
  assert.equal(tables.length, 24);
  for (const { relname } of tables) {
    assert(/^[A-Za-z]+$/.test(relname));
    assert.equal(
      (await db.query('select 1 from public."' + relname + '" limit 1'))
        .rowCount,
      0,
    );
  }
  console.log(
    "PASS restored empty staging snapshot, integrity, grants, RLS and synthetic rollback. Total ms",
    Math.round(performance.now() - total),
  );
} finally {
  await db?.end();
  await pg.stop();
}
