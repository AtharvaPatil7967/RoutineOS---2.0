import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";

export async function verifyTwin({
  browser,
  base,
  call,
  cookie,
  other,
  client,
  id,
}) {
  assert.equal(new URL(base).hostname, "127.0.0.1");
  const path = "intelligence/twin";
  await call(path, { expected: 401 });
  for (const query of [
    "?days=1",
    "?userId=other",
    "?days=30&days=90",
    "?source=synthetic",
  ])
    await call(path + query, { cookie, expected: 400 });
  await call(path, {
    cookie,
    method: "POST",
    body: { owner: "other" },
    expected: 400,
  });
  const read = async (c = cookie, method = "GET") => {
    const response = await call(path, { cookie: c, method });
    assert.match(response.headers.get("cache-control"), /no-store/);
    const { report } = await response.json();
    assert.equal(report.source, "synthetic");
    assert.ok(!JSON.stringify(report).includes(id));
    return report;
  };
  const baseline = await read();
  const isolated = await read(other);
  assert.equal(isolated.observed, 0);
  assert.equal(
    isolated.twin.metrics.find((m) => m.id === "study.mean").value,
    null,
  );
  assert.equal(
    isolated.twin.findings.filter(
      (f) => f.category === "difference" || f.category === "association",
    ).length,
    0,
  );
  const insert = await client.query(
    `INSERT INTO "DailyRoutine"(id,"userId",date,"studyMinutes","totalSleepHours","nightSleepHours","bedtime","wakeTime","workoutDurationMinutes","updatedAt")
 SELECT 'p4-'||i,$1,to_char((now() AT TIME ZONE 'UTC')::date-i,'YYYY-MM-DD'),
 (CASE WHEN EXTRACT(ISODOW FROM (now() AT TIME ZONE 'UTC')::date-i)<6 THEN 120 ELSE 45 END)+i%5*5,
 7,7,'23:00','06:00',i%4*10,(now() AT TIME ZONE 'UTC') - INTERVAL '1 minute'
 FROM generate_series(0,29) i ON CONFLICT DO NOTHING RETURNING id`,
    [id],
  );
  assert.ok(insert.rowCount >= 25);
  const populated = await read();
  assert.equal(populated.observed, 30);
  const m = populated.twin.metrics.find((m) => m.id === "study.mean");
  assert.equal(m.n, 30);
  assert.equal(m.refs.length, 30);
  assert.ok(m.refs.every((i) => populated.twin.sources[i].kind === "routine"));
  assert.equal(
    populated.twin.findings.find((f) => f.id === "weekpart").category,
    "difference",
  );
  assert.deepEqual((await read(other)).twin.sources, isolated.twin.sources);
  assert.equal(
    (await read(other)).twin.findings.every((f) => f.refs.length === 0),
    true,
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
  page.on("pageerror", (e) => errors.push(e.message));
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).click();
  const ready = () =>
    page.getByText("Synthetic demo data", { exact: true }).waitFor();
  const root = "twin-ui";
  mkdirSync(root, { recursive: true });
  async function snap(name, fullPage = false) {
    const size = await page.evaluate(() => [
      document.documentElement.scrollWidth,
      innerWidth,
    ]);
    assert.ok(size[0] <= size[1] + 1, name + " " + size);
    await page.screenshot({
      path: root + "/" + name + ".png",
      fullPage,
      animations: "disabled",
    });
  }
  try {
    for (const [theme, name] of Object.entries({
      forest: "Emerald Forest",
      violet: "Cosmic Violet",
      daylight: "Daylight Studio",
      midnight: "Midnight Aurora",
    })) {
      await page.setViewportSize({ width: 1440, height: 960 });
      await page.goto(base + "/settings");
      const saved = page.waitForResponse(
        (r) =>
          r.url().endsWith("/api/settings") && r.request().method() === "PUT",
      );
      await click(name);
      assert.ok((await saved).ok());
      await page
        .locator(".au-palettes button[aria-pressed=true]")
        .filter({ hasText: name })
        .waitFor();
      await page.goto(base + "/digital-twin");
      await ready();
      await page.locator(".dt-plot svg.recharts-surface").waitFor();
      assert.equal(
        await page
          .locator(".dt-status")
          .evaluate((el) => getComputedStyle(el).animationName),
        "none",
      );
      await page.locator(".dt-hero img").evaluate((img) => img.decode());
      for (const width of [1440, 1024, 768, 390, 320]) {
        await page.setViewportSize({ width, height: width > 960 ? 960 : 844 });
        await page.evaluate(
          () =>
            new Promise((r) =>
              requestAnimationFrame(() => requestAnimationFrame(() => r(true))),
            ),
        );
        await snap(theme + "-" + width, width === 1440);
      }
      await click("Weekdays");
      await page.locator(".dt-days").waitFor();
      await page.getByRole("button", { name: /^recovery$/i }).click();
      await page.getByText(/No verified interruption/).waitFor();
      await click("Weekdays vs weekends");
      await page.locator(".dt-insight summary").click();
      await click("Inspect evidence");
      await page.getByRole("dialog", { name: "Supporting evidence" }).waitFor();
      await snap("evidence-" + theme);
      await page.keyboard.press("Escape");
      await click("Relationships");
      assert.equal(await page.locator(".dt-insight").count(), 5);
    }
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.getByLabel("Observation range").selectOption("90");
    await ready();
    await page.getByText("/ 90 routine days", { exact: false }).waitFor();
    assert.equal(
      await page
        .locator(".dt-status")
        .evaluate((el) => getComputedStyle(el).animationName),
      "os-in",
    );
    await click("Refresh profile");
    await ready();
    assert.deepEqual(errors, []);
  } catch (e) {
    await page.screenshot({ path: root + "/failure.png" });
    throw e;
  } finally {
    await ctx.close();
  }
  await client.query(
    `UPDATE "DailyRoutine" SET "studyMinutes"=0 WHERE id=$1 AND "userId"=$2`,
    [insert.rows[0].id, id],
  );
  const changed = await read(cookie, "POST");
  assert.notEqual(
    changed.twin.metrics.find((v) => v.id === m.id).value,
    m.value,
  );
  await client.query(
    `DELETE FROM "DailyRoutine" WHERE id LIKE 'p4-%' AND "userId"=$1`,
    [id],
  );
  const after = await read();
  assert.deepEqual(after.twin.sources, baseline.twin.sources);
  assert.deepEqual(after.twin.metrics, baseline.twin.metrics);
  console.log(
    "PASS Twin authenticated isolation, synthetic coverage, corrections, deletion, chart, controls, evidence and 4 themes x 5 widths",
  );
}
