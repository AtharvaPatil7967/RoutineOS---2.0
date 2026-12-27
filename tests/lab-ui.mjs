import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
const path = "intelligence/experiments";
const date = (i) =>
  new Date(Date.now() + 86400000 * i).toISOString().slice(0, 10);
const protocol = {
  template: 0,
  title: "Study timing",
  a: "Morning study",
  b: "Evening study",
  primary: "study",
  secondary: null,
  question: "How does morning study compare with evening study?",
  hypothesis: "Strategy A will produce a higher daily outcome than strategy B.",
  eligibility: "Ordinary study days with time for either strategy.",
  measure: "Practice items completed",
  start: date(28),
  pairs: 8,
  gap: 0,
  method: "blocked",
  manual: "",
  minimum: 6,
  threshold: 10,
  minutes: 25,
  available: 1440,
  fixed: 0,
  rest: 480,
  personal: 120,
  analysis: "assigned-mean-difference-v1",
};
const postFor =
  (call, cookie) =>
  async (body, expected = 200, c = cookie) =>
    (await call(path, { method: "POST", body, cookie: c, expected })).json();
export async function offlineLab(call, cookie) {
  const post = postFor(call, cookie);
  const { id } = await post({ action: "create", protocol });
  await post({ action: "review", id, version: 1 }, 503);
  await post({ action: "cancel", id, version: 1 });
  await post({ action: "delete", id, version: 2 });
  console.log("Lab offline draft, cancellation and deletion passed");
}
export async function verifyLab({
  browser,
  base,
  call,
  cookie,
  other,
  client,
  id,
  b,
}) {
  assert.equal(new URL(base).hostname, "127.0.0.1");
  const sql = async (q, params = []) => (await client.query(q, params)).rows;
  assert.equal(
    (await sql("SELECT current_database() AS db"))[0].db,
    "routineos_test",
  );
  const post = postFor(call, cookie);
  const get = async (key) =>
    (await (await call(path + "?id=" + key, { cookie })).json()).item;
  await call(path, { expected: 401 });
  await call(path + "?owner=x", { cookie, expected: 400 });
  await post({ action: "create", protocol, source: "user-entered" }, 400);
  await post(
    { action: "create", protocol: { ...protocol, a: protocol.b } },
    400,
  );
  const schedule = () =>
    sql('SELECT * FROM "DailyPlan" WHERE "userId"=$1 ORDER BY id', [id]);
  const prior = await schedule();
  const bad = (
    await post({ action: "create", protocol: { ...protocol, available: 600 } })
  ).id;
  await post({ action: "review", id: bad, version: 1 }, 409);
  await post({ action: "edit", id: bad, version: 1, protocol });
  assert.equal((await get(bad)).revision, 2);
  await post(
    { action: "activate", id: bad, version: 2, confirm: "START" },
    409,
  );
  await post({ action: "review", id: bad, version: 2 });
  await post({ action: "activate", id: bad, version: 3, confirm: "START" });
  const clash = (await post({ action: "create", protocol })).id;
  await post({ action: "review", id: clash, version: 1 }, 409);
  await post({ action: "delete", id: clash, version: 1 });
  await call(path + "?id=" + bad, { cookie: other, expected: 404 });
  await post({ action: "cancel", id: bad, version: 4 }, 404, other);
  await post({ action: "edit", id: bad, version: 4, protocol }, 409);
  await post({ action: "evaluate", id: bad, version: 4 }, 409);
  await client.query("BEGIN; SET LOCAL ROLE routineos_app");
  try {
    await sql("SELECT set_config('routineos.owner_id',$1,true)", [b]);
    for (const op of ["SELECT * FROM", "DELETE FROM"])
      assert.equal(
        (await client.query(op + ' "PersonalExperiment" WHERE id=$1', [bad]))
          .rowCount,
        0,
      );
  } finally {
    await client.query("ROLLBACK");
  }
  for (const [i, action] of ["pause", "resume", "cancel"].entries())
    await post({ action, id: bad, version: 4 + i });
  await post({ action: "resume", id: bad, version: 7 }, 409);
  await post({ action: "delete", id: bad, version: 7 });
  await ui(browser, base, cookie, false);
  for (const pairs of [8, 14, 28]) {
    const key = (
      await post({ action: "create", protocol: { ...protocol, pairs } })
    ).id;
    const act = (action, version, extra = {}, status = 200) =>
      post({ id: key, version, action, ...extra }, status);
    await sql(
      "UPDATE \"PersonalExperiment\" SET protocol=jsonb_set(protocol,'{seed}','17') WHERE id=$1 AND \"userId\"=$2",
      [key, id],
    );
    const t = performance.now();
    await act("review", 1);
    const review = performance.now() - t;
    await act("activate", 2, { confirm: "START" });
    const initial = await get(key);
    assert.equal(initial.source, "synthetic");
    // Advance a disposable synthetic trial into the past, keeping the seeded labels.
    const start = -480;
    const slots = initial.rows.map(({ assigned }, i) => ({
      day: date(start + i),
      assigned,
    }));
    const entries = {};
    for (const [i, { day, assigned }] of slots.entries()) {
      entries[day] = {
        followed: assigned,
        missed: false,
        deviation: false,
        note: "",
        amount: null,
        total: null,
      };
      await sql(
        'INSERT INTO "DailyRoutine" (id,"userId",date,"studyMinutes","updatedAt") VALUES ($1,$2,$3,$4,now())',
        [
          "lab-source-" + i,
          id,
          day,
          60 + Math.floor(i / 2) + (assigned === "A" ? 15 : 0),
        ],
      );
    }
    await sql(
      `UPDATE "PersonalExperiment" SET protocol=jsonb_set(protocol,'{start}',to_jsonb($1::text)),sequence=$2::jsonb,"approvedAt"=$3::timestamp,state='active',entries=$4::jsonb WHERE id=$5 AND "userId"=$6`,
      [
        date(start),
        JSON.stringify(slots),
        date(start - 1),
        JSON.stringify(pairs === 8 ? {} : entries),
        key,
        id,
      ],
    );
    let v = 3;
    if (pairs === 8) {
      for (const [day, entry] of Object.entries(entries)) {
        const extra = { day, entry, replace: false };
        await act("record", v++, extra);
        if (v === 4) {
          await act("record", v, extra, 409);
          await act("record", v - 1, extra, 409);
        }
      }
    }
    await act("complete", v++);
    const t1 = performance.now();
    const closed = await get(key);
    const aggregate = performance.now() - t1;
    assert.equal(closed.rows.length, 2 * pairs);
    const t2 = performance.now();
    await act("evaluate", v++);
    const evaluate = performance.now() - t2;
    const x = await get(key);
    assert.equal(x.report.status, "SUPPORTED_DIFFERENCE");
    assert.equal(x.report.effect, 15);
    assert.equal(x.report.review, "A");
    const bytes = (
      await sql(
        'SELECT pg_column_size(x) AS bytes FROM "PersonalExperiment" x WHERE id=$1',
        [key],
      )
    )[0].bytes;
    console.log(
      "Lab authenticated ms and storage",
      JSON.stringify({ days: 2 * pairs, review, aggregate, evaluate, bytes }),
    );
    let memory;
    if (pairs === 8) {
      if (process.env.ROUTINEOS_MEMORY === "1")
        memory = await (
          await import("./memory-ui.mjs")
        ).trialMemory(call, cookie, key);
      await measurements({ sql, id, day: slots[0].day, key, get, post });
      assert.equal(x.report.test.p, 0.0078125);
      assert.equal(x.report.b.mean, 63.5);
      await act("evaluate", v, {}, 409);
      await act("propose", v, {}, 400);
      await ui(browser, base, cookie, true);
      const { proposal } = await act("propose", v, { confirm: "PREVIEW" });
      const pending = (
        await sql(
          'SELECT status,payload FROM "PlanProposal" WHERE id=$1 AND "userId"=$2',
          [proposal, id],
        )
      )[0];
      assert.equal(pending.status, "pending");
      assert.ok(
        pending.payload.input.settings.tasks.some(
          (x) => x.label === protocol.a && x.required,
        ),
      );
      assert.deepEqual(await schedule(), prior);
      await call("intelligence/optimization", {
        cookie,
        method: "POST",
        body: { action: "check", id: proposal },
      });
      await sql(
        'UPDATE "DailyRoutine" SET "studyMinutes"=18 WHERE id=$1 AND "userId"=$2',
        ["lab-source-0", id],
      );
      assert.equal((await get(key)).report, null);
      await call("intelligence/optimization", {
        cookie,
        method: "POST",
        body: {
          action: "approve",
          id: proposal,
          confirm: "APPLY",
          strategy: pending.payload.report.candidates[0].strategy,
        },
        expected: 409,
      });
      await sql('DELETE FROM "PlanProposal" WHERE id=$1 AND "userId"=$2', [
        proposal,
        id,
      ]);
      await act("propose", v, { confirm: "PREVIEW" }, 409);
      if (memory)
        await sql(
          `UPDATE "DailyRoutine" SET "studyMinutes"=60 WHERE "userId"=$1 AND id LIKE 'lab-source-%'`,
          [id],
        );
      await act("evaluate", ++v);
      if (memory) {
        const postMemory = async (body, expected = 200) =>
          (
            await call("intelligence/memory", {
              cookie,
              method: "POST",
              body,
              expected,
            })
          ).json();
        const finding = await postMemory({
          action: "candidate",
          origin: "experiment",
          ref: key,
        });
        const detail = (
          await (await call("intelligence/memory", { cookie })).json()
        ).items.find((x) => x.id === finding.id);
        assert.equal(detail.data.result, "INCONCLUSIVE");
        await postMemory({ action: "confirm", id: finding.id, version: 1 });
        await postMemory(
          { action: "activate", id: finding.id, version: 2 },
          409,
        );
      }
      v++;
    }
    await sql(
      `DELETE FROM "DailyRoutine" WHERE id LIKE 'lab-source-%' AND "userId"=$1`,
      [id],
    );
    const cleared = await get(key);
    assert.equal(cleared.report, null);
    await act("evaluate", cleared.version);
    assert.equal((await get(key)).report.status, "NO_RESULTS");
    if (memory)
      await (
        await import("./memory-ui.mjs")
      ).trialMemory(call, cookie, key, memory);
    await act("delete", cleared.version + 1);
  }
  assert.deepEqual(await schedule(), prior);
  console.log(
    "Lab lifecycle, cross-owner, trigger refresh, missing, approval and 12 responsive checks passed",
  );
}
async function ui(browser, base, cookie, results) {
  const ctx = await browser.newContext({
    reducedMotion: "reduce",
    viewport: { width: 1440, height: 960 },
  });
  await ctx.addCookies([
    { name: cookie.split("=")[0], value: cookie.split("=")[1], url: base },
  ]);
  const page = await ctx.newPage(),
    errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.setDefaultTimeout(10000);
  const button = (name) => page.getByRole("button", { name, exact: true });
  const panel = page.locator(".lab");
  const dir = "lab-ui/";
  mkdirSync(dir, { recursive: true });
  try {
    const snap = async (name) =>
      panel.screenshot({
        path: dir + name + ".png",
        animations: "disabled",
        style: ".os-bottom,.os-bar{visibility:hidden!important}",
      });
    if (!results) {
      await page.goto(base + "/experiments");
      await panel.getByText("Study timing", { exact: true }).click();
      await button("Configure schedule").click();
      await button("Save draft").waitFor();
      await snap("creation");
      await button("Save draft").click();
      await button("Review assignments").click();
      await button("Approve protocol").waitFor();
      await snap("calendar");
      await button("Approve protocol").click();
      await button("Pause").click();
      await button("Resume").click();
      await button("Pause").waitFor();
      page.on("dialog", (d) => d.accept());
      await button("Cancel experiment").click();
      await panel
        .getByText("Experiment stopped")
        .or(panel.getByText("cancelled", { exact: true }))
        .first()
        .waitFor();
      await button("Delete").click();
      await panel.getByText("Choose a template").waitFor();
      await snap("library");
    } else {
      for (const [theme, name] of Object.entries({
        forest: "Emerald Forest",
        violet: "Cosmic Violet",
        daylight: "Daylight Studio",
        midnight: "Midnight Aurora",
      })) {
        await page.setViewportSize({ width: 1440, height: 960 });
        await page.goto(base + "/settings");
        const update = page.waitForResponse(
          (r) =>
            r.url().endsWith("/api/settings") && r.request().method() === "PUT",
        );
        await button(name).click();
        assert.ok((await update).ok());
        await page.goto(base + "/experiments");
        await button("Prepare planner proposal").waitFor();
        assert.match(await panel.innerText(), /0\.0078125/);
        await panel.locator(".lab-chart button").nth(2).click();
        assert.match(await panel.locator("output").innerText(), /61 min/);
        for (const width of [1440, 390, 320]) {
          await page.setViewportSize({ width, height: 960 });
          assert.ok(
            await page.evaluate(
              () => document.documentElement.scrollWidth <= innerWidth + 1,
            ),
            theme + " " + width,
          );
          await snap(theme + "-" + width);
        }
      }
      await panel.getByText("Evidence by date").click();
      await panel.locator(".lab-evidence").first().waitFor();
      await panel.locator(".lab-calendar button").first().click();
      await button("Save correction").waitFor();
    }
    assert.deepEqual(errors, []);
  } catch (e) {
    console.log((await panel.innerText()).slice(0, 550), errors);
    throw e;
  } finally {
    await ctx.close();
  }
}

