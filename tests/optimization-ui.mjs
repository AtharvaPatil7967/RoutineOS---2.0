import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
const path = "intelligence/optimization",
  start = new Date(Date.now() + 8 * 86400000).toISOString().slice(0, 10);
const range = { start, length: 2, scenario: null };
const add = (i) => ({
  id: "n" + i,
  label: "Study " + i,
  kind: "study",
  minutes: 35,
  priority: 3,
  original: null,
  due: 1,
  after: null,
  required: false,
  favorite: false,
});
const gen = (settings) => ({ action: "generate", version: "7.0", settings });
const inspect = { action: "inspect", range };
const apply = (id) => ({
  action: "approve",
  id,
  strategy: "priority",
  confirm: "APPLY",
});
const restore = (id) => ({ action: "restore", id, confirm: "RESTORE" });
export async function verifyOptimization({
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
  const post = async (body, c = cookie, expected = 200) =>
    (await call(path, { method: "POST", body, cookie: c, expected })).json();
  const history = async (c = cookie) =>
    (await (await call(path, { cookie: c })).json()).items;
  await call(path, { expected: 401 });
  await call(path, { method: "POST", body: inspect, expected: 401 });
  await post({ ...inspect, owner: b }, cookie, 400);
  await post(
    { action: "approve", id: "fake", strategy: "priority" },
    cookie,
    400,
  );
  const week = (await post({ ...inspect, range: { ...range, length: 7 } }))
    .input.settings;
  for (const n of [10, 25, 50]) {
    const tasks = Array.from({ length: n }, (_, i) => ({ ...add(i), due: 6 }));
    const t = performance.now();
    const r = await post(gen({ ...week, tasks }));
    console.log(
      "Optimizer authenticated",
      n,
      "tasks ms",
      Math.round(performance.now() - t),
    );
    assert.ok(r.id && r.payload.report.candidates.length === 4);
    await post({ action: "reject", id: r.id });
  }
  const scenario = {
    key: "A",
    name: "Balanced week",
    start,
    length: 2,
    deadline: 2,
    target: 200,
    days: [0, 1],
    study: 120,
    policy: "add",
    rate: 75,
    opening: 480,
    closing: 1140,
    available: 480,
    fixed: 60,
    rest: 90,
    personal: 30,
    task: 30,
    category: "projects",
    blocks: [],
    spare: 120,
    low: 60,
    high: 80,
    iterations: 500,
    seed: 42,
    axis: "study",
    change: 30,
    shock: "loss",
    loss: 120,
  };
  const saved = (
    await (
      await call("intelligence/simulation", {
        method: "POST",
        cookie,
        body: { version: "6.0", action: "save", proposals: [scenario] },
      })
    ).json()
  ).saved;
  const handoff = { ...inspect, range: { ...range, scenario: saved } };
  const simulated = (await post(handoff)).input;
  assert.equal(simulated.settings.rate, 75);
  assert.match(simulated.reference, /Hypothetical/);
  await post(handoff, other, 409);
  const fromScenario = await post(gen(simulated.settings));
  assert.ok(fromScenario.id);
  const customFields = {
    timeBlocks: [
      { kind: "study", label: "Finished", minutes: 30 },
      { kind: "study", label: "Calculus", minutes: 90 },
    ],
    routineOsChecked: [JSON.stringify([0, "study", "Finished", 30])],
    other: "keep",
  };
  await client.query(
    `INSERT INTO "DailyPlan"(id,"userId",date,"plannedStudyHours","customFields","updatedAt") VALUES ('p7-test',$1,$2,2,$3,(now() AT TIME ZONE 'UTC')-INTERVAL '1 minute')`,
    [id, start, JSON.stringify(customFields)],
  );
  await post(handoff, cookie, 409);
  await post(apply(fromScenario.id), cookie, 409);
  const snapshot = async () =>
    (
      await client.query(
        `SELECT * FROM "DailyPlan" WHERE "userId"=$1 AND date>=$2 ORDER BY date`,
        [id, start],
      )
    ).rows;
  const first = await snapshot();
  const input = (await post(inspect)).input;
  assert.equal(input.completed[0].label, "Finished");
  assert.equal(input.settings.tasks.length, 1);
  const task = input.settings.tasks[0];
  const config = {
    ...input.settings,
    available: 180,
    personal: 30,
    rest: 30,
    tasks: [task, { ...add(1), after: task.id, required: true }],
    event: { kind: "loss", task: null, origin: "confirmed", value: 20 },
  };
  await post(
    gen({ ...config, tasks: [{ ...task, label: "overwrite" }] }),
    cookie,
    400,
  );
  const impossible = await post(gen({ ...config, available: 30 }));
  assert.equal(impossible.id, null);
  assert.equal(impossible.payload.report.status, "INFEASIBLE");
  const r = await post(gen(config));
  assert.ok(r.id);
  assert.equal(r.payload.input.source, "synthetic");
  assert.deepEqual(
    r.payload.report.candidates[0].rows.map((x) => x.day),
    [0, 1],
  );
  assert.deepEqual(await snapshot(), first);
  assert.deepEqual(await history(other), []);
  for (const action of [
    apply(r.id),
    restore(r.id),
    { action: "check", id: r.id },
    { action: "reject", id: r.id },
  ])
    await post(action, other, 404);
  await client.query("BEGIN; SET LOCAL ROLE routineos_app");
  try {
    await client.query("SELECT set_config('routineos.owner_id',$1,true)", [b]);
    for (const op of ["SELECT * FROM", "DELETE FROM"])
      assert.equal(
        (await client.query(op + ' "PlanProposal" WHERE id=$1', [r.id]))
          .rowCount,
        0,
      );
  } finally {
    await client.query("ROLLBACK");
  }
  await post({ action: "check", id: r.id });
  // Force the second day to fail after the first update on this disposable database.
  await client.query(
    `ALTER TABLE "DailyPlan" ADD CONSTRAINT p7_abort CHECK (date <> '${new Date(Date.parse(start) + 86400000).toISOString().slice(0, 10)}') NOT VALID`,
  );
  try {
    await post(apply(r.id), cookie, 503);
  } finally {
    await client.query('ALTER TABLE "DailyPlan" DROP CONSTRAINT p7_abort');
  }
  assert.deepEqual(await snapshot(), first);
  const race = await Promise.all(
    [1, 2].map(() =>
      fetch(base + "/api/" + path, {
        method: "POST",
        headers: { cookie, "Content-Type": "application/json" },
        body: JSON.stringify(apply(r.id)),
      }),
    ),
  );
  assert.deepEqual(race.map((x) => x.status).sort(), [200, 409]);
  await post(apply(r.id), cookie, 409);
  const applied = await snapshot();
  assert.equal(applied.length, 2);
  assert.equal(applied[0].id, "p7-test");
  const fields = JSON.parse(applied[0].customFields);
  assert.deepEqual(fields.routineOsChecked, customFields.routineOsChecked);
  assert.equal(fields.other, "keep");
  assert.equal((await history()).find((x) => x.id === r.id).outcome.tracked, 2);
  await post(restore(r.id));
  assert.equal((await snapshot())[0].customFields, first[0].customFields);
  assert.equal((await snapshot()).length, 1);
  const again = (await post(inspect)).input.settings;
  const timed = await post(
    gen({
      ...again,
      mode: "clock",
      opening: 540,
      closing: 810,
      blocks: [{ day: 0, start: 540, end: 580 }],
      event: {
        kind: "overrun",
        origin: "hypothetical",
        task: again.tasks[0].id,
        value: 10,
      },
    }),
  );
  const timedRow = timed.payload.report.candidates[0].rows[0];
  assert.equal(timedRow.at, 580);
  assert.equal(timedRow.minutes, 100);
  await post(apply(timed.id));
  const clockFields = JSON.parse((await snapshot())[0].customFields);
  assert.equal(clockFields.scheduleV7.tags[1].at, 580);
  clockFields.routineOsChecked.push(clockFields.scheduleV7.tags[1].key);
  await client.query(
    `UPDATE "DailyPlan" SET "customFields"=$1 WHERE id='p7-test'`,
    [JSON.stringify(clockFields)],
  );
  assert.equal(
    (await history()).find((x) => x.id === timed.id).outcome.checked,
    1,
  );
  await post(restore(timed.id), cookie, 409);
  await client.query(
    `UPDATE "DailyPlan" SET "customFields"=$1,"plannedStudyHours"=2 WHERE id='p7-test'`,
    [JSON.stringify(customFields)],
  );
  const stale = await post(gen((await post(inspect)).input.settings));
  await client.query(`UPDATE "DailyPlan" SET notes='newer' WHERE id='p7-test'`);
  await post(apply(stale.id), cookie, 409);
  const fresh = await post(gen((await post(inspect)).input.settings));
  await post(apply(fresh.id));
  await client.query(`UPDATE "DailyPlan" SET notes='later' WHERE id='p7-test'`);
  await post(restore(fresh.id), cookie, 409);
  assert.equal((await snapshot())[0].notes, "later");
  console.log(
    "PASS optimizer handoff, ownership, RLS, current versions, checked work, atomic failure, race, replay and guarded restore",
  );
  await client.query(
    `DELETE FROM "DailyPlan" WHERE id='p7-test' AND "userId"=$1`,
    [id],
  );
  assert.ok(!(await history()).some((x) => x.id === fresh.id));
  await call("intelligence/simulation", {
    method: "POST",
    cookie,
    body: { action: "delete", id: saved },
  });
  await ui(browser, base, cookie);
}
async function ui(browser, base, cookie) {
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
  const panel = page.locator("#optimizer");
  const dir = "opt-ui/";
  mkdirSync(dir, { recursive: true });
  try {
    await page.goto(base + "/dashboard");
    await page.getByRole("link", { name: /Optimize today/ }).click();
    await button("Load plan").waitFor();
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
      await page.goto(base + "/planner?date=" + start + "&optimize=1&span=2");
      await button("Load plan").click();
      await button("Add task").click();
      await panel.getByLabel("Task name").fill("Practice problems");
      await panel.getByLabel("Priority", { exact: true }).fill("5");
      await panel.getByLabel("Task minutes").fill("90");
      await panel.getByLabel("Daily capacity · min").fill("180");
      await panel.getByLabel("Assumed execution %").fill("80");
      await button("Add task").click();
      await panel.getByLabel("Task name").last().fill("Review notes");
      await button("Recovery mode").click();
      await panel.getByLabel("Due by").last().selectOption("0");
      await panel.getByLabel("Change in minutes").fill("60");
      await button("Generate recovery").click();
      await panel.locator(".op-alts button").nth(1).click();
      await panel.getByText("Before and after", { exact: true }).waitFor();
      await button("Check freshness").click();
      await panel.getByText(/Current · verified/).waitFor();
      assert.equal(
        await panel
          .locator(".op-change")
          .evaluate((el) => getComputedStyle(el).animationName),
        "none",
      );
      for (const width of [1440, 390, 320]) {
        await page.setViewportSize({
          width,
          height: width === 1440 ? 960 : 844,
        });
        await page.waitForFunction(
          () => document.documentElement.scrollWidth <= innerWidth + 1,
          undefined,
          { timeout: 3000 },
        );
        await panel.screenshot({
          path: dir + theme + "-" + width + ".png",
          animations: "disabled",
          style: ".os-bottom,.os-bar{visibility:hidden!important}",
        });
      }
      await button("Apply Plan").click();
      await button("Cancel").click();
      if (theme === "midnight") {
        await page.emulateMedia({ reducedMotion: "no-preference" });
        assert.equal(
          await panel
            .locator(".op-change")
            .evaluate((el) => getComputedStyle(el).animationName),
          "os-in",
        );
        await button("Apply Plan").click();
        await button("Confirm and apply").click();
        await button("Restore previous plan").click();
        await button("Confirm restore").click();
        await panel.getByText("Previous plan restored.").waitFor();
      } else {
        await button("Reject all").click();
        await panel.getByText(/All alternatives rejected/).waitFor();
      }
      console.log("PASS optimization UI", theme, "1440 390 320");
    }
    assert.deepEqual(errors, []);
  } catch (e) {
    console.log(await panel.getByRole("status").allTextContents());
    await page.screenshot({ path: dir + "failure.png" });
    throw e;
  } finally {
    await ctx.close();
  }
}
export async function offlineOptimizer(call, cookie) {
  const input = (
    await (await call(path, { method: "POST", cookie, body: inspect })).json()
  ).input;
  await call(path, {
    method: "POST",
    cookie,
    body: gen({ ...input.settings, tasks: [add(0)] }),
    expected: 503,
  });
  await call("plans", { cookie });
  console.log("PASS optimizer offline with manual plan access");
}
