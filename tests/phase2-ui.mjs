// Called by integration.mjs inside its disposable database lifetime.
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync, readFileSync } from "node:fs";
import { performance } from "node:perf_hooks";
export async function verifyMigration({ browser, base }) {
  assert.equal(new URL(base).hostname, "127.0.0.1");
  const aurora = process.env.ROUTINEOS_AURORA === "1";
  const root = aurora ? "aurora-ui" : "phase2-ui";
  const extra = aurora ? ["forest", "violet"] : [];
  const measures = [];
  mkdirSync(root, { recursive: true });
  const time = {},
    errors = [],
    screens = [],
    defects = [];
  const routes = JSON.parse(
    readFileSync("src/components/layout/routes.json", "utf8"),
  );
  const pages = Object.keys(routes);
  const context = await browser.newContext({
    viewport: { width: 1440, height: 940 },
    colorScheme: "light",
    reducedMotion: "reduce",
  });
  const page = await context.newPage(),
    request = context.request;
  if (aurora)
    await page.addInitScript(() => {
      window.shifts = [];
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries())
          if (!entry.hadRecentInput)
            window.shifts.push({
              score: entry.value,
              at: Math.round(entry.startTime),
            });
      }).observe({ type: "layout-shift", buffered: true });
    });
  page.setDefaultTimeout(30000);
  page.on("pageerror", (e) => errors.push(e.message));
  const button = (name) => page.getByRole("button", { name, exact: true });
  const dialog = () => page.getByRole("dialog").last();
  async function measure(name, run) {
    const start = performance.now();
    await run();
    time[name] = Math.round(performance.now() - start);
  }
  const endpoint = (path, method = "GET", data) =>
    request.fetch(base + "/api/" + path, {
      method,
      data,
      failOnStatusCode: true,
    });
  const post = (path, data) => endpoint(path, "POST", data);
  async function visit(path) {
    const r = await page.goto(base + path, {
      waitUntil: "domcontentloaded",
      timeout: 60000,
    });
    assert.equal(r.status(), 200, path);
    await page.locator("h1").first().waitFor();
    const target = {
      "/dashboard": ".os-week",
      "/calendar": ".month-cells",
      "/analytics": ".chart-view",
      "/settings": 'a[href*="format=csv"]',
      "/monthly-review": ".report-table",
      "/weekly-analysis": ".report-nav",
      "/assistant": "textarea",
      "/planner": ".day-summary",
      "/focus": ".digits",
      "/habits": ".check-strip, .habit-grid section:nth-child(2) p:last-child",
    }[path];
    if (target) await page.locator(target).first().waitFor();
    await page
      .getByText(
        /Loading habits…|Loading routine records|Loading goal benchmarks|Loading calendar…|Computing weekly analytics/,
      )
      .first()
      .waitFor({ state: "hidden" });
    await page.evaluate(() => document.fonts.ready.then(() => true));
  }
  async function capture(name) {
    await page.evaluate(
      () =>
        new Promise((r) =>
          requestAnimationFrame(() => requestAnimationFrame(() => r(true))),
        ),
    );
    const check = await page.evaluate(() => {
      const bad = [...document.querySelectorAll("main *")]
        .filter(
          (el) =>
            el.getBoundingClientRect().right > innerWidth + 2 &&
            !el.closest("table,svg"),
        )
        .map((el) => el.tagName + "." + el.className)
        .slice(0, 5);
      return {
        wrappedBrand:
          (document.querySelector(".marketnav .brand")?.clientHeight ?? 0) > 44,
        width: document.documentElement.scrollWidth,
        viewport: innerWidth,
        h1: document.querySelectorAll("h1").length,
        bad,
        top: document.querySelector(".os-bottom")?.getBoundingClientRect().top,
      };
    });
    if (
      check.width > check.viewport + 1 ||
      check.h1 !== 1 ||
      check.wrappedBrand
    )
      defects.push({ name, ...check });
    if (aurora) {
      const { probe } = await import("./aurora-ui.mjs");
      measures.push(await probe(page, name));
    }
    await page.screenshot({
      path: root + "/" + name + ".png",
      animations: "disabled",
      style: "nextjs-portal{display:none!important}",
    });
    if (aurora && /-dashboard-(1440|390)$/.test(name)) {
      await page.screenshot({
        path: root + "/full-" + name + ".png",
        fullPage: true,
        animations: "disabled",
        style: "nextjs-portal{display:none!important}",
      });
    }
    screens.push(name);
  }
  try {
    for (const path of Object.keys(routes)) {
      const r = await request.get(base + path, { maxRedirects: 0 });
      assert.equal(
        new URL(r.headers().location, base).pathname,
        "/login",
        path,
      );
    }
    await measure("initial landing", () => visit("/"));
    for (const family of ["dark", "light", ...extra]) {
      const theme = family === "light" ? "light" : "dark";
      if (extra.includes(family))
        await page.getByLabel("Public appearance").selectOption(family);
      await page.emulateMedia({ colorScheme: theme });
      for (const path of ["/", "/login", "/register"]) {
        await visit(path);
        await page.waitForFunction(
          (t) => document.documentElement.dataset.theme === t,
          theme,
        );
        for (const width of [1440, 1024, 768, 390, 320]) {
          await page.setViewportSize({
            width,
            height: width > 960 ? 940 : 844,
          });
          await capture(
            family + "-" + (path.slice(1) || "landing") + "-" + width,
          );
        }
      }
    }
    if (aurora) {
      await page.getByLabel("Public appearance").selectOption("midnight");
      await page.getByLabel("Public appearance").selectOption("system");
    }
    await visit("/login");
    await page.getByLabel("Email address").fill("absent@example.invalid");
    await page.getByLabel("Password", { exact: true }).fill("fixture-password");
    await button("Sign In").click();
    await page
      .getByRole("alert")
      .filter({ hasText: "Invalid email or password." })
      .waitFor();
    await visit("/register");
    await button("Create account").click();
    assert.equal(
      await page
        .getByLabel("Your name")
        .evaluate((el) => el.validity.valueMissing),
      true,
    );
    await page.getByLabel("Your name").fill("Taylor");
    await page.getByLabel("Email address").fill("migration@example.invalid");
    await page
      .getByLabel("Password", { exact: true })
      .fill("test-only-synthetic");
    await button("Show password").click();
    await button("Hide password").click();
    await measure("registration to dashboard", async () => {
      const registration = page.waitForResponse(
        (r) =>
          r.url() === base + "/api/auth/register" &&
          r.request().method() === "POST",
      );
      await button("Create account").click();
      assert.equal((await registration).status(), 200, "Migration signup");
      await page.locator(".os-week").waitFor();
    });
    await page.getByText("Set your first goal").waitFor();
    const today = await page.evaluate(() =>
      new Intl.DateTimeFormat("sv-SE").format(new Date()),
    );
    const day = (n) => {
      const d = new Date(today + "T12:00Z");
      d.setUTCDate(d.getUTCDate() + n);
      return d.toISOString().slice(0, 10);
    };
    await page.setViewportSize({ width: 320, height: 780 });
    for (const path of Object.keys(routes)) {
      await visit(path);
      await capture("empty-" + path.slice(1));
    }
    await post("routines", {
      date: day(-2),
      studyMinutes: 0,
      studySubject: "Sparse sample",
    });
    await visit("/analytics");
    await page.locator(".chart-view svg.recharts-surface").first().waitFor();
    await page.getByText("1 day logged", { exact: true }).waitFor();
    await capture("sparse");
    const fields = {
      plannedStudyHours: 2,
      customFields: {
        timeBlocks: [
          { label: "Read notes", kind: "study", minutes: 40 },
          { label: "Practice", kind: "study", minutes: 80 },
        ],
      },
    };
    await post("plans", { date: today, ...fields });
    await visit("/planner?date=" + today);
    async function checkTask(index) {
      await button("Edit plan & tasks").click();
      await dialog()
        .getByRole("checkbox", { name: /Read notes|Practice/ })
        .nth(index)
        .check();
      await dialog().getByRole("button", { name: "Save Daily Plan" }).click();
      await page
        .getByText(new RegExp(index + 1 + " of 2 blocks checked"))
        .waitFor();
    }
    await checkTask(0);
    await page.reload();
    await page.getByText(/1 of 2 blocks checked/).waitFor();
    await capture("partial-plan");
    await checkTask(1);
    await page.reload();
    await page.getByText(/2 of 2 blocks checked/).waitFor();
    await capture("checked-plan");
    assert.equal(
      (
        await (
          await endpoint("routines?startDate=" + today + "&endDate=" + today)
        ).json()
      ).routines.length,
      0,
    );
    await button("Delete plan").click();
    await button("Confirm").click();
    await button("Create plan").waitFor();
    await post("plans", { date: today, ...fields });
    await post("plans", {
      date: day(1),
      ...fields,
      notes: "Prepare a presentation",
    });
    await visit("/daily-log?date=" + day(-2));
    await page.getByTitle("Delete routine").first().click();
    await button("Confirm Delete").click();
    await page.getByText("Routine removed.").waitFor();
    for (let i = 89; i >= 0; i--)
      await post("routines", {
        date: day(-i),
        studyMinutes: i === 2 ? 0 : 45 + 15 * (i % 10),
        nightSleepHours: 7 + (i % 3),
        runDistanceKm: i % 4,
        workoutDurationMinutes: 25,
        hobbyDurationMinutes: 20,
        studySubject:
          i === 3
            ? "LongSubject".repeat(9)
            : ["Algebra", "Biology", "Writing"][i % 3],
        notes: i === 3 ? "x".repeat(480) : "Synthetic study record",
      });
    await post("goals", {
      type: "STUDY_HOURS",
      period: "WEEKLY",
      targetValue: 15,
      today,
    });
    await visit("/goals");
    await page.getByTitle("Edit Target").first().click();
    await dialog().getByLabel("Target Value").fill("18.75");
    await button("Save Goal").click();
    await page
      .getByText(/18\.75/)
      .first()
      .waitFor();
    await page.reload();
    await page
      .getByText(/18\.75/)
      .first()
      .waitFor();
    await post("goals", {
      type: "WORKOUT_MINUTES",
      period: "DAILY",
      targetValue: 15,
      today,
    });
    await visit("/habits");
    await page.getByLabel("Habit name").fill("Read a chapter");
    await page.getByLabel("Start date").fill(day(-29));
    for (const n of ["Sun", "Sat"]) await button(n).click();
    await measure("habit submit", async () => {
      await button("Create habit").click();
      await page.getByLabel("Read a chapter completion").waitFor();
    });
    await button("Edit").click();
    await page.getByLabel("Habit name").fill("Read fiction");
    await button("Save changes").click();
    await page.getByLabel("Read fiction completion").selectOption("done");
    await page.locator('.check-strip [data-state="done"]').first().waitFor();
    await button("Pause").click();
    await button("Resume").click();
    await button("Pause").waitFor();
    const habit = (
      await (await endpoint("habits?start=" + today + "&end=" + today)).json()
    )[0];
    for (const n of [1, 2, 4, 6, 11])
      await endpoint("habits", "PATCH", {
        action: "check",
        id: habit.id,
        date: day(-n),
        state: n === 4 ? "missed" : "done",
      });
    await visit("/focus");
    await page.getByLabel("Subject").fill("Linear algebra");
    await measure("start focus", async () => {
      await button("Start session").click();
      await button("Pause").waitFor();
    });
    await page.evaluate(() =>
      document.dispatchEvent(new Event("visibilitychange")),
    );
    const other = await context.newPage();
    await other.bringToFront();
    await page.bringToFront();
    await other.close();
    await button("Pause").waitFor();
    await page.getByRole("link", { name: "Today", exact: true }).click();
    await page.locator(".os-week").waitFor();
    await page
      .locator(".os-bottom")
      .getByRole("link", { name: "Focus timer" })
      .click();
    await button("Pause").click();
    await page.reload();
    await button("Resume").click();
    await button("Pause").waitFor();
    await button("Discard session").click();
    await button("Start session").waitFor();
    assert.ok(
      (await (await endpoint("focus")).json()).every(
        (s) => s.state !== "running" && s.state !== "paused",
      ),
    );
    await visit("/assistant");
    await page
      .getByLabel("Your question")
      .fill("How much did I study last week?");
    await button("Ask coach").click();
    await page.locator(".chat-message:not(.chat-user)").first().waitFor();
    for (const format of ["csv", "json"]) {
      const res = await endpoint("backup/export?format=" + format);
      assert.ok((await res.text()).includes("Algebra"));
    }
    for (const [destination, aliases] of Object.entries(routes))
      for (const alias of aliases) {
        const response = await request.get(base + alias + "?date=" + today, {
          maxRedirects: 0,
        });
        const target = new URL(response.headers().location, base);
        assert.equal(target.pathname, destination);
        assert.equal(target.searchParams.get("date"), today);
      }
    console.log(
      "PASS isolated migration actions, 90 synthetic records, exports, aliases and session restoration",
    );
    await page.setViewportSize({ width: 1440, height: 940 });
    await measure("dashboard", () => visit("/dashboard"));
    await measure("navigate to goals", async () => {
      await page
        .locator(".os-rail")
        .getByRole("link", { name: "Goals and Growth" })
        .click();
      await page.getByTitle("Edit Target").first().waitFor();
    });
    await measure("calendar", async () => {
      await visit("/calendar");
      await page.locator(".dated-row").first().waitFor();
    });
    await measure("analytics", async () => {
      await visit("/analytics");
      await page.locator(".chart-view svg.recharts-surface").first().waitFor();
    });
    await page.getByText(/Habits and focus ·/).click();
    await page
      .getByText(/completed out of/)
      .first()
      .waitFor();
    await measure("switch theme", async () => {
      await button("Switch appearance").click();
      await page.waitForFunction(
        () => document.documentElement.dataset.theme === "light",
      );
    });
    for (const family of ["light", "dark", ...extra]) {
      const theme = family === "light" ? "light" : "dark";
      if (aurora) {
        await visit("/settings");
        const { selectTheme } = await import("./aurora-ui.mjs");
        await selectTheme(page, family);
      } else await endpoint("settings", "PUT", { theme });
      await page.emulateMedia({ colorScheme: theme });
      for (const path of pages) {
        await page.setViewportSize({ width: 1440, height: 940 });
        await visit(path);
        await page.waitForFunction(
          (t) => document.documentElement.dataset.theme === t,
          theme,
        );
        if (path === "/analytics")
          await page
            .locator(".chart-view svg.recharts-surface")
            .first()
            .waitFor();
        if (path === "/calendar")
          await page.locator(".dated-row").first().waitFor();
        if (path === "/habits") await page.locator(".check-strip").waitFor();
        if (path === "/goals")
          await page.getByTitle("Edit Target").first().waitFor();
        for (const width of [1440, 1024, 768, 390, 320]) {
          await page.setViewportSize({
            width,
            height: width > 960 ? 940 : 844,
          });
          await capture(
            family + "-" + (path.slice(1) || "landing") + "-" + width,
          );
        }
        assert.equal(
          await page
            .locator(".os-main main")
            .evaluate((el) => getComputedStyle(el).animationName),
          "none",
        );
        await page.evaluate(() =>
          window.scrollTo({
            top: document.documentElement.scrollHeight,
            behavior: "instant",
          }),
        );
        assert.ok(
          await page.evaluate(
            () =>
              document.querySelector("main").getBoundingClientRect().bottom <=
              document.querySelector(".os-bottom").getBoundingClientRect().top +
                1,
          ),
          path + " bottom clearance",
        );
        await page.reload();
        await page.locator("h1").waitFor();
        console.log("MATRIX", family, path, defects.length);
      }
    }
    if (aurora) {
      const { checkInteractions } = await import("./aurora-ui.mjs");
      await checkInteractions(page, visit);
    }
    assert.deepEqual(errors, []);
    assert.deepEqual(defects, []);
    console.log("PASS Phase 2 UI", screens.length, time);
  } catch (err) {
    await page.screenshot({ path: root + "/failure.png" });
    throw err;
  } finally {
    writeFileSync(
      root + "/results.json",
      JSON.stringify({ screens, time, errors, defects, measures }, null, 2),
    );
    await context.close();
  }
}
