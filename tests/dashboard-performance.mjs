import assert from "node:assert/strict";

export async function verifyDashboard({
  browser,
  base,
  cookie,
  other,
  call,
  client,
}) {
  assert.equal(new URL(base).hostname, "127.0.0.1");
  assert.equal(
    (await client.query("select current_database() as db")).rows[0].db,
    "routineos_test",
  );
  const today = new Date().toISOString().slice(0, 10);
  const habit = await (
    await call("habits", {
      method: "POST",
      cookie,
      body: {
        name: "Performance fixture",
        weekdays: [0, 1, 2, 3, 4, 5, 6],
        startDate: "2020-01-01",
        minutes: 5,
      },
    })
  ).json();
  const ctx = await browser.newContext({
    timezoneId: "UTC",
    viewport: { width: 1366, height: 900 },
  });
  try {
    const [name, value] = cookie.split("=");
    await ctx.addCookies([{ name, value, url: base }]);
    const page = await ctx.newPage();
    page.setDefaultTimeout(15000);
    const requests = [];
    page.on("request", (r) =>
      requests.push(r.method() + " " + new URL(r.url()).pathname),
    );
    for (const pass of ["initial", "reload"]) {
      requests.length = 0;
      const start = performance.now();
      if (pass === "initial")
        await page.goto(base + "/dashboard", { waitUntil: "domcontentloaded" });
      else await page.reload({ waitUntil: "domcontentloaded" });
      await page.locator(".os-week").waitFor();
      await page
        .locator(".au-habits")
        .getByText(habit.name, { exact: true })
        .waitFor();
      console.log(
        "Dashboard",
        pass,
        "ms",
        Math.round(performance.now() - start),
      );
      for (const path of ["habits", "settings", "plans"])
        assert(!requests.includes("GET /api/" + path), path);
      assert.equal(
        requests.filter((x) => x === "GET /api/dashboard").length,
        1,
      );
    }
    const upcoming = page.waitForResponse(
      (r) => new URL(r.url()).pathname === "/api/plans" && r.ok(),
    );
    await page.locator(".au-dates button").nth(1).click();
    await upcoming;
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(base + "/habits");
    const select = page.getByLabel(habit.name + " completion");
    await select.waitFor();
    requests.length = 0;
    const start = performance.now();
    const saved = page.waitForResponse(
      (r) =>
        r.request().method() === "PATCH" && r.url().endsWith("/api/habits"),
    );
    await select.selectOption("done");
    assert.equal((await saved).status(), 200);
    await page.getByText("Habit saved.").waitFor();
    console.log(
      "Habit check acknowledged ms",
      Math.round(performance.now() - start),
    );
    assert(!requests.includes("GET /api/habits"));
    await page.reload();
    assert.equal(await select.inputValue(), "done");
    await call("habits", {
      cookie: other,
      method: "PATCH",
      body: { action: "check", date: today, id: habit.id, state: "missed" },
      expected: 404,
    });
    const read = async (c) =>
      (await call("dashboard?today=" + today, { cookie: c })).json();
    assert(
      (await read(cookie)).habitWeek
        .find((h) => h.id === habit.id)
        .checks.some((c) => c.state === "done"),
    );
    assert(!(await read(other)).habitWeek.some((h) => h.id === habit.id));
    console.log(
      "PASS dashboard request budget, reload, mobile check-in and owner isolation",
    );
  } finally {
    await ctx.close();
    await client.query('DELETE FROM "Habit" WHERE id=$1 AND name=$2', [
      habit.id,
      habit.name,
    ]);
  }
}
