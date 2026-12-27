import assert from "node:assert/strict";
import { performance } from "node:perf_hooks";
export async function verifyReadiness({
  browser,
  base,
  call,
  cookie,
  other,
  owner,
  client,
  compute,
}) {
  const path = "intelligence/readiness";
  const get = async (c) => (await call(path, { cookie: c })).json();
  const build = async (c) => {
    const r = await call(path, { cookie: c, method: "POST" });
    console.log("Next to Python", r.headers.get("server-timing"));
    return r.json();
  };
  await call(path, { expected: 401 });
  await call(path, { method: "POST", expected: 401 });
  await call(path + "?owner=another", { cookie, expected: 400 });
  await call(path, {
    cookie,
    method: "POST",
    body: { owner: "another" },
    expected: 400,
  });
  assert.equal(
    (await fetch(base + "/internal/v1/features/build", { method: "POST" }))
      .status,
    404,
  );
  const uid = async (email) =>
    (await client.query('SELECT id FROM "User" WHERE email=$1', [email]))
      .rows[0].id;
  const a = await uid(owner.email),
    b = await uid("other@example.invalid");
  const empty = await build(other);
  assert.equal(empty.report.observed, 0);
  assert.equal((await get(cookie)).report, null);
  const table = '"IntelligenceSnapshot"';
  const count = async () =>
    Number(
      (
        await client.query(
          "SELECT count(*) FROM " + table + ' WHERE "userId"=$1',
          [a],
        )
      ).rows[0].count,
    );
  const size = async () =>
    Number(
      (
        await client.query(
          "SELECT coalesce(sum(pg_column_size(s)),0) AS bytes FROM " +
            table +
            ' s WHERE "userId"=$1',
          [a],
        )
      ).rows[0].bytes,
    );
  const buildAndMeasure = async (n) => {
    const start = performance.now(),
      res = await build(cookie);
    console.log(
      "Readiness synthetic",
      n,
      "end-to-end ms",
      Math.round(performance.now() - start),
      "snapshot bytes",
      await size(),
    );
    assert.equal(res.report.source, "synthetic");
    assert.equal(res.report.observed, n);
    assert.equal(res.report.quality !== "invalid", true);
    assert.equal(await count(), 1);
    assert.deepEqual((await get(cookie)).report, res.report);
    assert.equal((await get(other)).report.observed, 0);
  };
  const initial = Number(
    (
      await client.query(
        `SELECT count(*) FROM "DailyRoutine" WHERE "userId"=$1 AND date BETWEEN to_char((now() AT TIME ZONE 'UTC')::date-1099,'YYYY-MM-DD') AND to_char(now() AT TIME ZONE 'UTC','YYYY-MM-DD')`,
        [a],
      )
    ).rows[0].count,
  );
  await buildAndMeasure(initial);
  const before = (
    await client.query("SELECT result FROM " + table + ' WHERE "userId"=$1', [
      a,
    ])
  ).rows[0].result;
  assert.equal(before.features.studyDays, initial);
  assert.equal(JSON.stringify(before).includes(owner.email), false);
  await client.query("BEGIN; SET LOCAL ROLE routineos_app");
  try {
    await client.query("SELECT set_config('routineos.owner_id',$1,true)", [b]);
    assert.equal(
      (await client.query("SELECT * FROM " + table + ' WHERE "userId"=$1', [a]))
        .rowCount,
      0,
    );
    assert.equal(
      (await client.query("DELETE FROM " + table + ' WHERE "userId"=$1', [a]))
        .rowCount,
      0,
    );
    await assert.rejects(
      client.query("UPDATE " + table + ' SET "userId"=$1 WHERE "userId"=$2', [
        a,
        b,
      ]),
      { code: "42501" },
    );
  } finally {
    await client.query("ROLLBACK");
  }
  // Extra days belong only to the disposable fixture, and are removed before older journeys.
  for (const n of [30, 100, 300, 1000]) {
    await client.query(
      `INSERT INTO "DailyRoutine"(id,"userId",date,"studyMinutes","updatedAt")
 SELECT 'p3-'||i,$1, to_char((now() AT TIME ZONE 'UTC')::date-i,'YYYY-MM-DD'), i%190,(now() AT TIME ZONE 'UTC') - INTERVAL '1 minute'
 FROM generate_series(0,1099) i WHERE NOT EXISTS (SELECT 1 FROM "DailyRoutine" WHERE "userId"=$1 AND id NOT LIKE 'p3-%' AND date=to_char((now() AT TIME ZONE 'UTC')::date-i,'YYYY-MM-DD'))
 ORDER BY i LIMIT $2 ON CONFLICT DO NOTHING`,
      [a, n - initial],
    );
    assert.equal((await get(cookie)).report, null);
    await buildAndMeasure(n);
    if (process.env.ROUTINEOS_SIMULATION === "1")
      await (
        await import("./simulation-ui.mjs")
      ).measureSimulation(call, cookie, n);
    if (process.env.ROUTINEOS_FORECAST === "1") {
      const start = performance.now();
      const result = await (
        await call("intelligence/forecast", { cookie })
      ).json();
      assert.ok(result.report.n <= n && result.report.n >= n - 3);
      console.log(
        "Forecast authenticated",
        n,
        "routines ms",
        Math.round(performance.now() - start),
      );
    }
    if (process.env.ROUTINEOS_TWIN === "1") {
      const started = performance.now();
      const result = await (
        await call("intelligence/twin?days=1100", { cookie })
      ).json();
      assert.equal(result.report.observed, n);
      assert.ok(result.report.twin);
      console.log(
        "Twin authenticated",
        n,
        "routines ms",
        Math.round(performance.now() - started),
      );
    }
  }
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 840 },
  });
  await ctx.addCookies([
    { name: cookie.split("=")[0], value: cookie.split("=")[1], url: base },
  ]);
  const page = await ctx.newPage();
  try {
    await page.goto(base + "/analytics");
    await page.getByText("Data readiness", { exact: true }).click();
    await page.getByText("Synthetic workspace", { exact: true }).waitFor();
    await page.getByRole("button", { name: "Check readiness" }).click();
    await page.getByText("Calculation complete", { exact: true }).waitFor();
    for (const width of [320, 390, 1440]) {
      await page.setViewportSize({ width, height: 880 });
      await page.locator(".readiness").scrollIntoViewIfNeeded();
      assert.ok(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth + 1,
        ),
      );
      await page.screenshot({ path: "readiness-" + width + ".png" });
    }
    await client.query(
      `UPDATE "DailyRoutine" SET "studyMinutes"=-1 WHERE id='p3-0' AND "userId"=$1`,
      [a],
    );
    assert.equal(await count(), 0);
    assert.equal((await build(cookie)).report.quality, "invalid");
    assert.equal(await count(), 0);
    await client.query(
      `UPDATE "DailyRoutine" SET "studyMinutes"=17 WHERE id='p3-0' AND "userId"=$1`,
      [a],
    );
    await buildAndMeasure(1000);
    assert.equal(
      (
        await client.query(
          "SELECT result FROM " + table + ' WHERE "userId"=$1',
          [a],
        )
      ).rows[0].result.features.studyMinutes,
      17,
    );
    await client.query(
      `DELETE FROM "DailyRoutine" WHERE id LIKE 'p3-%' AND "userId"=$1`,
      [a],
    );
    assert.equal(await count(), 0);
    if (process.env.ROUTINEOS_TWIN === "1") {
      const { verifyTwin } = await import("./twin-ui.mjs");
      await verifyTwin({ browser, base, call, cookie, other, client, id: a });
    }
    if (process.env.ROUTINEOS_FORECAST === "1") {
      const { verifyForecast } = await import("./forecast-ui.mjs");
      await verifyForecast({
        browser,
        base,
        call,
        cookie,
        other,
        client,
        id: a,
      });
    }
    if (process.env.ROUTINEOS_SIMULATION === "1")
      await (
        await import("./simulation-ui.mjs")
      ).verifySimulation({
        browser,
        base,
        call,
        cookie,
        other,
        client,
        id: a,
        b,
      });
    if (process.env.ROUTINEOS_OPTIMIZATION === "1")
      await (
        await import("./optimization-ui.mjs")
      ).verifyOptimization({
        browser,
        base,
        call,
        cookie,
        other,
        client,
        id: a,
        b,
      });
    if (process.env.ROUTINEOS_LAB === "1")
      await (
        await import("./lab-ui.mjs")
      ).verifyLab({
        browser,
        base,
        call,
        cookie: other,
        other: cookie,
        client,
        id: b,
        b: a,
      });
    if (process.env.ROUTINEOS_MEMORY === "1")
      await (
        await import("./memory-ui.mjs")
      ).verifyMemory({
        browser,
        base,
        call,
        cookie: other,
        other: cookie,
        client,
        id: b,
        b: a,
      });
    if (process.env.ROUTINEOS_LEARNING === "1")
      await (
        await import("./learning-ui.mjs")
      ).verifyLearning({ browser, base, call, other: cookie, owner, client });
    if (process.env.ROUTINEOS_LIFE === "1")
      await (
        await import("./life-ui.mjs")
      ).verifyLife({ browser, base, call, other: cookie, owner, client });
    if(process.env.ROUTINEOS_COPILOT==="1")await (await import("./copilot-ui.mjs")).verifyCopilot({browser,base,call,other:cookie,owner,client})
    if(process.env.ROUTINEOS_INTEGRATIONS==="1")await (await import("./integrations-ui.mjs")).verifyControls({browser,base,call,other:cookie,owner,client})
    await compute.stop();
    if (process.env.ROUTINEOS_MEMORY === "1")
      await (await import("./memory-ui.mjs")).offlineMemory(call, other);
    if (process.env.ROUTINEOS_LAB === "1")
      await (await import("./lab-ui.mjs")).offlineLab(call, other);
    if (process.env.ROUTINEOS_OPTIMIZATION === "1")
      await (
        await import("./optimization-ui.mjs")
      ).offlineOptimizer(call, cookie);
    if (process.env.ROUTINEOS_SIMULATION === "1")
      await (
        await import("./simulation-ui.mjs")
      ).offlineSimulation(ctx, base, call, cookie);
    if (process.env.ROUTINEOS_FORECAST === "1") {
      await call("intelligence/forecast", { cookie, expected: 503 });
      const unavailable = await ctx.newPage();
      await unavailable.goto(base + "/analytics");
      await unavailable
        .locator("#forecasts")
        .getByText(/Forecast unavailable/)
        .waitFor();
      await unavailable.close();
      console.log("PASS forecast offline fallback");
    }
    if (process.env.ROUTINEOS_TWIN === "1") {
      await call("intelligence/twin", { cookie, expected: 503 });
      const offline = await ctx.newPage();
      await offline.goto(base + "/digital-twin");
      await offline
        .getByRole("heading", { name: "Profile unavailable" })
        .waitFor();
      await offline.close();
      console.log("PASS Twin offline response and fallback");
    }
    await call(path, { method: "POST", cookie, expected: 503 });
    await page.getByRole("button", { name: "Check readiness" }).click();
    await page.getByText(/Readiness unavailable/).waitFor();
    await call("routines", { cookie });
    console.log(
      "PASS authenticated readiness, RLS, owner isolation, invalidation, recalculation, UI and offline behavior",
    );
  } finally {
    await ctx.close();
  }
}
