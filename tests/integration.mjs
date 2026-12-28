import assert from "node:assert/strict";
import { spawn, execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { mkdtempSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createServer, createConnection } from "node:net";
import { LocalPostgres, stopChild } from "../scripts/local-processes.mjs";
import { chromium } from "playwright-core";
import {
  runAcceptanceJourneys,
  verifyProviderControls,
} from "./local-acceptance.mjs";
import { auditScreens } from "./local-ui-audit.mjs";
import { startCompute } from "../scripts/compute-local.mjs";
import { verifyReadiness } from "./readiness.mjs";

async function port() {
  const srv = createServer();
  await new Promise((r) => srv.listen(0, "127.0.0.1", r));
  const n = srv.address().port;
  await new Promise((r) => srv.close(r));
  return n;
}
async function checkPortClosed(port) {
  await new Promise((resolve, reject) => {
    const socket = createConnection({ port, host: "127.0.0.1" });
    socket.once("error", (error) => {
      if (error.code === "ECONNREFUSED") resolve();
      else reject(error);
    });
    socket.once("connect", () => {
      socket.destroy();
      reject(new Error(`Isolated listener still open on port ${port}.`));
    });
  });
}
const pgPort = await port(),
  appPort = await port(),
  secret = randomBytes(32).toString("hex");
const databaseDir = mkdtempSync(join(tmpdir(), "routineos-test-")),
  pg = new LocalPostgres({
    user: "test",
    password: secret,
    port: pgPort,
    databaseDir,
    postgresFlags: ["-h", "127.0.0.1"],
    initdbFlags: ["--encoding=UTF8"],
    persistent: false,
    onLog: () => {},
    onError: () => {},
  });
const url =
  "postgresql://test:" + secret + "@127.0.0.1:" + pgPort + "/routineos_test";
const env = {
  ...process.env,
  DATABASE_URL: url,
  DIRECT_URL: url,
  JWT_SECRET: randomBytes(32).toString("hex"),
  OPENAI_API_KEY: "",
  GEMINI_API_KEY: "",
  NEXT_TELEMETRY_DISABLED: "1",
};
let server, browser, client, compute;
delete env.ROUTINEOS_COMPUTE_TOKEN;
delete env.ROUTINEOS_COMPUTE_URL;
let base = "http://127.0.0.1:" + appPort;
async function call(
  path,
  { method = "GET", body, cookie, expected = 200 } = {},
) {
  const started=performance.now()
  const r = await fetch(base + "/api/" + path, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(cookie ? { cookie } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if(process.env.ROUTINEOS_INTEGRATIONS==="1"&&r.ok)console.log("LAT",path.split("?")[0],body?.action??new URLSearchParams(path.split("?")[1]).get("view")??method,Math.round(performance.now()-started))
  if (r.status !== expected)
    assert.fail(
      method +
        " " +
        path +
        " " +
        (body?.action ?? "") +
        " expected " +
        expected +
        " received " +
        r.status +
        " " +
        (await r.text()).slice(0, 180),
    );
  return r;
}
try {
  console.log("Preparing isolated PostgreSQL");
  await pg.initialise();
  console.log("Starting PostgreSQL");
  await pg.start();
  console.log("PostgreSQL ready");
  const bootstrap = pg.getPgClient("postgres", "127.0.0.1");
  try {
    await bootstrap.connect();
    await bootstrap.query("CREATE DATABASE routineos_test");
  } finally {
    await bootstrap.end();
  }
  client = pg.getPgClient("routineos_test", "127.0.0.1");
  await client.connect();
  // Reproduce the legacy owner first, then split off migration privileges.
  await client.query(
    "CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS; CREATE ROLE routineos_app LOGIN PASSWORD '" +
      secret +
      "'; GRANT USAGE, CREATE ON SCHEMA public TO routineos_app;",
  );
  env.DATABASE_URL = env.DIRECT_URL = url.replace("test:", "routineos_app:");
  assert.equal(new URL(env.DATABASE_URL).hostname, "127.0.0.1");
  assert.equal(new URL(env.DIRECT_URL).port, String(pgPort));
  const legacyTables = [
    "User",
    "UserSettings",
    "DailyRoutine",
    "DailyPlan",
    "Goal",
  ];
  const legacySchema = join(databaseDir, "legacy.prisma");
  const schema = readFileSync("prisma/schema.prisma", "utf8")
    .replace(/\r\n/g, "\n")
    .split("model AIConversation {")[0].replace(/^  blockExternal +[^\n]+\n/m,"").replace(/^  interventions +Json\?\n/m,"")
    .replace(
      /^  (conversations|habits|sessions|templates|revisions|intelligence|scenarios|proposals|experiments|memoryControls|knowledgeNodes|lifeRecords|commitments|receipts|imports|original) +[^\n]+\n/gm,
      "",
    );
  writeFileSync(legacySchema, schema);
  execFileSync(
    process.execPath,
    [
      "node_modules/prisma/build/index.js",
      "db",
      "push",
      "--skip-generate",
      "--schema",
      legacySchema,
    ],
    { env, stdio: "pipe" },
  );
  const legacy = pg.getPgClient("routineos_test");
  await legacy.connect();
  try {
    await legacy.query(`
      INSERT INTO "User" (id,email,"passwordHash","updatedAt") VALUES ('legacy-owner','legacy@example.invalid','synthetic-placeholder',now());
      INSERT INTO "UserSettings" (id,"userId","updatedAt") VALUES ('legacy-setting','legacy-owner',now());
      INSERT INTO "DailyRoutine" (id,"userId",date,"studyHours","studyMinutes","workoutType","updatedAt") VALUES
        ('legacy-routine','legacy-owner','2025-09-16',1.5,90,'Leave',now());
      INSERT INTO "DailyPlan" (id,"userId",date,"updatedAt") VALUES ('legacy-plan','legacy-owner','2025-09-17',now());
      INSERT INTO "Goal" (id,"userId",type,period,"targetValue","updatedAt") VALUES ('legacy-goal','legacy-owner','STUDY_HOURS','WEEKLY',6,now());
    `);
    const capture = async () => {
      const rows = {};
      for (const table of legacyTables) {
        const result = await legacy.query(
          `SELECT to_jsonb(t) - 'interventions' - 'blockExternal' AS row FROM "${table}" t ORDER BY id`,
        );
        rows[table] = result.rows.map((row) => row.row);
      }
      return rows;
    };
    const snapshot = JSON.parse(JSON.stringify(await capture()));
    await legacy.query('DELETE FROM "User" WHERE id = $1', ["legacy-owner"]);
    await legacy.query("BEGIN");
    for (const table of legacyTables) {
      await legacy.query(
        `INSERT INTO "${table}" SELECT * FROM jsonb_populate_recordset(NULL::"${table}", $1::jsonb)`,
        [JSON.stringify(snapshot[table])],
      );
    }
    await legacy.query("COMMIT");
    assert.deepEqual(await capture(), snapshot);
    await legacy.query(`
      SET ROLE routineos_app;
      ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON TABLES TO authenticated;
      GRANT SELECT ON ALL TABLES IN SCHEMA public TO anon, authenticated, service_role;
      GRANT SELECT ("passwordHash") ON "User" TO anon;
      RESET ROLE;
    `);
    const protection = readFileSync(
      "prisma/upgrades/protect-existing-tables.sql",
      "utf8",
    );
    await legacy.query("BEGIN; SET LOCAL ROLE routineos_app;");
    await legacy.query(protection);
    const containment =
      await legacy.query(`SELECT to_regclass('public."AIConversation"') IS NULL AS absent,
      has_table_privilege('anon','public."User"','SELECT') AS original_grant`);
    assert.deepEqual(containment.rows[0], {
      absent: true,
      original_grant: false,
    });
    await legacy.query("ROLLBACK");

    const migrate = async (finish) => {
      await legacy.query(
        "BEGIN; SET LOCAL ROLE routineos_app; SET LOCAL search_path TO public;",
      );
      await legacy.query(readFileSync("prisma/upgrades/2.0.sql", "utf8"));
      await legacy.query(protection);
      await legacy.query(readFileSync("prisma/upgrades/2.1-local.sql", "utf8"));
      await legacy.query(readFileSync("prisma/upgrades/3.7-copilot-local.sql","utf8"));
      await legacy.query(readFileSync("prisma/upgrades/3.8-integrations-local.sql","utf8"));
      await legacy.query(readFileSync("prisma/upgrades/3.9-history-local.sql","utf8"));
      await legacy.query(finish);
      assert.equal((await legacy.query(`SELECT to_regclass('public."CalendarCommitment"') IS NULL AND to_regclass('public."SyncReceipt"') IS NULL AND to_regclass('public."HistoryImport"') IS NULL AS absent`)).rows[0].absent,finish==="ROLLBACK");
      assert.equal((await legacy.query(`SELECT count(*)::int AS n FROM information_schema.columns WHERE table_schema='public' AND (table_name='AIMessage' AND column_name IN ('requestKey','copilot') OR table_name='UserSettings' AND column_name IN ('interventions','blockExternal'))`)).rows[0].n,finish==="ROLLBACK"?0:4);
    };
    await migrate("ROLLBACK");
    const rolledBack =
      await legacy.query(`SELECT to_regclass('public."AIConversation"') IS NULL AS absent,
      has_table_privilege('anon','public."User"','SELECT') AS original_grant`);
    assert.deepEqual(rolledBack.rows[0], {
      absent: true,
      original_grant: true,
    });
    // Exercise transaction failure before retrying on the disposable database.
    await legacy.query("BEGIN; SET LOCAL ROLE routineos_app");
    try {
      await legacy.query(readFileSync("prisma/upgrades/3.9-history-local.sql", "utf8"));
      await assert.rejects(legacy.query('INSERT INTO "HistoryImport"(id) VALUES (NULL)'), { code: "23502" });
    } finally {
      await legacy.query("ROLLBACK");
    }
    assert.equal((await legacy.query(`SELECT to_regclass('public."HistoryImport"') AS receipt`)).rows[0].receipt, null);
    assert.deepEqual(await capture(), snapshot);
    console.log("PASS failed history migration rolls back DDL and preserves legacy records");
    await migrate("COMMIT");
    const target = (
      await legacy.query(
        "SELECT current_database() AS name, host(inet_server_addr()) AS host, inet_server_port() AS port",
      )
    ).rows[0];
    assert.deepEqual(target, {
      name: "routineos_test",
      host: "127.0.0.1",
      port: pgPort,
    });
    const upgrade = readFileSync("prisma/upgrades/3.0-local.sql", "utf8");
    for (const finish of ["ROLLBACK", "COMMIT"]) {
      await legacy.query("BEGIN");
      await legacy.query(upgrade);
      await legacy.query(
        readFileSync("prisma/upgrades/3.1-simulation-local.sql", "utf8"),
      );
      await legacy.query(
        readFileSync("prisma/upgrades/3.2-optimization-local.sql", "utf8"),
      );
      await legacy.query(
        readFileSync("prisma/upgrades/3.3-lab-local.sql", "utf8"),
      );
      await legacy.query(
        readFileSync("prisma/upgrades/3.4-memory-local.sql", "utf8"),
      );
      await legacy.query(
        readFileSync("prisma/upgrades/3.5-learning-local.sql", "utf8"),
      );
      await legacy.query(
        readFileSync("prisma/upgrades/3.6-life-local.sql", "utf8"),
      );
      await legacy.query(finish);
      assert.equal(
        (
          await legacy.query(
            `SELECT to_regclass('public."SimulationScenario"') IS NULL AND to_regclass('public."PlanProposal"') IS NULL AND to_regclass('public."PersonalExperiment"') IS NULL AND to_regclass('public."KnowledgeNode"') IS NULL AND to_regclass('public."KnowledgeEdge"') IS NULL AND to_regclass('public."LifeRecord"') IS NULL AND to_regclass('public."LearningRecord"') IS NULL AND to_regclass('public."MemoryControl"') IS NULL AS absent`,
          )
        ).rows[0].absent,
        finish === "ROLLBACK",
      );
      assert.equal(
        (
          await legacy.query(
            `SELECT to_regclass('public."IntelligenceSnapshot"') IS NULL AS absent`,
          )
        ).rows[0].absent,
        finish === "ROLLBACK",
      );
      assert.deepEqual(await capture(), snapshot);
    }
    assert.equal(
      (
        await legacy.query(
          `SELECT relrowsecurity AND pg_get_userbyid(relowner)<>'routineos_app' AS protected FROM pg_class WHERE oid='public."IntelligenceSnapshot"'::regclass`,
        )
      ).rows[0].protected,
      true,
    );
    console.log("PASS 3.0 rollback, legacy comparison and isolated migration");
    const audit = readFileSync("prisma/upgrades/audit-access.sql", "utf8")
      .replace(/^\\set ON_ERROR_STOP on\r?\n/, "");
    const results = await legacy.query(audit);
    assert.equal(results.at(-1).command, "ROLLBACK");
    const inventory = results.find(result => result.fields?.some(f => f.name === "column_select"));
    assert.equal(new Set(inventory.rows.map(row => row.relname)).size, 24);
    for (const row of inventory.rows.filter(r => ["anon","authenticated","service_role"].includes(r.role))) {
      assert.ok(row.rls && !row.column_select && !row.column_write_or_reference && !row.mutation_or_ddl);
    }
    console.log("PASS read-only catalog audit verified all 24 tables");
    if (process.env.ROUTINEOS_SCHEMA_AUDIT === "1") {
      // Read the synthetic catalog only. Never execute diff output.
      assert.equal(new URL(env.DATABASE_URL).hostname, "127.0.0.1");
      const drift = execFileSync(process.execPath, [
        "node_modules/prisma/build/index.js", "migrate", "diff",
        "--from-schema-datasource", "prisma/schema.prisma",
        "--to-schema-datamodel", "prisma/schema.prisma", "--exit-code",
      ], { env, encoding: "utf8" });
      console.log("Local schema comparison", drift);
    }
    assert.deepEqual(await capture(), snapshot);
    const tables = [
      ...legacyTables,
      "AIConversation",
      "AIMessage",
      "Habit",
      "HabitCheck",
      "FocusSession",
      "RoutineTemplate",
      "GoalRevision", "CalendarCommitment","SyncReceipt","HistoryImport",
    ];
    const permissions = await legacy.query(
      "SELECT relname, relrowsecurity, pg_get_userbyid(relowner) AS owner FROM pg_class WHERE relnamespace='public'::regnamespace AND relname=ANY($1)",
      [tables],
    );
    assert.equal(permissions.rowCount, tables.length);
    assert.ok(
      permissions.rows.every(
        (row) => row.relrowsecurity && row.owner === "routineos_app",
      ),
    );
    tables.push(
      "IntelligenceSnapshot",
      "SimulationScenario",
      "PlanProposal",
      "PersonalExperiment",
      "KnowledgeNode",
      "KnowledgeEdge",
      "LifeRecord",
      "LearningRecord",
      "MemoryControl",
    );
    for (const role of ["anon", "authenticated", "service_role"]) {
      const effective = await legacy.query(
        `
        SELECT count(*)::int AS exposed FROM pg_class
        WHERE relnamespace='public'::regnamespace AND relname=ANY($1)
        AND (has_table_privilege($2,oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER,MAINTAIN')
          OR has_any_column_privilege($2,oid,'SELECT,INSERT,UPDATE,REFERENCES'))`,
        [tables, role],
      );
      assert.equal(effective.rows[0].exposed, 0, role);
      try {
        await legacy.query("SET ROLE " + role);
        for (const table of tables) {
          await assert.rejects(
            legacy.query(`SELECT * FROM public."${table}" LIMIT 0`),
            { code: "42501" },
          );
        }
        await assert.rejects(
          legacy.query('SELECT "passwordHash" FROM public."User" LIMIT 0'),
          { code: "42501" },
        );
      } finally {
        await legacy.query("RESET ROLE");
      }
    }
    console.log("PASS synthetic legacy row restore and exact comparison before and after additive SQL; all three Data API database roles denied on all twenty-four tables.");
    await legacy.query(readFileSync("tests/roles-local.sql","utf8"));
    await legacy.query("BEGIN; SET LOCAL ROLE routineos_app");
    try {
      const info = await legacy.query(`SELECT count(*)::int AS n, bool_and(row_security_active(oid)) AS protected
        FROM pg_class WHERE relnamespace='public'::regnamespace AND relkind='r'`);
      assert.deepEqual(info.rows[0], {n:24,protected:true});
      assert.equal((await legacy.query(`SELECT rolsuper OR rolbypassrls OR rolcreaterole OR rolcreatedb OR
        has_schema_privilege(current_user,'public','CREATE') OR pg_has_role(current_user,'routineos_migrator','MEMBER') AS privileged
        FROM pg_roles WHERE rolname=current_user`)).rows[0].privileged,false);
      assert.equal((await legacy.query('SELECT id FROM "DailyRoutine"')).rowCount,0);
      await legacy.query("SELECT set_config('routineos.owner_id','legacy-owner',true)");
      assert.equal((await legacy.query('SELECT id FROM "DailyRoutine"')).rowCount,1);
      await legacy.query("SELECT set_config('routineos.owner_id','other-owner',true)");
      assert.equal((await legacy.query('SELECT id FROM "DailyRoutine"')).rowCount,0);
    } finally { await legacy.query("ROLLBACK"); }
    await legacy.query("BEGIN; SET LOCAL ROLE routineos_app");
    assert.equal((await legacy.query('SELECT id FROM "DailyRoutine"')).rowCount,0);
    await legacy.query("ROLLBACK");
    env.ROUTINEOS_SCOPED_DB = "1";
    if (process.env.ROUTINEOS_SCHEMA_AUDIT === "1") {
      await (await import("./staging-baseline.mjs")).rehearseStaging(pg, legacy);
    }
    console.log("PASS runtime owns no tables, RLS active on 24, context reset and migration privileges separated");
  } finally {
    await legacy.end();
  }
  if (process.env.ROUTINEOS_PHASE3 === "1") {
    env.ROUTINEOS_SYNTHETIC_FIXTURE = "1";
    compute = await startCompute(env, await port());
  }
  const startTime=performance.now()
  server = spawn(
    process.execPath,
    [
      "node_modules/next/dist/bin/next",
      "start",
      "-H",
      "127.0.0.1",
      "-p",
      String(appPort),
    ],
    { env, windowsHide: true, stdio: ["ignore", "ignore", "pipe"] },
  );
  server.stderr.resume();
  let ready = false;
  for (let i = 0; i < 100; i++) {
    try {
      const r = await fetch(base + "/api/auth/me");
      if (r.status === 401) {
        ready = true;
        break;
      }
    } catch {}
    await new Promise((r) => setTimeout(r, 150));
  }
  console.log("Next startup ms",Math.round(performance.now()-startTime))
  assert.ok(ready, "Isolated server must start");
  const probe = async (name,status) => {
    const response=await fetch(base+"/api/health?probe="+name,{headers:{"x-request-id":"untrusted"}});
    assert.equal(response.status,status);
    assert.match(response.headers.get("x-request-id")||"",/^[a-f0-9-]{36}$/);
    assert.match(response.headers.get("cache-control")||"",/no-store/);
    return response.headers.get("x-request-id");
  };
  assert.notEqual(await probe("live",200),await probe("ready",200));
  // Simulate an incomplete 3.9 upgrade in this disposable cluster only.
  await client.query('ALTER TABLE "HistoryImport" RENAME TO "PendingHistoryImport"');
  try {
    await probe("ready",503);
    await probe("live",200);
  } finally {
    await client.query('ALTER TABLE "PendingHistoryImport" RENAME TO "HistoryImport"');
  }
  await probe("ready",200);
  console.log("PASS readiness rejects a missing history table and recovers after restoration");
  await probe("compute",compute?200:503);
  await probe("bad",400);
  assert.equal(
    (await fetch(base + "/design-system")).status,
    404,
    "Development gallery must be unavailable in production",
  );
  assert.equal(
    (await fetch(base + "/api/auth/demo", { method: "POST" })).status,
    404,
    "Demo is isolated development only",
  );
  assert.ok(
    !(await (await fetch(base + "/login")).text()).includes(
      "One-Click Demo Login",
    ),
  );
  console.log("Testing authenticated APIs");
  await (await import("./authorization.mjs")).verifyEndpoints(base);
  const disposable = {email:"erasure@example.invalid",password:randomBytes(24).toString("hex")};
  await call("auth/register",{method:"POST",body:disposable});
  const fresh = (await call("auth/login",{method:"POST",body:disposable})).headers.get("set-cookie").split(";")[0];
  await call("auth/me",{cookie:fresh});
  await call("integrations",{method:"POST",cookie:fresh,body:{action:"erase",owner:(await (await call("auth/me",{cookie:fresh})).json()).user.id,password:disposable.password,confirm:"DELETE"}});
  await call("auth/me",{cookie:fresh,expected:401});
  const owner = {
    email: "owner@example.invalid",
    name: "Fixture",
    password: randomBytes(24).toString("hex"),
  };
  const cookie = (
    await call("auth/register", { method: "POST", body: owner })
  ).headers
    .get("set-cookie")
    .split(";")[0];
  const other = (
    await call("auth/register", {
      method: "POST",
      body: { ...owner, email: "other@example.invalid" },
    })
  ).headers
    .get("set-cookie")
    .split(";")[0];
  await call("auth/login", { method: "POST", body: owner });
  await call("auth/me", { cookie });
  for (const path of [
    "routines",
    "plans",
    "goals",
    "evidence",
    "templates",
    "focus",
    "habits",
    "assistant",
    "settings",
    "backup/export",
  ])
    await call(path, { expected: 401 });
  const date = "2026-11-18",
    post = (path, body, expected = 200) =>
      call(path, { method: "POST", cookie, body, expected }),
    patch = (path, body, expected = 200) =>
      call(path, { method: "PATCH", cookie, body, expected });
  const routine = (
    await (
      await post("routines", {
        date,
        studyDuration: "1.30",
        totalSleepHours: 7.4,
        workoutType: "Leave",
        steps: 0,
      })
    ).json()
  ).routine;
  assert.equal(routine.studyMinutes, 90);
  assert.equal(routine.runDistanceKm, null);
  assert.equal(routine.steps, 0);
  await post("routines", { date, studyDuration: "4" }, 409);
  await call("routines/" + routine.id, { cookie: other, expected: 404 });
  const edited = (
    await (
      await post("routines", {
        ...routine,
        notes: "Historical edit",
        studyDuration: "1.30",
        expectedUpdatedAt: routine.updatedAt,
      })
    ).json()
  ).routine;
  assert.equal(edited.totalSleepHours, 7.4);
  assert.equal(edited.workoutType, "Leave");
  await post(
    "routines",
    { ...routine, expectedUpdatedAt: routine.updatedAt },
    409,
  );
  await post("plans", { date, plannedStudyHours: 2 });
  await post("plans/convert", { date }, 409);
  await post("goals", {
    type: "STUDY_HOURS",
    period: "MONTHLY",
    targetValue: 3,
  });
  const dash = await (await call("dashboard?today=" + date, { cookie })).json();
  assert.equal(dash.weekSummary.totalStudyHours, 1.5);
  assert.equal(dash.goalsProgress[0].percentage, 50);
  assert.equal(dash.streaks.studyStreak, 1);
  assert.ok(dash.todayScore.totalScore >= 0);
  await call("analytics/weekly", { cookie });
  await call(
    "analytics/longterm?range=custom&startDate=" + date + "&endDate=" + date,
    { cookie },
  );
  const evidence = await (
    await call("evidence?start=" + date + "&end=" + date, { cookie })
  ).json();
  assert.equal(evidence.summary.matchedPlans, 1);
  assert.equal(evidence.summary.meanCompleted, 1.5);
  assert.equal(
    (
      await (
        await call("evidence?start=" + date + "&end=" + date, { cookie: other })
      ).json()
    ).summary.loggedDays,
    0,
  );
  await post("draft", {
    today: date,
    text: "I studied DSA for 3 hours today.",
  });
  assert.equal(
    (await (await call("routines", { cookie })).json()).routines[0]
      .studyMinutes,
    90,
  );
  const noData = await (
    await call("analytics/longterm?range=1y&endDate=2024-03-01", {
      cookie: other,
    })
  ).json();
  assert.equal(noData.totals.studyHours, null);
  assert.equal(noData.totals.avgSleep, null);
  assert.equal(noData.totals.avgScore, null);
  await post("routines", {
    date: "2024-02-29",
    studyMinutes: 0,
    runDistanceKm: 0,
    nightSleepHours: 0,
  });
  const observedZero = await (
    await call(
      "analytics/longterm?range=custom&startDate=2024-02-29&endDate=2024-02-29",
      { cookie },
    )
  ).json();
  assert.equal(observedZero.totals.studyHours, 0);
  assert.equal(observedZero.totals.runDistanceKm, 0);
  assert.equal(observedZero.monthlyTrends[0].avgSleep, 0);
  assert.equal(
    (
      await fetch(base + "/api/templates", {
        method: "POST",
        headers: {
          cookie,
          origin: "https://fixture.invalid",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ name: "Cross-origin fixture", plan: {} }),
      })
    ).status,
    403,
  );

  const responseTimes = [];
  for (let index = 0; index < 10; index++) {
    const start = performance.now();
    await (await call("dashboard?today=" + date, { cookie })).json();
    responseTimes.push(performance.now() - start);
  }
  responseTimes.sort((a, b) => a - b);
  console.log(
    "Loopback dashboard JSON (10 warm requests): median",
    ((responseTimes[4] + responseTimes[5]) / 2).toFixed(1),
    "ms, max",
    responseTimes[9].toFixed(1),
    "ms",
  );
  const localReply = async (question, id) =>
    (await (await post("assistant", { today: date, question, id })).text())
      .trim()
      .split("\n")
      .map((line) => JSON.parse(line));
  const local = await localReply("How many hours did I study on " + date + "?");
  assert.equal(local[0].mode, "local");
  assert.match(JSON.stringify(local), /1.5 hours/);
  const localId = local.at(-1).id;
  assert.ok(localId);
  const followUp = await localReply("And sleep?", localId);
  assert.deepEqual(followUp[0].period, local[0].period);
  assert.equal(
    (await (await call("assistant?id=" + localId, { cookie })).json()).messages
      .length,
    4,
  );
  await call("assistant?id=" + localId, { cookie: other, expected: 404 });
  await post(
    "draft",
    { today: date, text: "I studied for 1 to 2 hours today" },
    422,
  );

  const template = {
    name: "College day",
    plan: {
      plannedStudyHours: 2,
      plannedRunKm: 0,
      notes: "Synthetic template",
      customFields: {
        timeBlocks: [{ label: "Study", kind: "study", minutes: 120 }],
      },
    },
  };
  await post("templates", template);
  await post("templates", template, 409);
  const library = (await (await call("templates", { cookie })).json())
    .templates;
  assert.equal(library[0].plan.plannedRunKm, 0);
  assert.deepEqual(
    (await (await call("templates", { cookie: other })).json()).templates,
    [],
  );
  const templateEdit = {
    ...template,
    id: library[0].id,
    revision: library[0].updatedAt,
    name: "College morning",
  };
  await call("templates", {
    method: "POST",
    body: templateEdit,
    cookie: other,
    expected: 409,
  });
  await post("templates", templateEdit);
  await post("templates", templateEdit, 409);
  await post("templates", { ...template, name: "Weekend copy" });

  const historyGoal = (
    await (
      await post("goals", {
        type: "RUN_KM",
        period: "MONTHLY",
        targetValue: 30,
      })
    ).json()
  ).goal;
  await client.query(
    'INSERT INTO "GoalRevision" ("goalId","effectiveDate","targetValue") VALUES ($1,$2,$3)',
    [historyGoal.id, "2026-10-01", 15],
  );
  const october = await (
    await call("evidence?start=2026-10-01&end=2026-10-31", { cookie })
  ).json();
  assert.equal(
    october.goals.find((g) => g.id === historyGoal.id).targetValue,
    15,
  );
  const adjustedGoal = (
    await (
      await post("goals", {
        type: "RUN_KM",
        period: "MONTHLY",
        targetValue: 35,
      })
    ).json()
  ).goal;
  assert.equal(adjustedGoal.targetValue, 35);
  const revisionRows = await client.query(
    'SELECT "targetValue" FROM "GoalRevision" WHERE "goalId" = $1 ORDER BY "effectiveDate"',
    [historyGoal.id],
  );
  assert.deepEqual(
    revisionRows.rows.map((row) => row.targetValue),
    [15, 35],
  );
  const september = await (
    await call("evidence?start=2026-09-01&end=2026-09-30", { cookie })
  ).json();
  assert.equal(
    september.goals.find((g) => g.id === historyGoal.id).targetValue,
    null,
  );

  const habit = await (
    await post("habits", {
      name: "Read",
      startDate: date,
      minutes: 20,
      weekdays: [3],
    })
  ).json();
  await patch("habits", { id: habit.id, action: "check", date, state: "done" });
  await call("habits", {
    method: "PATCH",
    cookie: other,
    body: { id: habit.id, action: "pause", paused: true },
    expected: 404,
  });
  const habitEvidence = await (
    await call("evidence?start=" + date + "&end=" + date, { cookie })
  ).json();
  assert.deepEqual(
    habitEvidence.habitConsistency.ranked,
    [],
    "One check is insufficient",
  );
  await patch("habits", {
    id: habit.id,
    action: "check",
    date: "2026-11-25",
    state: "missed",
  });
  const habitRange = "evidence?start=" + date + "&end=2026-11-25";
  assert.deepEqual(
    (await (await call(habitRange, { cookie })).json()).habitConsistency.ranked,
    [{ name: "Read", done: 1, recorded: 2 }],
  );
  assert.deepEqual(
    (await (await call(habitRange, { cookie: other })).json()).habitConsistency
      .ranked,
    [],
  );
  const focus = await (
    await post("focus", {
      subject: "DSA",
      task: "Practice",
      notes: "Practised sorting",
      minutes: 1,
      mode: "focus",
      date,
    })
  ).json();
  await patch("focus", { id: focus.id, action: "pause" });
  await patch("focus", { id: focus.id, action: "resume" });
  await patch("focus", { id: focus.id, action: "complete" }, 409);
  const expired = await client.query(
    'UPDATE "FocusSession" SET "endsAt"=$2::timestamp WHERE id=$1',
    [focus.id, new Date(Date.now() - 5000).toISOString()],
  );
  assert.equal(expired.rowCount, 1);

  await patch("focus", { id: focus.id, action: "complete" });
  const focusStats = await (
    await call("focus?today=" + date, { cookie })
  ).json();
  assert.equal(
    focusStats.sessions.find((item) => item.id === focus.id).notes,
    "Practised sorting",
  );
  assert.deepEqual(focusStats.stats, {
    todayMinutes: focus.minutes,
    weekMinutes: focus.minutes,
    focusDays: 1,
    weekStart: "2026-11-16",
  });

  await patch("focus", {
    id: focus.id,
    action: "log",
    expectedUpdatedAt: edited.updatedAt,
  });
  await patch(
    "focus",
    { id: focus.id, action: "log", expectedUpdatedAt: edited.updatedAt },
    409,
  );
  assert.equal(
    (await (await call("routines", { cookie })).json()).routines[0]
      .studyMinutes,
    91,
  );
  await post("backup/seed", {}, 403);
  const chrome = [
    process.env.CHROME_PATH,
    process.platform === "win32"
      ? "C:/Program Files/Google/Chrome/Application/chrome.exe"
      : "/usr/bin/google-chrome",
    "/usr/bin/chromium",
  ].find((p) => p && existsSync(p));
  if (!chrome) throw Error("Set CHROME_PATH to run browser checks.");
  console.log("Testing browser workflows");
  browser = await chromium.launch({ executablePath: chrome, headless: true });
  if (process.env.ROUTINEOS_PERF_CHECK === "1") {
    const { verifyDashboard } = await import("./dashboard-performance.mjs");
    await verifyDashboard({browser,base,cookie,other,call,client});
  }
  if(process.env.ROUTINEOS_INTEGRATIONS==="1")await (await import("./history-ui.mjs")).verifyHistory({call,browser,base,cookie,other})
  if (compute) {
    await verifyReadiness({
      browser,
      base,
      call,
      cookie,
      other,
      owner,
      client,
      compute,
    });
    await checkPortClosed(compute.port);
    await probe("compute",503);
    await probe("ready",200);
    console.log("PASS correlated health probes and independent worker degradation")
    compute = undefined;
  }
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    reducedMotion: "reduce",
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(base);
  if (process.env.ROUTINEOS_TEST_SCREENSHOTS)
    await page.screenshot({ path: "scratch/landing-mobile.png" });
  await page.getByRole("heading", { name: /Find your/ }).waitFor();
  await page
    .getByRole("link", { name: "Sign in", exact: true })
    .first()
    .click();
  await page.locator("input[type=email]").fill(owner.email);
  await page.locator("input[type=password]").fill(owner.password);
  const loginResponse = page.waitForResponse((r) =>
    r.url().endsWith("/api/auth/login"),
  );
  await page.locator("button[type=submit]").click();
  assert.equal((await loginResponse).status(), 200, "Browser login request");
  await page.waitForURL("**/dashboard");
  await page.getByRole("heading", { name: /Hello/ }).waitFor();
  if (process.env.ROUTINEOS_TEST_SCREENSHOTS)
    await page.screenshot({ path: "scratch/dashboard-mobile-dark.png" });

  assert.equal(
    await page.evaluate(
      () => matchMedia("(prefers-reduced-motion: reduce)").matches,
    ),
    true,
  );
  const navigationMs = await page.evaluate(() => Math.round(performance.now()));
  console.log(
    "Loopback mobile dashboard navigation to visible heading (ms):",
    navigationMs,
  );

  await page.getByRole("button", { name: "Switch appearance" }).click();
  await page.waitForFunction(
    () => document.documentElement.dataset.theme === "light",
  );
  for (const path of [
    "calendar",
    "daily-log",
    "goals",
    "settings",
    "analytics",
    "weekly-analysis",
    "monthly-review",
    "habits",
    "focus",
    "planner",
    "assistant",
  ]) {
    await page.goto(base + "/" + path);
    await page.locator("h1").waitFor();
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
      "Mobile overflow on " + path,
    );
  }
  await page.goto(base + "/planner");
  await page
    .getByLabel("Describe your activity")
    .fill("I studied DSA for 1 hour today.");
  await page.getByRole("button", { name: "Preview entry" }).click();
  await page.getByRole("button", { name: "Review and edit" }).click();
  await page.getByRole("dialog").waitFor();
  await page.keyboard.press("Escape");
  assert.equal(await page.locator("dialog[open]").count(), 0);
  await page
    .getByLabel("Describe your activity")
    .fill("I studied DSA for 2 hours on 2025-05-16.");
  await page.getByRole("button", { name: "Preview entry" }).click();
  await page.getByRole("heading", { name: /2025-05-16/ }).waitFor();
  assert.equal(
    (
      await (
        await call("routines?startDate=2025-05-16&endDate=2025-05-16", {
          cookie,
        })
      ).json()
    ).routines.length,
    0,
  );
  await page.getByRole("button", { name: "Review and edit" }).click();
  await page.getByRole("dialog").locator("button[type=submit]").click();
  await page.getByText("Saved. Your calendar", { exact: false }).waitFor();
  const confirmed = (
    await (
      await call("routines?startDate=2025-05-16&endDate=2025-05-16", { cookie })
    ).json()
  ).routines[0];
  assert.equal(confirmed.studyMinutes, 120);
  assert.equal(confirmed.runDistanceKm, null);
  await page.goto(base + "/calendar?date=2025-05-16");
  await page.getByRole("dialog", { name: "Selected day details" }).waitFor();
  await page.keyboard.press("Escape");
  const planned = await (
    await post("planner", { date: "2026-11-19", today: date })
  ).json();
  assert.ok(planned.minutes > 0 && planned.blocks.length > 0);
  assert.equal(
    (
      await (
        await call("plans?startDate=2026-11-19&endDate=2026-11-19", { cookie })
      ).json()
    ).plans.length,
    0,
  );
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto(base + "/dashboard");
  await page.getByRole("heading", { name: /Hello/ }).waitFor();
  await page.waitForFunction(
    () => document.documentElement.dataset.theme === "light",
  );
  const colors = await page.locator("main h1").evaluate((el) => ({
    heading: getComputedStyle(el).color,
    ink: getComputedStyle(el).getPropertyValue("--os-ink").trim(),
  }));
  console.log("Light theme heading", colors);
  if (process.env.ROUTINEOS_TEST_SCREENSHOTS)
    await page.screenshot({ path: "scratch/dashboard-desktop.png" });
  await page.getByRole("button", { name: "Collapse sidebar" }).click();
  assert.ok(await page.locator(".shell.compact").count());
  assert.deepEqual(errors, []);
  // Exercise the scheduler with synthetic delivery and the existing isolated habit API.
  await page.addInitScript(() => {
    window.reminderTitles = [];
    class FixtureNotification {
      static permission = "granted";
      static async requestPermission() {
        return "granted";
      }
      constructor(title) {
        window.reminderTitles.push(title);
      }
    }
    Object.defineProperty(window, "Notification", {
      value: FixtureNotification,
    });
    if ("serviceWorker" in navigator)
      Object.defineProperty(navigator.serviceWorker, "getRegistration", {
        value: async () => undefined,
      });
  });
  await page.goto(base + "/settings");
  const localDay = await page.evaluate(() => {
    const d = new Date();
    return [
      d.getFullYear(),
      String(d.getMonth() + 1).padStart(2, "0"),
      String(d.getDate()).padStart(2, "0"),
    ].join("-");
  });
  await post("habits", {
    name: "Reminders fixture",
    startDate: localDay,
    minutes: 5,
    weekdays: [0, 1, 2, 3, 4, 5, 6],
  });
  await page.getByLabel("Daily routine still to log").uncheck();
  await page.getByLabel("Scheduled habits still to check").check();
  await page.getByLabel("Reminder time").fill("00:00");
  await page.getByRole("button", { name: "Enable reminder" }).click();
  await page.getByText("Enabled", { exact: true }).waitFor();
  await page.reload();
  await page.waitForFunction(() =>
    window.reminderTitles.includes("You have scheduled habits to check"),
  );
  await page.reload();
  await page.getByLabel("Scheduled habits still to check").waitFor();
  assert.deepEqual(await page.evaluate(() => window.reminderTitles), []);
  console.log(
    "PASS opt-in scheduled-habit reminder and same-day suppression with browser notification fixture.",
  );
  await page.setViewportSize({ width: 320, height: 780 });
  await page.goto(base + "/planner");
  await page.getByRole("heading", { name: "Routine templates" }).waitFor();
  await page.getByText("College morning", { exact: true }).waitFor();
  await page.getByLabel("Planning date").fill("2025-05-17");
  await page
    .getByRole("button", { name: "Preview on planning date" })
    .first()
    .click();
  await page.getByRole("heading", { name: /2025-05-17/ }).waitFor();
  const templatePlans = "plans?startDate=2025-05-17&endDate=2025-05-17";
  assert.equal(
    (await (await call(templatePlans, { cookie })).json()).plans.length,
    0,
  );
  await page.getByRole("button", { name: "Review and edit" }).click();
  await page.getByRole("button", { name: "Save Daily Plan" }).click();
  await page.getByText("Saved. Your calendar", { exact: false }).waitFor();
  const applied = (await (await call(templatePlans, { cookie })).json())
    .plans[0];
  assert.equal(applied.plannedStudyHours, 2);
  assert.equal(applied.plannedRunKm, 0);
  assert.deepEqual(
    JSON.parse(applied.customFields).timeBlocks,
    template.plan.customFields.timeBlocks,
  );
  await page
    .getByRole("button", { name: "Duplicate", exact: true })
    .first()
    .click();
  await page.getByLabel("Template name").fill("Morning copy");
  await page.getByRole("button", { name: "Save template" }).click();
  await page.getByText("Morning copy", { exact: true }).waitFor();
  if (process.env.ROUTINEOS_TEST_SCREENSHOTS)
    await page.screenshot({ path: "scratch/planner-mobile.png" });

  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth + 1,
    ),
  );

  await page.goto(base + "/assistant");
  await page.getByText("Local coach", { exact: false }).waitFor();
  await page.getByRole("button", { name: "New", exact: true }).click();
  await page
    .getByLabel("Your question")
    .fill("How much did I study on 2026-11-18?");
  await page.getByRole("button", { name: "Ask coach" }).click();
  await page
    .getByRole("link", { name: "Open source range in calendar" })
    .waitFor();
  await page.getByRole("button", { name: "Rename", exact: true }).click();
  await page.getByLabel("Conversation title").fill("Local study check");
  await page.getByRole("button", { name: "Save title" }).click();
  await page
    .locator("select option:checked")
    .filter({ hasText: "Local study check" })
    .waitFor({ state: "attached" });
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth + 1,
    ),
  );
  if (process.env.ROUTINEOS_TEST_SCREENSHOTS)
    await page.screenshot({ path: "scratch/local-coach-mobile.png" });
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
  const publicFiles = await page.evaluate(async () => {
    const cache = await caches.open("routineos-public-v3");
    return (await cache.keys())
      .map((request) => new URL(request.url).pathname)
      .sort();
  });
  assert.deepEqual(publicFiles, [
    "/icon-192.png",
    "/icon-512.png",
    "/icon.svg",
    "/offline.html",
  ]);
  await page.context().setOffline(true);
  try {
    await page.goto(base + "/dashboard");
    await page.getByRole("heading", { name: "You’re offline" }).waitFor();
    assert.equal(
      await page.getByText("Local study check", { exact: true }).count(),
      0,
    );
  } finally {
    await page.context().setOffline(false);
  }
  assert.deepEqual(errors, []);
  console.log(
    "PASS mobile template review and save, local coach source links and native rename dialog, offline fallback with public-only cache.",
  );
  if (process.env.ROUTINEOS_UI_AUDIT_DIR) {
    await auditScreens({
      browser,
      base,
      cookie,
      directory: process.env.ROUTINEOS_UI_AUDIT_DIR,
    });
  }
  await runAcceptanceJourneys({ browser, base, client });
  if (process.env.ROUTINEOS_PHASE2_UI === "1") {
    const { verifyMigration } = await import("./phase2-ui.mjs");
    await verifyMigration({ browser, base });
  }
  const nextPort = await port();
  const abortFile = join(databaseDir, "provider-stream-aborted");
  const fixtureKey = randomBytes(24).toString("hex");
  if(process.platform==="win32"&&process.env.ROUTINEOS_INTEGRATIONS==="1"&&Number.isInteger(server.pid)){
    console.log("Next CPU seconds and peak working bytes",execFileSync("powershell.exe",["-NoProfile","-Command","Get-Process -Id "+server.pid+" | Select-Object CPU,PeakWorkingSet64 | ConvertTo-Json -Compress"],{windowsHide:true,encoding:"utf8"}).trim())
  }
  await stopChild(server);
  await checkPortClosed(appPort);
  if(process.env.ROUTINEOS_INTEGRATIONS==="1"){
   await client.end()
   client=undefined
   await (await import("./restore.mjs")).restoreCheck(pg,env.DATABASE_URL)
   client=pg.getPgClient("routineos_test","127.0.0.1")
   await client.connect()
  }
  base = "http://127.0.0.1:" + nextPort;
  server = spawn(
    process.execPath,
    [
      "--import",
      "./tests/provider-fixture.mjs",
      "node_modules/next/dist/bin/next",
      "start",
      "-H",
      "127.0.0.1",
      "-p",
      String(nextPort),
    ],
    {
      env: {
        ...env,
        AI_PROVIDER: "openai",AI_EXTERNAL_ENABLED:"1",AI_MODEL:"isolated-test-model",
        OPENAI_API_KEY: fixtureKey,
        ROUTINEOS_FIXTURE_ABORT_FILE: abortFile,
      },
      windowsHide: true,
      stdio: "ignore",
    },
  );
  for (let i = 0; i < 100; i++) {
    try {
      if ((await fetch(base + "/api/auth/me")).status === 401) break;
    } catch {}
    await new Promise((r) => setTimeout(r, 150));
  }
  const ask = async (question, id) => {
    const r = await post("assistant", { external:true,today: date, question, id });
    return (await r.text())
      .trim()
      .split("\n")
      .map((s) => JSON.parse(s));
  };
  await call("assistant",{cookie:other,method:"POST",body:{external:true,today:date,question:"Invalid function fixture"},expected:502})
  if(process.env.ROUTINEOS_INTEGRATIONS==="1"){
   const account=(await(await call("auth/me",{cookie:other})).json()).user.id
   const veto=async block=>call("integrations",{cookie:other,method:"POST",body:{action:"external",owner:account,block}})
   await veto(true)
   const guarded=await call("assistant",{cookie:other,method:"POST",body:{external:true,today:date,question:"Provider error fixture"}})
   assert.match(await guarded.text(),/"mode":"local"/)
   const text=await call("draft",{cookie:other,method:"POST",body:{external:true,today:date,text:"I studied for 90 minutes"}})
   assert.equal((await text.json()).method,"Local text parser")
   const suggested=await call("planner",{cookie:other,method:"POST",body:{external:true,today:date,date}})
   assert.equal((await suggested.json()).method,"History-based plan")
   await veto(false)
   console.log("PASS account veto across fixture-enabled assistant, draft and planner")
  }
  const noConsent=await call("assistant",{cookie:other,method:"POST",body:{today:date,question:"Provider error fixture"}})
  assert.match(await noConsent.text(),/"mode":"local"/)
  const startedFixture=performance.now(); const turn = await ask("Review my study time");console.log("Fixture stream ms",(performance.now()-startedFixture).toFixed(2))
  const chatId = turn.at(-1).id;
  assert.ok(chatId, "A completed provider-fixture turn must be saved");
  assert.ok(!JSON.stringify(turn).includes("99999"));
  assert.match(JSON.stringify(turn), /at least two recorded checks/);
  await ask("And sleep?", chatId);
  const conversation = await (
    await call("assistant?id=" + chatId, { cookie })
  ).json();
  assert.equal(conversation.messages.length, 4);
  await call("assistant?id=" + chatId, { cookie: other, expected: 404 });
  await call("assistant", {
    cookie: other,
    method: "POST",
    body: { id: chatId, today: date, question: "Read conversation" },
    expected: 404,
  });
  await patch("assistant", { id: chatId, title: "Weekly reflection" });
  await post(
    "assistant",
    { external:true,today: date, question: "Provider error fixture" },
    502,
  );
  assert.equal(
    (
      await (
        await post("draft", { external:true,today: date, text: "I studied for 90 minutes" })
      ).json()
    ).method,
    "AI extraction",
  );
  await post(
    "assistant",
    { external:true,today: date, question: "Provider malformed fixture" },
    502,
  );
  await post(
    "assistant",
    { external:true,today: date, question: "Provider timeout fixture" },
    502,
  );
  const emptyReply = await call("assistant", {
    cookie: other,
    method: "POST",
    body: {external:true,today: date, question: "Review my empty workspace" },
  });
  assert.match(await emptyReply.text(), /unrecorded/);
  for (let n = 0; n < 7; n++)
    await post("assistant", { today: date, question: "" }, 400);
  const limited = await post(
    "assistant",
    { today: date, question: "Review last week" },
    429,
  );
  assert.ok(Number(limited.headers.get("retry-after")) > 0);
  console.log(
    "PASS empty evidence, malformed tool output, simulated timeout and application rate limit.",
  );
  await call("assistant?id=" + chatId, { cookie, method: "DELETE" });
  await call("assistant?id=" + chatId, { cookie, expected: 404 });
  console.log(
    "PASS provider-fixture streaming, numeric grounding, multi-turn persistence, ownership, rename, deletion, extraction and provider errors.",
  );
  await verifyProviderControls({ browser, base, cookie: other, abortFile, fixtureKey });
  await call("routines/" + routine.id, { method: "DELETE", cookie });
  await call("auth/logout", { method: "POST", cookie });
  console.log(
    "PASS isolated PostgreSQL upgrade, authentication, isolation, activity and plan writes, evidence, focus, habits, no-key coach, mobile pages, theme, keyboard dialog and desktop navigation.",
  );
  if(process.env.ROUTINEOS_INTEGRATIONS==="1"){
    await client.end()
    client=undefined
    await pg.stop()
    await probe("live",200)
    await probe("ready",503)
    const unavailable=await fetch(base+"/api/backup/export",{headers:{cookie:other}})
    assert.ok([401,503].includes(unavailable.status))
    assert.doesNotMatch(await unavailable.text(),/postgresql|passwordHash|prisma/i)
    console.log("PASS database unavailable denies protected read without database details")
  }
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  const cleanup = await Promise.allSettled([
    compute?.stop(),
    browser?.close(),
    stopChild(server),
    client?.end(),
  ]);
  await pg.stop();
  for (const result of cleanup)
    if (result.status === "rejected") throw result.reason;
  await checkPortClosed(Number(new URL(base).port));
  await checkPortClosed(pgPort);
  console.log(
    "PASS integration shutdown left no Next.js or PostgreSQL listener.",
  );
}
