import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { randomUUID } from "node:crypto";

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

export async function verifyLearning({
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
  const email = "learning@example.invalid";
  const cookie = (
    await call("auth/register", { method: "POST", body: { ...owner, email } })
  ).headers
    .get("set-cookie")
    .split(";")[0];
  const uid = (await sql('SELECT id FROM "User" WHERE email=$1', [email]))[0]
    .id;
  const path = "intelligence/learning";
  const get = async (route = path, c = cookie) =>
    (await call(route, { cookie: c })).json();
  const post = async (body, expected = 200, c = cookie, route = path) =>
    (await call(route, { cookie: c, method: "POST", expected, body })).json();
  const graph = (body, status = 200) =>
    post(body, status, cookie, "intelligence/memory");
  const link = (fromId, toId, relation = "PART_OF", status = 200) =>
    graph(
      { action: "connect", fromId, toId, relation, proof: "Fixture" },
      status,
    );
  await call(path, { expected: 401 });
  await call(path + "?owner=x", { cookie, expected: 400 });
  assert.equal((await get()).summary.total, 0);
  const before = (await get("intelligence/memory")).controls;
  assert.equal(before.collection || before.use, false);
  const { id } = await post({
    action: "starter",
    goal: "Data engineering",
    skill: "Pipeline design",
    first: "Identify a valid schema",
    second: "Validate an ingestion job",
  });
  const data = await get();
  const second = data.rows.find((r) => r.id !== id);
  assert.deepEqual(second.blocked, ["Identify a valid schema"]);
  assert.equal(data.source, "synthetic");
  await link(id, second.id, "REQUIRES", 409);
  const skill = data.groups.find((g) => g.kind === "Skill").id;
  for (const [kind, label] of [
    ["Task", "Write schema checks"],
    ["Resource", "SQL reference"],
    ["Milestone", "First pipeline"],
    ["Skill", "Data contracts"],
  ]) {
    const x = await graph({ action: "node", kind, label });
    if (kind === "Resource") await link(id, x.id, "RELATED_TO");
    else if (kind === "Task") await link(x.id, id);
    else {
      await link(x.id, skill);
      if (kind === "Milestone") await link(second.id, x.id);
    }
  }
  const activity = {
    action: "activity",
    nodeId: id,
    item: {
      category: "Lecture",
      date: date(0),
      minutes: 135,
      evidence: "Participation",
      completed: true,
      note: "",
    },
  };
  await post(activity, 404, other);
  await post({ ...activity, source: "user-entered" }, 400);
  await post(activity);
  assert.equal((await get()).summary.demonstrated, 0);
  const focus = await sql(
    `INSERT INTO "FocusSession"(id,"userId",date,subject,task,minutes,mode,"remainingMs",state) VALUES ('learning-test',$1,$2,'test','read',15,'focus',0,'complete') RETURNING id`,
    [uid, date(0)],
  );
  const linked = {
    ...activity,
    item: {
      ...activity.item,
      origin: "FocusSession",
      ref: focus[0].id,
      minutes: 15,
    },
  };
  await post(linked);
  await post(linked, 409);
  await sql('UPDATE "FocusSession" SET minutes=10 WHERE id=$1', [focus[0].id]);
  assert.equal((await get()).rows.find((r) => r.id === id).minutes, 135);
  const create = {
    action: "quiz",
    nodeId: id,
    title: "Data contracts",
    questions: [
      {
        kind: "choice",
        prompt: "Which constraint prevents missing values?",
        choices: ["Unique", "Not null"],
        key: "Not null",
      },
      {
        kind: "exact",
        prompt: "Name the standard query language.",
        key: "SQL",
      },
    ],
  };
  const quiz = (await post(create)).id;
  const submit = (answers) => ({
    action: "attempt",
    quiz,
    token: randomUUID(),
    answers,
    ratings: ["", ""],
  });
  assert.ok(!JSON.stringify(await get()).includes('"SQL"'));
  const trial = (body, status = 200, c = cookie) =>
    post(body, status, c, "intelligence/experiments");
  const p = {
    ...protocol,
    primary: "fraction",
    measure: "First score",
    quiz,
    start: date(2),
  };
  await trial({ action: "create", protocol: p }, 404, other);
  const lab = (await trial({ action: "create", protocol: p })).id;
  await trial({ action: "review", id: lab, version: 1 });
  await trial({ action: "activate", confirm: "START", id: lab, version: 2 });
  await trial({ action: "edit", id: lab, version: 3, protocol }, 409);
  // Move the synthetic schedule two days forward in simulated time, independent of wall clock capacity.
  const slots = (
    await sql('SELECT sequence FROM "PersonalExperiment" WHERE id=$1', [lab])
  )[0].sequence;
  await sql(
    `UPDATE "PersonalExperiment" SET protocol=jsonb_set(protocol,'{start}',to_jsonb($1::text)),sequence=$2::jsonb,state='active' WHERE id=$3 AND "userId"=$4`,
    [
      date(0),
      JSON.stringify(slots.map((s, i) => ({ ...s, day: date(i) }))),
      lab,
      uid,
    ],
  );
  const observed = async () =>
    (await get("intelligence/experiments?id=" + lab)).item.rows[0].value;
  assert.equal(await observed(), null);
  const first = submit(["Unique", "sql"]);
  await post(first, 404, other);
  const attempt = await post(first);
  assert.equal(attempt.mark.percent, 50);
  await post(first, 409);
  await post(submit(["Not null", " sql "]));
  assert.equal(await observed(), 50);
  await post({ action: "void", id: attempt.id, version: 1 });
  assert.equal(await observed(), 100);
  assert.equal((await get()).summary.demonstrated, 1);
  assert.equal(
    (await get()).observations.filter(
      (x) => x.category === "Assessment" && x.source === "synthetic",
    ).length,
    1,
  );
  await post({ ...create, previous: quiz }, 409);
  await trial({ action: "cancel", id: lab, version: 3 });
  const revised = (await post({ ...create, previous: quiz })).id;
  assert.equal((await get()).summary.demonstrated, 0);
  await post(submit(["Not null", "SQL"]), 409);
  await post({ ...submit(["Not null", "SQL"]), quiz: revised });
  assert.equal((await get()).summary.demonstrated, 1);
  const review = (
    await post({
      action: "review",
      nodeId: id,
      prompt: "Explain a data contract without notes.",
      minutes: 5,
      intervals: [1, 3, 7],
      due: date(0),
    })
  ).id;
  const rate = { action: "rate", id: review, version: 1, outcome: "Partial" };
  await post(rate, 404, other);
  const request = { action: "propose", day: date(1), budget: 40 };
  const plan = async () => {
    const { proposal } = await post(request);
    const row = (
      await sql('SELECT status,payload FROM "PlanProposal" WHERE id=$1', [
        proposal,
      ])
    )[0];
    assert.equal(row.status, "pending");
    assert.ok(row.payload.learning);
    assert.equal(
      (await sql('SELECT id FROM "DailyPlan" WHERE "userId"=$1', [uid])).length,
      0,
    );
    return (action, status = 200) =>
      post(
        {
          action,
          id: proposal,
          ...(action === "approve"
            ? {
                confirm: "APPLY",
                strategy: row.payload.report.candidates[0].strategy,
              }
            : { confirm: "RESTORE" }),
        },
        status,
        cookie,
        "intelligence/optimization",
      );
  };
  const old = await plan();
  await post(rate);
  await post(rate, 409);
  await old("approve", 409);
  const decide = await plan();
  await decide("approve");
  await decide("restore");
  assert.equal(
    (await sql('SELECT id FROM "DailyPlan" WHERE "userId"=$1', [uid])).length,
    0,
  );
  assert.deepEqual((await get("intelligence/memory")).controls, before);
  assert.equal(
    (await get(path, other)).rows.some((x) => x.id === id),
    false,
  );
  assert.equal((await get()).reviews[0].item.history.length, 1);
  await client.query("BEGIN; SET LOCAL ROLE routineos_app");
  try {
    await client.query("SELECT set_config('routineos.owner_id',$1,true)", [
      uid,
    ]);
    const count = async () =>
      (await sql('SELECT id FROM "LearningRecord" WHERE "userId"=$1', [uid]))
        .length;
    assert.ok((await count()) > 0);
    await client.query(
      "SELECT set_config('routineos.owner_id','unrelated',true)",
    );
    assert.equal(await count(), 0);
  } finally {
    await client.query("ROLLBACK");
  }
  const apiStart = performance.now();
  for (let i = 0; i < 10; i++) await get();
  console.log(
    "Learning API mean ms",
    ((performance.now() - apiStart) / 10).toFixed(2),
  );
  await ui(browser, base, cookie);
  const handson = {
    ...activity,
    nodeId: second.id,
    item: {
      ...activity.item,
      category: "Practice",
      evidence: "Project artifact",
      note: "I verified the import test.",
    },
  };
  const artifact = await post(handson);
  assert.equal((await get()).summary.demonstrated, 2);
  await post({ action: "void", id: artifact.id, version: 1 });
  assert.equal((await get()).summary.demonstrated, 1);
  await sql(
    `INSERT INTO "KnowledgeNode"(id,"userId",source,kind,label,"uniqueKey",data,"updatedAt")
 SELECT 'l10-'||i,$1,'synthetic','Objective','Practice '||i,'l10-'||i,'{"criterion":"test"}',now() FROM generate_series(1,200) i`,
    [uid],
  );
  await sql(
    `INSERT INTO "KnowledgeEdge"(id,"userId",source,"fromId","toId",relation,proof)
 SELECT 'l10-edge-'||i,$1,'synthetic','l10-'||i,$2,'PART_OF','fixture' FROM generate_series(1,200) i`,
    [uid, skill],
  );
  const start = performance.now();
  for (let i = 0; i < 5; i++) assert.equal((await get()).summary.total, 202);
  console.log(
    "Learning retrieval 202 objectives mean ms",
    ((performance.now() - start) / 5).toFixed(2),
  );
  await sql(
    `DELETE FROM "KnowledgeNode" WHERE "userId"=$1 AND id LIKE 'l10-%'`,
    [uid],
  );
  console.log(
    "PASS learning ownership, provenance, trial version, correction, guarded planner and 12 responsive theme checks",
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
async function ui(browser, base, cookie) {
  const { ctx, page } = await open(browser, base, cookie);
  const button = (name) => page.getByRole("button", { name, exact: true });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const panel = page.locator(".ls");
  mkdirSync("learn-ui", { recursive: true });
  const snap = (name) =>
    panel.screenshot({
      path: "learn-ui/" + name + ".png",
      animations: "disabled",
      style: ".os-bottom,.os-bar{visibility:hidden!important}",
    });

  const btn = (name) => panel.getByRole("button", { name, exact: true });
  const go = async (name) => btn(name).first().click();
  const fit = async () =>
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
      "Layout overflow " + JSON.stringify(page.viewportSize()),
    );
  try {
    await page.goto(base + "/goals?learning=1");
    await btn("Log activity").waitFor();
    await btn("Roadmap").focus();
    const t = performance.now();
    await page.keyboard.press("Enter");
    await panel.locator(".km-map button").first().waitFor();
    await page.evaluate(
      () =>
        new Promise((r) =>
          requestAnimationFrame(() => requestAnimationFrame(() => r(true))),
        ),
    );
    const cdp = await ctx.newCDPSession(page);
    console.log(
      "Learning roadmap render ms",
      (performance.now() - t).toFixed(1),
      "heap MiB",
      ((await cdp.send("Runtime.getHeapUsage")).usedSize / 1048576).toFixed(1),
    );
    await cdp.detach();
    await fit();
    await snap("roadmap");
    await go("Assessments");
    await panel.getByRole("combobox", { name: "Learning objective" }).selectOption({ label: "Identify a valid schema" });
    await go("Start assessment");
    await panel.getByText("Not null", { exact: true }).click();
    await go("Next question");
    await panel.getByLabel("Your answer").fill("sql");
    await snap("assessment");
    await go("Submit answers");
    await btn("Back to library").waitFor();
    await snap("result");
    await go("Reviews");
    await go("Start review");
    await panel
      .getByRole("combobox", { name: "Outcome", exact: true })
      .selectOption("Full");
    await go("Save outcome");
    await panel.getByText("History · 2").waitFor();
    await snap("reviews");
    for (const name of [
      "Evidence",
      "Plan",
      "Gaps",
      "Roadmap",
      "Reviews",
      "Assessments",
    ]) {
      await go(name);
      await page.setViewportSize({ width: 320, height: 920 });
      await fit();
    }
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

      await page.goto(base + "/goals?learning=1");
      await btn("Log activity").waitFor();
      for (const width of [1440, 390, 320]) {
        await page.setViewportSize({ width, height: 960 });
        await fit();
        await snap(theme + "-" + width);
      }
    }
    assert.deepEqual(errors, []);
  } catch (e) {
    console.log(
      "Learning UI failure",
      (await panel.innerText()).slice(0, 530),
      errors,
    );
    throw e;
  } finally {
    await ctx.close();
  }
}
