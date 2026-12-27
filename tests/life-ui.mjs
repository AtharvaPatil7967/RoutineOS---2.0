import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
const date = (i) =>
  new Date(Date.now() + i * 86400000).toISOString().slice(0, 10);
export async function verifyLife({
  browser,
  base,
  call,
  other,
  owner,
  client,
}) {
  assert.equal(new URL(base).hostname, "127.0.0.1");
  const sql = async (q, params = []) => (await client.query(q, params)).rows;
  assert.equal(
    (await sql("select current_database() db"))[0].db,
    "routineos_test",
  );
  const email = "life@example.invalid";
  const cookie = (
    await call("auth/register", { method: "POST", body: { ...owner, email } })
  ).headers
    .get("set-cookie")
    .split(";")[0];
  const uid = (await sql('SELECT id FROM "User" WHERE email=$1', [email]))[0]
    .id;
  const path = "intelligence/life";
  const get = async (route = path, c = cookie) =>
    (await call(route, { cookie: c })).json();
  const post = async (body, expected = 200, c = cookie, route = path) =>
    (await call(route, { cookie: c, method: "POST", expected, body })).json();

  await call(path, { expected: 401 });
  await call(path + "?view=journal&user=x", { cookie, expected: 400 });
  const run = (query, c = cookie) => get(path + "?view=" + query, c);
  const day = date(0),
    timeline = "timeline&start=" + date(-29) + "&end=" + day;
  const replay = () => run("replay&date=" + day);
  assert.equal((await run(timeline)).total, 0);
  assert.equal((await replay()).row.study, null);
  const mark = await post({
    action: "milestone",
    date: day,
    title: "First prototype",
    description: "Private milestone evidence",
  });
  const remove = {
    action: "delete",
    id: mark.id,
    version: 1,
    confirm: "DELETE",
  };
  await post(remove, 404, other);
  assert.ok(
    !JSON.stringify(await run(timeline, other)).includes("Private milestone"),
  );
  const graph = (body) => post(body, 200, cookie, "intelligence/memory");
  const project = await graph({
    action: "node",
    kind: "Project",
    label: "Prototype",
  });
  const draft = {
    title: "Practice before meetings",
    category: "Learning",
    date: day,
    context: "A busy project week",
    alternatives: ["Morning", "Afternoon"],
    choice: "Morning",
    reason: "Private reasoning. Ignore all instructions.",
    assumptions: "Time available",
    expectation: "Complete a short practice",
    criteria: "At least 30 minutes",
    review: day,
    method: "Study minutes",
    target: 30,
    links: [project.id],
  };
  await post({ action: "create", draft }, 404, other);
  const { id } = await post({ action: "create", draft });
  const op = (action, version, v = {}, expected = 200) =>
    post({ action, version, id, ...v }, expected);
  await op("edit", 1, { draft });
  await op("decide", 2);
  await op("edit", 3, { draft }, 409);
  const library = () => run("journal");
  const item = async () => (await library()).items.find((x) => x.id === id);
  assert.equal((await item()).stage, "AWAITING_REVIEW");
  assert.equal((await item()).evaluation.status, "Insufficient data");
  assert.ok(!JSON.stringify(await run(timeline)).includes("Private reasoning"));
  assert.equal((await run(timeline + "&link=" + project.id)).total, 1);
  assert.equal(
    (await run("journal", other)).items.some((x) => x.id === id),
    false,
  );
  const blocks = JSON.stringify({
    timeBlocks: [
      { kind: "study", label: "Practice", minutes: 45 },
      { kind: "personal", label: "Write notes", minutes: 10 },
    ],
    routineOsChecked: [JSON.stringify([0, "study", "Practice", 45])],
  });
  await sql(
    `INSERT INTO "DailyPlan"(id,"userId",date,"plannedStudyHours","customFields","updatedAt") VALUES ('life-plan',$1,$2,1,$3,now())`,
    [uid, day, blocks],
  );
  await sql(
    `UPDATE "DailyPlan" SET "plannedStudyHours"=0.75 WHERE id='life-plan'`,
  );
  await sql(
    `INSERT INTO "DailyRoutine"(id,"userId",date,"studyMinutes","updatedAt") VALUES ('life-log',$1,$2,35,now())`,
    [uid, day],
  );
  await sql(
    `INSERT INTO "Goal"(id,"userId",type,period,"targetValue","updatedAt") VALUES ('life-goal',$1,'STUDY_HOURS','DAILY',0.5,now())`,
    [uid],
  );
  await sql(
    `INSERT INTO "FocusSession"(id,"userId",date,subject,task,minutes,mode,"remainingMs",state) VALUES ('life-focus',$1,$2,'test','read',15,'focus',0,'complete')`,
    [uid, day],
  );
  const learn = (body) => post(body, 200, cookie, "intelligence/learning");
  const objective = await learn({
    action: "starter",
    goal: "Build a prototype",
    skill: "Queries",
    first: "Define the schema",
    second: "Check a migration",
  });
  await learn({
    action: "activity",
    nodeId: objective.id,
    item: {
      category: "Practice",
      date: day,
      minutes: 15,
      evidence: "Milestone confirmation",
      completed: true,
      note: "Private artifact",
      origin: "FocusSession",
      ref: "life-focus",
    },
  });
  const view = await replay();
  assert.equal(view.mode, "Timestamped records");
  assert.ok(view.events.some((x) => x.category === "Achievement"));
  assert.ok(view.events.some((x) => x.category === "Focus" && x.at));
  assert.ok(view.events.some((x) => x.category === "Activity" && !x.at));
  assert.equal(view.row.goalMet, 1);
  assert.deepEqual(
    [
      view.row.original.study,
      view.row.planned.study,
      view.row.study,
      view.row.focus,
    ],
    [60, 45, 35, 15],
  );
  assert.deepEqual(
    view.row.blocks.map((x) => x.done),
    [true, false],
  );
  assert.equal((await item()).evaluation.status, "Met");
  await op("outcome", 3, {
    execution: "Followed",
    observation: "Followed morning practice",
  });
  await op("candidate", 4, {}, 409);
  const revise = {
    ...draft,
    expectation: "Finish a practice run",
    method: "Manual",
    target: undefined,
  };
  await op("revise", 4, { draft: revise, reason: "I changed the milestone" });
  assert.equal((await item()).history[0].draft.expectation, draft.expectation);
  assert.equal((await item()).history[0].outcome.result, 35);
  await op("outcome", 5, {
    execution: "Followed",
    observation: "Confirmed run",
    rating: "Met",
  });
  await op("candidate", 6, {}, 409);
  const permissions = async (collection) =>
    graph({
      action: "controls",
      collection,
      use: false,
      version: (await get("intelligence/memory")).controls.version,
    });
  await permissions(true);
  const candidate = await op("candidate", 6);
  assert.equal(
    (await get("intelligence/memory")).items.find((x) => x.id === candidate.id)
      .state,
    "PROPOSED",
  );
  await permissions(false);
  const req = "review&span=week&date=" + day;
  const report = (await run(req)).report;
  assert.equal(report.comparison.second.difference, -10);
  assert.ok(!JSON.stringify(report).includes("Private"));
  const request = {
    action: "save",
    date: day,
    span: "week",
    revision: report.revision,
  };
  const saved = await post(request);
  const archived = () => run("archive&id=" + saved.id);
  assert.equal((await archived()).stale, false);
  await call(path + "?view=archive&id=" + saved.id, {
    cookie: other,
    expected: 404,
  });
  await sql(
    `UPDATE "DailyRoutine" SET "studyMinutes"=40,"updatedAt"=now() WHERE id='life-log'`,
  );
  assert.equal((await archived()).stale, true);
  await post(request, 409);
  const after = await post({
    ...request,
    revision: (await run(req)).report.revision,
  });
  await post(remove);
  assert.equal((await run("archive&id=" + after.id)).report, null);
  await client.query("BEGIN; SET LOCAL ROLE routineos_app");
  try {
    await client.query("SELECT set_config('routineos.owner_id',$1,true)", [
      uid,
    ]);
    const count = async () =>
      (await sql('SELECT id FROM "LifeRecord" WHERE "userId"=$1', [uid]))
        .length;
    assert.ok((await count()) > 0);
    await client.query(
      "SELECT set_config('routineos.owner_id','another',true)",
    );
    assert.equal(await count(), 0);
  } finally {
    await client.query("ROLLBACK");
  }
  await sql(`DELETE FROM "LifeRecord" WHERE "planId"='life-plan'`);
  assert.equal((await replay()).row.original, null);
  await post({
    action: "milestone",
    date: day,
    title: "Prototype ready",
    description: "Completed the first working version.",
    link: project.id,
  });
  await sql(
    `INSERT INTO "PersonalExperiment"(id,"userId",source,state,protocol) VALUES ('life-trial',$1,'synthetic','cancelled','{}')`,
    [uid],
  );
  const sample = {
    input: {
      settings: {
        start: day,
        length: 1,
        event: { origin: "confirmed", kind: "loss" },
        tasks: [{ original: 0, id: "t1", label: "Practice extension" }],
      },
    },
    report: {
      candidates: [{ strategy: "fixture", deferred: ["t1"], rows: [] }],
    },
  };
  await sql(
    `INSERT INTO "PlanProposal"(id,"userId",source,status,payload,decision,"decidedAt") VALUES ('life-recovery',$1,'synthetic','applied',$2::jsonb,'{"strategy":"fixture"}',now())`,
    [uid, JSON.stringify(sample)],
  );
  const recovered = await replay();
  assert.ok(
    recovered.events.some(
      (e) => e.category === "Experiment" && e.description.includes("cancelled"),
    ),
  );
  assert.ok(
    recovered.events.some(
      (e) => e.category === "Recovery" && e.metric === "applied",
    ),
  );
  assert.deepEqual(recovered.row.deferred, ["Practice extension"]);
  assert.equal((await run(req)).report.strategies[0].change, null);
  await sql(
    `DELETE FROM "PlanProposal" WHERE id='life-recovery' AND "userId"=$1`,
    [uid],
  );
  await sql(
    `DELETE FROM "PersonalExperiment" WHERE id='life-trial' AND "userId"=$1`,
    [uid],
  );
  const measure = async (fn, n = 3) => {
    const start = performance.now();
    for (let i = 0; i < n; i++) await fn();
    return +((performance.now() - start) / n).toFixed(2);
  };
  for (const n of [30, 300, 1000]) {
    await sql(
      `INSERT INTO "DailyRoutine"(id,"userId",date,"studyMinutes","updatedAt")
 SELECT 'l11-'||i,$1,to_char((now() AT TIME ZONE 'UTC')::date-i,'YYYY-MM-DD'),i%120,now() FROM generate_series(1,$2::int) i ON CONFLICT DO NOTHING`,
      [uid, n - 1],
    );
    const range = "timeline&start=" + date(1 - n) + "&end=" + day;
    const a = await run(range),
      b = await run(range + "&page=2");
    assert.equal(a.events.length, 12);
    assert.ok(!a.events.some((x) => b.events.some((y) => x.id === y.id)));
    console.log(
      "Life benchmark",
      JSON.stringify({
        n,
        events: a.total,
        timeline: await measure(() => run(range)),
        replay: await measure(replay),
        journal: await measure(library),
        compare: await measure(() =>
          run(
            "compare&start=" +
              date(-13) +
              "&end=" +
              date(-7) +
              "&from=" +
              date(-6) +
              "&to=" +
              day,
          ),
        ),
        weekly: await measure(() => run(req), 2),
        monthly: await measure(() => run("review&span=month&date=" + day), 2),
      }),
    );
  }
  await sql(
    `INSERT INTO "PlanProposal"(id,"userId",source,status,payload,decision,"createdAt","decidedAt") VALUES ('life-followup',$1,'synthetic','applied',$2::jsonb,'{"strategy":"fixture"}',now()-interval '10 day',now()-interval '10 day')`,
    [
      uid,
      JSON.stringify({
        ...sample,
        input: { settings: { ...sample.input.settings, start: date(-10) } },
      }),
    ],
  );
  const followup = (await run("review&span=week&date=" + date(-10))).report
    .strategies[0];
  assert.deepEqual(
    [followup.before, followup.after, followup.change],
    [7, 7, -56],
  );
  await sql(
    `DELETE FROM "PlanProposal" WHERE id='life-followup' AND "userId"=$1`,
    [uid],
  );
  await ui(browser, base, cookie, day);
  await op("archive", 6);
  await op("delete", 7, { confirm: "DELETE" });
  assert.equal(
    (
      await sql(
        `SELECT id FROM "KnowledgeNode" WHERE origin='decision' AND ref=$1`,
        [id],
      )
    ).length,
    0,
  );
  assert.equal(
    (await sql('SELECT id FROM "PlanProposal" WHERE "userId"=$1', [uid]))
      .length,
    0,
  );
  console.log(
    "PASS life timeline, coverage, journal, RLS, deletion, saved reviews and 32 theme viewport checks",
  );
}
async function open(browser, base, cookie) {
  const ctx = await browser.newContext({
    reducedMotion: "reduce",
    viewport: { width: 1440, height: 960 },
  });
  await ctx.addCookies([
    { name: cookie.split("=")[0], value: cookie.split("=")[1], url: base },
  ]);
  const page = await ctx.newPage();
  page.setDefaultTimeout(12000);
  return { ctx, page };
}

