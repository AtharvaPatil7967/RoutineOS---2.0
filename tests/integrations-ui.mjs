import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
export async function verifyControls({
  browser,
  base,
  call,
  other,
  owner,
  client,
}) {
  assert.equal(new URL(base).hostname, "127.0.0.1");
  assert.equal(
    (await client.query("select current_database() db")).rows[0].db,
    "routineos_test",
  );
  const email = "controls@example.invalid",
    uid = "control-owner";
  await client.query(
    'insert into "User"(id,email,"passwordHash","updatedAt") select $1,$2,"passwordHash",now() from "User" where email=$3',
    [uid, email, owner.email],
  );
  const cookie = (
    await call("auth/login", {
      method: "POST",
      body: { email, password: owner.password },
    })
  ).headers
    .get("set-cookie")
    .split(";")[0];
  const post = async (
    body,
    expected = 200,
    c = cookie,
    path = "integrations",
  ) =>
    (
      await call(path, {
        method: "POST",
        cookie: c,
        expected,
        body: path === "integrations" ? { owner: uid, ...body } : body,
      })
    ).json();
  await call("integrations", { method: "POST", expected: 401 });
  await post({ action: "controls" }, 403, other);
  await post({ action: "external", block: true });
  assert.equal((await post({ action: "controls" })).block, true);
  const date = new Date(Date.now() + 13 * 86400000).toISOString().slice(0, 10),
    day = date.replaceAll("-", "");
  const file = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "BEGIN:VEVENT",
    "UID:workshop",
    "SUMMARY:Studio workshop",
    "DTSTART:" + day + "T100000Z",
    "DTEND:" + day + "T103000Z",
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
  const inspect = () =>
    post(
      { action: "inspect", range: { start: date, length: 2, scenario: null } },
      200,
      cookie,
      "intelligence/optimization",
    );
  const before = await inspect();
  const read = { action: "preview", file, describe: false },
    add = { ...read, action: "import", selected: [0], confirm: true };
  assert.equal((await post(read)).choices[0].start, 600);
  await post({ ...add, confirm: false }, 400);
  assert.equal((await post(add)).imported, 1);
  assert.notEqual(
    (await inspect()).input.settings.revision,
    before.input.settings.revision,
  );
  await post(add, 409);
  assert.match(
    (await post({ ...read, file: file.replace("UID:workshop", "UID:new") }))
      .choices[0].issue,
    /overlap/,
  );
  await post(
    { ...read, file: file.replace("SUMMARY", "RRULE:FREQ=DAILY\nSUMMARY") },
    400,
  );
  const extra = {
    ...add,
    file: file
      .replace("UID:workshop", "UID:extra")
      .replace("T10", "T12")
      .replace("T1030", "T1230"),
  };
  assert.equal((await post(extra)).imported, 1);
  const imported = (
    await post({ action: "events", start: date, end: date })
  ).events.find((e) => e.uid === "extra");
  await post(
    {
      action: "remove",
      uid: "extra",
      confirm: true,
      version: imported.version,
    },
    403,
    other,
  );
  await post({
    action: "remove",
    uid: "extra",
    confirm: true,
    version: imported.version,
  });
  const remind = (body) => post(body, 200, cookie, "copilot");
  await remind({
    action: "settings",
    prefs: {
      enabled: true,
      start: 0,
      end: 0,
      categories: ["Routine", "Proposals"],
    },
  });
  assert.equal((await remind({ action: "check" })).item.category, "Routine");
  assert.equal((await remind({ action: "check" })).item, null);
  await remind({
    action: "settings",
    prefs: { enabled: false, start: 0, end: 0, categories: [] },
  });
  const draft = {
    action: "routine",
    expected: "absent",
    kind: "study",
    date,
    minutes: 45,
    mutation: randomUUID(),
  };
  await post(draft, 403, other);
  await post({ ...draft, minutes: 1500 }, 400);
  assert.equal((await post(draft)).status, "Synced");
  assert.equal((await post(draft)).status, "Already synced");
  await post({ ...draft, minutes: 30 }, 409);
  await post({ ...draft, mutation: randomUUID() }, 409);
  await post(
    {
      name: "Walk",
      minutes: 12,
      weekdays: [0, 1, 2, 3, 4, 5, 6],
      startDate: date,
    },
    200,
    cookie,
    "habits",
  );
  const h = (await post({ action: "controls" })).habits[0];
  const check = {
    action: "habit",
    expected: "absent",
    habitId: h.id,
    version: h.version,
    mutation: randomUUID(),
    date,
  };
  await post(check);
  await client.query('update "Habit" set paused=true where id=$1', [h.id]);
  await post({ ...check, mutation: randomUUID() }, 409);
  const data = await (await call("backup/export", { cookie })).json();
  assert.equal(data.schema, "routineos.personal/1");
  for (const [k, count] of Object.entries(data.counts)) {
    assert.equal(data[k].length, count);
    for (const r of data[k]) if (r.userId) assert.equal(r.userId, uid);
  }
  assert.equal(data.counts.routines, 1);
  assert.equal(data.routines[0].studyMinutes, 45);
  assert.equal(data.checks[0].habitId, data.habits[0].id);
  assert.equal(data.calendar[0].uid, "workshop");
  assert.doesNotMatch(JSON.stringify(data), /passwordHash|aiApiKey|requestKey/);
  console.log(
    "PASS calendar constraints, conflicts, versioned export, owner and sync idempotency",
  );
  const ctx = await browser.newContext({
    reducedMotion: "reduce",
    viewport: { width: 390, height: 1480 },
  });
  const change = (c) =>
    ctx.addCookies([
      { name: c.split("=")[0], value: c.split("=")[1], url: base },
    ]);
  await change(cookie);
  const page = await ctx.newPage();
  page.setDefaultTimeout(10000);
  const btn = (name) => page.getByRole("button", { name, exact: true });
  mkdirSync("phase13-ui", { recursive: true });
  try {
    await page.goto(base + "/settings");
    await btn("Enable in this tab").click();
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    const manifest = await (
      await ctx.request.get(base + "/manifest.webmanifest")
    ).json();
    assert.equal(manifest.display, "standalone");
    for (const icon of manifest.icons)
      assert.ok((await ctx.request.get(base + icon.src)).ok());
    await ctx.setOffline(true);
    await page.getByText(/Offline · 0 pending/).waitFor();
    await page.getByLabel("Draft date").fill("2025-04-03");
    await btn("Save draft").click();
    await page.getByLabel("Pending minutes 1").fill("37");
    assert.equal(await btn("Sync draft").isDisabled(), true);
    await page
      .locator("#privacy")
      .screenshot({ path: "phase13-ui/offline.png" });
    const shell = await ctx.newPage();
    await shell.goto(base + "/dashboard");
    assert.match(await shell.locator("body").innerText(), /offline/i);
    await shell.close();
    await ctx.setOffline(false);
    await btn("Sync draft").click();
    await page.getByText(/Synced · 2025/).waitFor();
    assert.equal(
      (
        await client.query(
          'select "studyMinutes" from "DailyRoutine" where "userId"=$1 and date=$2',
          [uid, "2025-04-03"],
        )
      ).rows[0].studyMinutes,
      37,
    );
    await btn("Save draft").click();
    await change(other);
    await btn("Sync draft").click();
    await page.getByText(/Account changed/).waitFor();
    await page.reload();
    await btn("Enable in this tab").waitFor();
    assert.equal(await btn("Sync draft").count(), 0);
    await change(cookie);
    await page.goto(base + "/calendar");
    const summary = page.locator("#calendar-files summary");
    await summary.focus();
    await page.keyboard.press("Enter");
    await page.getByLabel("From", { exact: true }).first().fill(date);
    await page.getByLabel("Through", { exact: true }).first().fill(date);
    await btn("Find events").click();
    await page.getByLabel(/Studio workshop/).check();
    const download = page.waitForEvent("download");
    await btn("Download .ics · 1").click();
    assert.match((await download).suggestedFilename(), /ics$/);
    await page.getByLabel("Preview local calendar").setInputFiles({
      name: "fixture.ics",
      mimeType: "text/calendar",
      buffer: Buffer.from(
        file
          .replace("workshop", "reading")
          .replace("Studio workshop", "Reading circle")
          .replace("100000", "110000")
          .replace("103000", "113000"),
      ),
    });
    await page.getByLabel(/Reading circle/).check();
    await page
      .locator("#calendar-files")
      .screenshot({ path: "phase13-ui/calendar.png" });
    await btn("Confirm import · 1").click();
    await page.getByText(/Imported 1/).waitFor();
    const cached = await page.evaluate(async () =>
      Promise.all(
        (await caches.keys()).map(async (k) => [
          k,
          ...(await (await caches.open(k)).keys()).map(
            (r) => new URL(r.url).pathname,
          ),
        ]),
      ),
    );
    assert.deepEqual(cached, [
      [
        "routineos-public-v3",
        "/icon.svg",
        "/icon-192.png",
        "/icon-512.png",
        "/offline.html",
      ],
    ]);
    console.log(
      "PASS keyboard, PWA shell and public cache, network loss, tab editing, account switch, sync and calendar download/import",
    );
  } finally {
    await ctx.close();
  }
  for (const question of [
    "Replay today",
    "Replay today",
    "Why might I miss my weekly target, and how can I recover?",
    "Why might I miss my weekly target, and how can I recover?",
  ]) {
    const t = performance.now();
    const response = await call("assistant", {
      cookie,
      method: "POST",
      body: {
        question,
        today: new Date().toISOString().slice(0, 10),
        request: randomUUID(),
        local: true,
      },
    });
    const answer = JSON.parse(
      (await response.text()).trim().split("\n").at(-1),
    );
    assert.equal(
      answer.copilot.trace.length,
      question.startsWith("Replay") ? 1 : 5,
    );
    console.log(
      "Paired tool trace",
      answer.copilot.trace.length,
      "ms",
      (performance.now() - t).toFixed(1),
    );
  }
  for (const [question, tool] of [
    ["Summarize my routine", "routine"],
    ["Review my experiments", "experiments"],
    ["Show knowledge graph", "graph"],
    ["Show my timeline", "timeline"],
    ["Review my strategy", "strategy"],
    ["Create a learning plan for 45 minutes", "handoff"],
  ]) {
    const r = await call("assistant", {
      cookie,
      method: "POST",
      body: {
        question,
        today: new Date().toISOString().slice(0, 10),
        request: randomUUID(),
        local: true,
      },
    });
    const result = JSON.parse((await r.text()).trim().split("\n").at(-1));
    console.log("Local tool", tool, result.copilot?.trace[0].status);
    assert.equal(result.copilot?.trace[0].tool, tool, question);
    assert.ok(
      ["ready", "missing", "denied"].includes(result.copilot.trace[0].status),
    );
  }
  console.log(
    "PASS additional local tool traces for routine, experiments, graph, timeline, strategy and handoff",
  );
  const records = JSON.parse(
    execFileSync(
      process.env.ROUTINEOS_PYTHON,
      [
        "-B",
        "-c",
        `from dry_run import _validated_fixture
from pathlib import Path
import json
_,_,rows,_=_validated_fixture(Path("tests/synthetic.csv"),owner="control-owner",zone="UTC",start="2026-01-01",as_of="2026-01-31T00:00:00Z")
print(json.dumps([[r["owner"],r["id"],r["day"],r["study"]] for r in rows]))`,
      ],
      { cwd: "intelligence-service", windowsHide: true, encoding: "utf8" },
    ),
  );
  assert.deepEqual(
    records.map((r) => r[3]),
    [90, 0, null],
  );
  const insert = async () => {
    let n = 0;
    for (const row of records) {
      assert.equal(row[0], uid);
      n += (
        await client.query(
          'INSERT INTO "DailyRoutine" ("userId",id,date,"studyMinutes","updatedAt") VALUES ($1,$2,$3,$4,now()) ON CONFLICT ("userId",date) DO NOTHING',
          row,
        )
      ).rowCount;
    }
    return n;
  };
  await client.query("BEGIN");
  try {
    assert.equal(await insert(), 3);
    assert.equal(await insert(), 0);
    await assert.rejects(
      client.query(
        'INSERT INTO "DailyRoutine" SELECT * FROM "DailyRoutine" WHERE "userId"=$1',
        [uid],
      ),
      { code: "23505" },
    );
  } finally {
    await client.query("ROLLBACK");
  }
  assert.equal(
    (
      await client.query('SELECT id FROM "DailyRoutine" WHERE id=ANY($1)', [
        records.map((r) => r[1]),
      ])
    ).rowCount,
    0,
  );
  console.log(
    "PASS synthetic CSV normalized rows, owner, transactional duplicate replay and forced rollback",
  );
  await post({ action: "erase", confirm: "DELETE", password: "invalid" }, 403);
  // Validate cascade behavior with the exact runtime role, then undo the fixture operation.
  await client.query("BEGIN; SET LOCAL ROLE routineos_app");
  try {
    await client.query("SELECT set_config('routineos.owner_id',$1,true)", [uid]);
    assert.equal((await client.query('DELETE FROM "User" WHERE id=$1',[uid])).rowCount,1);
  } finally {
    await client.query("ROLLBACK");
  }
  await post({ action: "erase", confirm: "DELETE", password: owner.password });
  for (const t of [
    "CalendarCommitment",
    "SyncReceipt",
    "DailyRoutine",
    "UserSettings",
    "Habit",
    "LifeRecord",
    "IntelligenceSnapshot",
    "AIConversation",
  ])
    assert.equal(
      (
        await client.query(
          'select count(*)::int n from "' + t + '" where "userId"=$1',
          [uid],
        )
      ).rows[0].n,
      0,
    );
  await call("backup/export", { cookie, expected: 401 });
  console.log("PASS confirmed account removal, cascades and invalidated login");
}
