import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";

const path = "intelligence/simulation";
const sample = {
  key: "A",
  name: "Balanced week",
  start: new Date(Date.now() + 86400000).toISOString().slice(0, 10),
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
const run = { action: "run", version: "6.0", proposals: [sample] };
export async function measureSimulation(call, cookie, n) {
  const body = {
    ...run,
    proposals: ["A", "B", "C"].map((key, i) => ({
      ...sample,
      key,
      length: 7,
      deadline: 7,
      days: [0, 1, 2, 3, 4, 5, 6],
      target: 900,
      study: 120 + i * 15,
      iterations: 5000,
      opening: 0,
      closing: 1440,
      available: 1440,
    })),
  };
  const start = performance.now();
  const { report } = await (
    await call(path, { method: "POST", cookie, body })
  ).json();
  const elapsed = Math.round(performance.now() - start);
  assert.ok(
    report.results.length === 3 &&
      report.results.every((r) => r.uncertainty?.iterations === 5000),
  );
  console.log("Simulation authenticated", n, "routines ms", elapsed);
}
export async function verifySimulation({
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
    (await call(path, { cookie: c, method: "POST", body, expected })).json();
  const list = async (c = cookie) => {
    const r = await call(path, { cookie: c });
    assert.match(r.headers.get("cache-control"), /no-store/);
    return (await r.json()).items;
  };
  await call(path, { expected: 401 });
  await call(path, { method: "POST", body: run, expected: 401 });
  await call(path + "?owner=x", { cookie, expected: 400 });
  for (const x of [
    { owner: b },
    { proposals: [{ ...sample, iterations: 5001 }] },
    { proposals: [{ ...sample, study: -1 }] },
    { proposals: [{ ...sample, source: "synthetic" }] },
  ])
    await post({ ...run, ...x }, cookie, 400);
  await client.query(
    `INSERT INTO "DailyRoutine"(id,"userId",date,"studyMinutes","updatedAt")
 SELECT 'p6-'||i,$1,to_char((now() AT TIME ZONE 'UTC')::date-i,'YYYY-MM-DD'),90,(now() AT TIME ZONE 'UTC') - INTERVAL '1 minute'
 FROM generate_series(1,30) i ON CONFLICT DO NOTHING`,
    [id],
  );
  const original = async () =>
    (
      await client.query(
        `SELECT to_jsonb(r) AS value FROM "DailyRoutine" r WHERE "userId"=$1 UNION ALL SELECT to_jsonb(p) FROM "DailyPlan" p WHERE "userId"=$1 UNION ALL SELECT to_jsonb(g) FROM "Goal" g WHERE "userId"=$1 ORDER BY value`,
        [id],
      )
    ).rows;
  const records = await original();
  const empty = (
    await post(
      { ...run, proposals: [{ ...sample, rate: null, low: null }] },
      other,
    )
  ).report;
  assert.equal(empty.results[0].base.completed, null);
  assert.equal(empty.results[0].uncertainty, null);
  const linked = {
    ...run,
    proposals: [
      {
        ...sample,
        start: new Date().toISOString().slice(0, 10),
        target: null,
        length: 1,
        deadline: 1,
        days: [0],
      },
    ],
  };
  const missing = await post(linked, other, 400);
  assert.match(missing.error, /No current weekly/);
  await client.query(
    `INSERT INTO "Goal" (id,"userId",type,period,"targetValue","updatedAt") VALUES ('p6-week',$1,'STUDY_HOURS','WEEKLY',11,(now() AT TIME ZONE 'UTC') - INTERVAL '1 minute')`,
    [b],
  );
  const week = (await post(linked, other)).report;
  assert.equal(week.goal.target, 660);
  assert.equal(week.results[0].base.observed, 0);
  await client.query(
    `UPDATE "Goal" SET "updatedAt"=(now() AT TIME ZONE 'UTC') + INTERVAL '1 minute' WHERE id='p6-week' AND "userId"=$1`,
    [b],
  );
  await post(linked, other, 409);
  await post(linked, cookie, 400);
  await client.query(`DELETE FROM "Goal" WHERE id='p6-week' AND "userId"=$1`, [
    b,
  ]);
  const save = { ...run, action: "save" };
  const { report, saved } = await post(save);
  assert.equal(report.source, "synthetic");
  assert.ok(!("owner" in report) && !JSON.stringify(report).includes(id));
  assert.deepEqual((await list())[0].report, report);
  assert.deepEqual(await list(other), []);
  await post({ ...save, id: saved }, other, 404);
  await post({ action: "delete", id: saved }, other, 404);
  await client.query("BEGIN; SET LOCAL ROLE routineos_app");
  try {
    await client.query("SELECT set_config('routineos.owner_id',$1,true)", [b]);
    for (const op of ["SELECT * FROM", "DELETE FROM", "UPDATE"]) {
      const clause = op === "UPDATE" ? " SET stale=true" : "";
      assert.equal(
        (
          await client.query(
            op + ' "SimulationScenario"' + clause + " WHERE id=$1",
            [saved],
          )
        ).rowCount,
        0,
      );
    }
  } finally {
    await client.query("ROLLBACK");
  }
  assert.equal(
    (
      await post({
        ...save,
        id: saved,
        proposals: [{ ...sample, name: "Edited" }],
      })
    ).saved,
    saved,
  );
  assert.equal((await list())[0].input.name, "Edited");
  assert.deepEqual(await original(), records);
  await client.query(
    `UPDATE "DailyRoutine" SET "studyMinutes"=91 WHERE id='p6-25' AND "userId"=$1`,
    [id],
  );
  assert.ok((await list())[0].stale);
  await client.query(
    `DELETE FROM "DailyRoutine" WHERE id LIKE 'p6-%' AND "userId"=$1`,
    [id],
  );
  assert.equal((await list())[0].report, null);
  assert.deepEqual((await post({ action: "delete", id: saved })).items, []);
  console.log(
    "PASS simulation API, ownership, immutable sources, RLS, stale and redacted snapshots",
  );
  const ctx = await browser.newContext({
    viewport: { width: 1440, height: 960 },
    reducedMotion: "reduce",
  });
  await ctx.addCookies([
    { name: cookie.split("=")[0], value: cookie.split("=")[1], url: base },
  ]);
  const page = await ctx.newPage(),
    errors = [];
  const button = (name) => page.getByRole("button", { name, exact: true });
  page.on("pageerror", (e) => errors.push(e.message));
  page.setDefaultTimeout(9000);
  const root = "sim-ui/";
  mkdirSync(root, { recursive: true });
  try {
    await page.goto(base + "/dashboard");
    await page.getByRole("link", { name: /Open Simulation Studio/ }).click();
    await button("Run simulation").click();
    await page.locator(".ss-result").waitFor();
    await button("Save copy").click();
    await button("Edit saved").click();
    await page.getByLabel("Scenario name").fill("Study sprint");
    await button("Update saved").click();
    await page
      .locator(".ss-saved")
      .getByText("Study sprint", { exact: true })
      .waitFor();
    await button("View snapshot").click();
    await page.locator(".ss-saved .ss-result").waitFor();
    page.once("dialog", (d) => d.accept());
    await page
      .locator(".ss-saved")
      .getByRole("button", { name: "Delete", exact: true })
      .click();
    await page.getByText("Saved scenario deleted.").waitFor();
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
      await page.goto(base + "/simulation");
      await page.getByText("Uncertainty experiment", { exact: true }).click();
      await page.getByLabel("Minimum %").fill("60");
      await page.getByLabel("Maximum %").fill("95");
      await page.getByLabel("Trials · 0 is off").fill("500");
      await button("Add alternative").click();
      await page.getByLabel("Study min / selected day").fill("180");
      await button("Run comparison").click();
      await page.locator(".ss-compare").waitFor();
      await page
        .getByText(/500 trials/)
        .first()
        .waitFor();
      assert.equal(
        await page
          .locator(".ss-output")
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
          { timeout: 3500 },
        );
        await page.locator(".ss").screenshot({
          path: root + theme + "-" + width + ".png",
          animations: "disabled",
          style: ".os-bottom,.os-bar{visibility:hidden!important}",
        });
      }
      console.log("PASS Simulation Studio", theme, "1440, 390, 320");
    }
    await page.emulateMedia({ reducedMotion: "no-preference" });
    assert.equal(
      await page
        .locator(".ss-output")
        .evaluate((el) => getComputedStyle(el).animationName),
      "os-in",
    );
    await page.getByLabel("Available min", { exact: true }).fill("60");
    await button("Run comparison").click();
    await page.getByText("Resolve hard constraints before sampling.").waitFor();
    assert.deepEqual(errors, []);
  } catch (e) {
    console.error(
      "Studio failure",
      await page.locator(".ss-feedback").allTextContents(),
    );
    await page.screenshot({ path: root + "failure.png" });
    throw e;
  } finally {
    await ctx.close();
  }
}
export async function offlineSimulation(ctx, base, call, cookie) {
  await call(path, { cookie });
  await call(path, { method: "POST", body: run, cookie, expected: 503 });
  const page = await ctx.newPage();
  await page.goto(base + "/simulation");
  await page
    .getByRole("button", { name: "Run simulation", exact: true })
    .click();
  await page.getByText(/Simulation unavailable/).waitFor();
  await page.close();
  console.log("PASS simulation offline behavior");
}