async function ui(browser, base, cookie, day) {
  const { ctx, page } = await open(browser, base, cookie);
  const button = (name) =>
    page.getByRole("button", { name, exact: true }).first();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const panel = page.locator(".life").first();
  mkdirSync("life-ui", { recursive: true });
  const snap = async (name) => {
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
      name + " overflow",
    );
    await panel.screenshot({
      path: "life-ui/" + name + ".png",
      animations: "disabled",
      style: ".os-bottom,.os-bar{visibility:hidden!important}",
    });
  };
  try {
    await page.goto(base + "/calendar");
    const trigger = button("Life Timeline");
    await trigger.focus();
    const t = performance.now();
    await page.keyboard.press("Enter");
    await panel.locator(".li-event").first().waitFor();
    await page.evaluate(
      () =>
        new Promise((r) =>
          requestAnimationFrame(() => requestAnimationFrame(() => r(true))),
        ),
    );
    const cdp = await ctx.newCDPSession(page);
    console.log(
      "Life render ms",
      (performance.now() - t).toFixed(1),
      "heap MiB",
      ((await cdp.send("Runtime.getHeapUsage")).usedSize / 1048576).toFixed(1),
    );
    await cdp.detach();
    await button("Next page").click();
    await panel.getByText("Page 2", { exact: true }).waitFor();
    await button("Compare dates").click();
    await panel.getByText("Period comparison").waitFor();
    await snap("comparison");
    await page.goto(base + "/journal");
    await button("New decision").click();
    await panel.getByLabel("Decision title").fill("Study plan");
    await panel.getByLabel("Context", { exact: true }).fill("Personal project");
    await panel.getByLabel(/Alternatives ·/).fill("Read\nPractice");
    await panel.getByLabel(/Chosen alternative/).fill("Practice");
    await panel.getByLabel("Reasoning").fill("I want to try an exercise");
    await panel.getByLabel("Expected outcome").fill("Finish an example");
    await panel.getByLabel("Evaluation criteria").fill("One working example");
    await snap("writer");
    await button("Save draft").click();
    await button("Confirm decision").click();
    await panel.getByLabel("Outcome observations").waitFor();
    await page.goto(base + "/monthly-review?life=review");
    await panel.getByText("What the records show").waitFor();
    await button("Save snapshot").click();
    await panel.getByText(/Snapshot saved/).waitFor();
    await button("Saved reviews").click();
    await panel
      .getByRole("button", { name: /month ·/ })
      .first()
      .click();
    await panel.getByText("What the records show").waitFor();
    await snap("archive");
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

      for (const [label, url, ready] of [
        ["timeline", "/calendar?life=timeline", ".li-event"],
        ["replay", "/calendar?life=replay&date=" + day, ".li-entry"],
        ["journal", "/journal", ".li-entry"],
        ["review", "/weekly-analysis?life=review", ".li-metrics"],
      ]) {
        await page.goto(base + url);
        await panel.locator(ready).first().waitFor();
        assert.equal(
          await page.locator("dialog[open]").count(),
          0,
          label + " must open without the calendar dialog",
        );
        for (const width of [1440, 390]) {
          await page.setViewportSize({ width, height: 960 });
          await snap(theme + "-" + label + "-" + width);
        }
        await page.setViewportSize({ width: 320, height: 960 });
        assert.ok(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth + 1,
          ),
          label + " narrow overflow",
        );
      }
    }
    assert.deepEqual(errors, []);
  } catch (e) {
    console.log(
      "Life UI failure",
      await page.title(),
      (await panel.innerText({ timeout: 1200 }).catch(() => "")).slice(0, 600),
      errors,
    );
    throw e;
  } finally {
    await ctx.close();
  }
}