// Disposable fixtures for every measurement adapter. Copy a closed synthetic
// window for each endpoint so approved protocols never need to be edited.
async function measurements({ sql, id, day, key, get, post }) {
  const blocks = [
    { kind: "study", label: "Read", minutes: 35 },
    { kind: "study", label: "Review", minutes: 25 },
    { kind: "break", label: "Tea", minutes: 5 },
  ];
  const tags = blocks.map((b, i) => ({
    id: "t" + i,
    locked: false,
    key: JSON.stringify([i, b.kind, b.label, b.minutes]),
    after: null,
    priority: 2,
    due: day,
    required: false,
    favorite: false,
    at: null,
  }));
  const scheduleV7 = {
    tags,
    first: day,
    last: day,
    rest: 0,
    personal: 0,
    fixed: 0,
    available: 1440,
    opening: 0,
    closing: 1440,
    busy: [],
  };
  const data = {
    timeBlocks: blocks,
    routineOsChecked: [tags[0].key],
    scheduleV7,
  };
  await sql(
    `INSERT INTO "DailyPlan" (id,"userId",date,"customFields","plannedStudyHours","updatedAt") VALUES ('lab-plan',$1,$2,$3,2,now())`,
    [id, day, JSON.stringify(data)],
  );
  const payload = {
    input: { settings: { event: { kind: "missed" }, start: day } },
    report: {
      candidates: [{ strategy: "priority", rows: [{ day: 0, id: "t0" }] }],
    },
  };
  await sql(
    `INSERT INTO "PlanProposal"(id,"userId",source,status,payload,decision) VALUES ('lab-recovery',$1,'synthetic','applied',$2::jsonb,'{"strategy":"priority"}')`,
    [id, JSON.stringify(payload)],
  );
  await sql(
    `INSERT INTO "FocusSession"(id,"userId",date,subject,task,minutes,mode,"remainingMs",state) SELECT 'lab-'||s,$1,$2,'study','read',25,'focus',0,s FROM unnest(ARRAY['complete','cancelled','active']) s`,
    [id, day],
  );
  await sql(
    `INSERT INTO "Habit"(id,"userId",name,weekdays,"startDate") VALUES('lab-habit',$1,'read','{1}',$2)`,
    [id, day],
  );
  await sql(
    `INSERT INTO "HabitCheck"("habitId",date,state) VALUES('lab-habit',$1,'missed')`,
    [day],
  );
  await sql(
    `INSERT INTO "Goal"(id,"userId",period,type,"targetValue","updatedAt") VALUES ('lab-goal',$1,'DAILY','STUDY_HOURS',3,now()) ON CONFLICT DO NOTHING`,
    [id],
  );
  const gid = (
    await sql(
      `SELECT id FROM "Goal" WHERE "userId"=$1 AND type='STUDY_HOURS' AND period='DAILY'`,
      [id],
    )
  )[0].id;
  await sql(
    `INSERT INTO "GoalRevision"("goalId","effectiveDate","targetValue") VALUES ($1,$2,4)`,
    [gid, day],
  );
  for (const [primary, expected] of Object.entries({
    recovery: 100,
    tasks: 50,
    goal: 25,
    habits: 0,
    focus: 50,
    execution: 50,
    fraction: 75,
    count: 0,
  })) {
    const trial = "lab-" + primary;
    await sql(
      `INSERT INTO "PersonalExperiment"(id,"userId",source,state,protocol,sequence,"approvedAt") SELECT $1,"userId",source,'completed',protocol||$2::jsonb,sequence,"approvedAt" FROM "PersonalExperiment" WHERE id=$3 AND "userId"=$4 AND source='synthetic'`,
      [trial, JSON.stringify({ primary, secondary: "study" }), key, id],
    );
    if (["fraction", "count"].includes(primary)) {
      const entry = {
        followed: "B",
        deviation: false,
        missed: false,
        note: "",
        amount: primary === "count" ? 0 : 3,
        total: primary === "count" ? null : 4,
      };
      await post({
        action: "record",
        id: trial,
        version: 1,
        day,
        entry,
        replace: false,
      });
    }
    const x = await get(trial);
    assert.equal(x.rows[0].value, expected, primary);
    assert.equal(x.rows[0].secondary, 60);
    if (primary === "fraction") {
      const entry = {
        followed: null,
        deviation: false,
        missed: true,
        note: "",
        amount: null,
        total: null,
      };
      await post({
        action: "record",
        id: trial,
        version: 2,
        day,
        entry,
        replace: true,
      });
      const missed = (await get(trial)).rows[0];
      assert.equal(missed.value, null);
      assert.equal(missed.secondary, null);
      await post({ action: "removeEntry", id: trial, version: 3, day });
      assert.equal((await get(trial)).rows[0].secondary, 60);
    }
    await sql('DELETE FROM "PersonalExperiment" WHERE id=$1 AND "userId"=$2', [
      trial,
      id,
    ]);
  }
  await sql(
    `DELETE FROM "GoalRevision" WHERE "goalId"=$1 AND "effectiveDate"=$2`,
    [gid, day],
  );
  await sql(`DELETE FROM "Goal" WHERE id='lab-goal' AND "userId"=$1`, [id]);
  await sql(`DELETE FROM "Habit" WHERE id='lab-habit' AND "userId"=$1`, [id]);
  await sql(
    `DELETE FROM "FocusSession" WHERE id LIKE 'lab-%' AND "userId"=$1`,
    [id],
  );
  await sql(
    `DELETE FROM "PlanProposal" WHERE id='lab-recovery' AND "userId"=$1`,
    [id],
  );
  await sql(`DELETE FROM "DailyPlan" WHERE id='lab-plan' AND "userId"=$1`, [
    id,
  ]);
  console.log(
    "Lab automatic and manual measurements, correction and removal passed",
  );
}
