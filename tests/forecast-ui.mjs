import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";

export async function verifyForecast({
  browser,
  base,
  call,
  cookie,
  other,
  client,
  id,
}) {
  assert.equal(new URL(base).hostname, "127.0.0.1");
  const path = "intelligence/forecast";
  await call(path, { expected: 401 });
  for (const q of [
    "?owner=x",
    "?source=synthetic",
    "?action=train",
    "?horizon=90",
  ])
    await call(path + q, { cookie, expected: 400 });
  await call(path, {
    method: "POST",
    cookie,
    body: { owner: "other" },
    expected: 400,
  });
  const read = async (c = cookie, action = "") => {
    const res = await call(path + (action ? "?action=" + action : ""), {
      cookie: c,
      method: action ? "POST" : "GET",
    });
    assert.match(res.headers.get("cache-control"), /no-store/);
    const { report } = await res.json();
    assert.equal(report.source, "synthetic");
    assert.ok(
      !("owner" in report) &&
        !("sources" in report) &&
        !JSON.stringify(report).includes(id),
    );
    return report;
  };
  const empty = await read(other);
  assert.equal(empty.state, "NO_DATA");
  const { rows } = await client.query(
    `INSERT INTO "DailyRoutine"(id,"userId",date,"studyMinutes","updatedAt")
 SELECT 'p5-'||i,$1,to_char((now() AT TIME ZONE 'UTC')::date-i,'YYYY-MM-DD'),
 CASE WHEN EXTRACT(ISODOW FROM (now() AT TIME ZONE 'UTC')::date-i)<6 THEN 120 + i%7*5 ELSE 45 + i%5*5 END,
 (now() AT TIME ZONE 'UTC')-i*INTERVAL '1 day' - INTERVAL '1 minute'
 FROM generate_series(0,299) i ON CONFLICT DO NOTHING RETURNING id`,
    [id],
  );
  assert.ok(rows.length >= 295);
  const first = await read();
  assert.equal(first.daily.length, 3);
  assert.ok(first.daily[0].band && first.matched >= 140);
  assert.equal(first.model, null);
  const ctx = await browser.newContext({
    viewport: { width: 1440, height: 960 },
    reducedMotion: "reduce",
  });
  const setSessionCookie = async (c) =>
    ctx.addCookies([
      { name: c.split("=")[0], value: c.split("=")[1], url: base },
    ]);
  const page = await ctx.newPage(),
    errors = [];
  const panel = page.locator("#forecasts");
  const button = (name) => page.getByRole("button", { name, exact: true });
  const root = "forecast-ui/";
  mkdirSync(root, { recursive: true });
  page.on("pageerror", (e) => errors.push(e.message));
  const snap = async (name) => {
    await page.waitForFunction(
      () => document.documentElement.scrollWidth <= innerWidth + 1,
      undefined,
      { timeout: 3500 },
    );
    const size = await page.evaluate(() => [
      document.documentElement.scrollWidth,
      innerWidth,
    ]);
    assert.ok(size[0] <= size[1] + 1, name + " overflow");
    await panel.screenshot({
      path: root + name + ".png",
      animations: "disabled",
      style: ".os-bottom, .os-bar{visibility:hidden!important}",
    });
  };
  try {
    await setSessionCookie(other);
    await page.goto(base + "/analytics");
    await panel.getByText("No study history yet").waitFor();
    await snap("empty");
    await setSessionCookie(cookie);
    await page.goto(base + "/dashboard");
    await button("Check study forecast").click();
    await page.getByText(/Synthetic · Tomorrow/).waitFor();
    await page.getByRole("link", { name: "Forecasts and evidence" }).click();
    await panel.getByText("Study trajectory").waitFor();
    await panel.getByText("Model and prediction evidence").click();
    await button("Evaluate synthetic model").click();
    await panel.getByText(/Research only ·/).waitFor();
    await snap("research");
    await panel.getByText(/Forecast history ·/).click();
    await button("Save forecasts").click();
    await panel.getByText("Forecast history · 3").waitFor();
    const saved = await read();
    assert.equal(saved.history.length, 3);
    assert.equal(saved.model.active, false);
    assert.deepEqual(saved.daily, first.daily);
    const second = await read(other);
    assert.deepEqual(second.history, []);
    assert.equal(second.model, null);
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
      await page.goto(base + "/analytics");
      await panel.getByText("Synthetic demonstration").waitFor();
      await panel.getByText("Study trajectory").waitFor();
      await button("Day 2").click();
      assert.match(
        await panel
          .locator(".fc-hit[aria-pressed=true]")
          .getAttribute("aria-label"),
        new RegExp(first.daily[1].day),
      );
      await panel.getByText("Uncertainty and error").click();
      await panel
        .getByText(/Historical coverage/)
        .first()
        .waitFor();
      assert.equal(
        await panel
          .locator(".fc-plot")
          .evaluate((el) => getComputedStyle(el).animationName),
        "none",
      );
      for (const width of [1440, 390, 320]) {
        await page.setViewportSize({
          width,
          height: width === 1440 ? 960 : 844,
        });
        await snap(theme + "-" + width);
      }
      await panel.getByRole("button", { name: "28 days", exact: true }).click();
      assert.equal(await panel.locator(".fc-hit").count(), 31);
    }
    await page.emulateMedia({ reducedMotion: "no-preference" });
    assert.equal(
      await panel
        .locator(".fc-plot")
        .evaluate((el) => getComputedStyle(el).animationName),
      "os-in",
    );
    assert.deepEqual(errors, []);
  } catch (e) {
    await page.screenshot({ path: root + "failure.png" });
    throw e;
  } finally {
    await ctx.close();
  }
  await client.query(
    'UPDATE "DailyRoutine" SET "studyMinutes"=0 WHERE id=$1 AND "userId"=$2',
    [rows[0].id, id],
  );
  const corrected = await read();
  assert.equal(corrected.model, null);
  assert.equal(corrected.removed, 1);
  assert.deepEqual(corrected.history, []);
  await read(cookie, "issue");
  await client.query(
    `DELETE FROM "DailyRoutine" WHERE id LIKE 'p5-%' AND "userId"=$1`,
    [id],
  );
  assert.equal((await read()).removed, 1);
  console.log(
    "PASS forecast controls, research, history, owner isolation, invalidation and 4 themes x 3 widths",
  );
}
