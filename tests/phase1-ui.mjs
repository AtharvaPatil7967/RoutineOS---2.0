// Run against an explicitly isolated development preview with a fresh demo owner.
import { chromium } from "playwright-core";
import { mkdirSync } from "node:fs";
import assert from "node:assert/strict";
const base = new URL(process.env.ROUTINEOS_UI_PREVIEW);
assert.equal(base.hostname, "127.0.0.1");
assert.equal(base.protocol, "http:");
const screenshots = "scratch/phase1-ui";
mkdirSync(screenshots, { recursive: true });
const browser = await chromium.launch({
  executablePath:
    process.env.CHROME_PATH ??
    "C:/Program Files/Google/Chrome/Application/chrome.exe",
});
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 960 },
    timezoneId: "Asia/Kolkata",
    reducedMotion: "reduce",
    colorScheme: "light",
  });
  page.setDefaultTimeout(30000);
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const request = page.context().request;
  const url = (path) => new URL(path, base).toString();
  const button = (name) => page.getByRole("button", { name, exact: true });
  async function post(path, data) {
    const result = await request.post(url("/api/" + path), { data });
    assert.equal(result.status(), 200, path);
  }
  async function visit(path) {
    await page.goto(url(path), {
      timeout: 240000,
      waitUntil: "domcontentloaded",
    });
    await page.locator("h1").first().waitFor();
    await page.evaluate(() => document.fonts.ready);
  }
  async function capture(name) {
    const dimensions = await page.evaluate(() => [
      document.documentElement.scrollWidth,
      innerWidth,
    ]);
    assert.ok(
      dimensions[0] <= dimensions[1] + 1,
      name + " overflow " + dimensions,
    );
    await page.screenshot({
      path: screenshots + "/" + name + ".png",
      animations: "disabled",
      style: "nextjs-portal{display:none!important}",
    });
  }
  async function waitTheme(name) {
    await page.waitForFunction(
      (value) => document.documentElement.dataset.theme === value,
      name,
    );
  }
  await post("auth/demo", {});
  await visit("/dashboard");
  await page.getByText("Set your first goal").waitFor();
  await capture("empty");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  assert.equal(
    await page
      .locator(".os-main main")
      .evaluate((el) => getComputedStyle(el).animationName),
    "os-in",
  );
  await page.emulateMedia({ reducedMotion: "reduce" });
  const today = await page.evaluate(() =>
    new Intl.DateTimeFormat("sv-SE").format(new Date()),
  );
  const mondayOffset = (new Date(today + "T12:00Z").getUTCDay() + 6) % 7;
  for (let n = mondayOffset; n >= 0; n--) {
    const day = new Date(today + "T12:00Z");
    day.setUTCDate(day.getUTCDate() - n);
    await post("routines", {
      date: day.toISOString().slice(0, 10),
      studyMinutes: [90, 150, 45, 120, 180, 60, 70][mondayOffset - n],
      studySubject: "Algebra",
      totalSleepHours: 8,
      runDistanceKm: 0,
      workoutDurationMinutes: 25,
      hobbyDurationMinutes: 30,
    });
  }
  await post("goals", {
    type: "STUDY_HOURS",
    period: "WEEKLY",
    targetValue: 16,
    today,
  });
  await post("habits", {
    name: "Read a chapter",
    weekdays: [0, 1, 2, 3, 4, 5, 6],
    minutes: 15,
    startDate: today,
  });
  await visit("/command-center");
  assert.equal(new URL(page.url()).pathname, "/dashboard");
  await page.locator(".os-task").getByText("Read a chapter").waitFor();
  await button("Collapse sidebar").click();
  await page.reload();
  await button("Expand sidebar").click();
  await button("My Day pages").click();
  await page
    .locator(".os-rail")
    .getByRole("link", { name: "Habits", exact: true })
    .waitFor();
  await button("My Day pages").click();
  await button("Open command palette").focus();
  await page.keyboard.press("Control+k");
  const search = page.getByRole("combobox", { name: "Find a command" });
  await search.fill("impossible-query");
  await page.getByText(/No matching commands/).waitFor();
  await search.fill("");
  await page.keyboard.press("ArrowDown");
  assert.equal(await search.getAttribute("aria-activedescendant"), "command-1");
  await page.keyboard.press("Escape");
  await page.waitForFunction(
    () =>
      document.activeElement?.getAttribute("aria-label") ===
      "Open command palette",
  );
  await page.keyboard.press("Meta+k");
  await search.fill("Focus timer");
  await page.keyboard.press("Enter");
  await page.waitForURL("**/focus");
  await visit("/dashboard");
  await button("Log activity").click();
  await page.getByRole("dialog").waitFor();
  await page.keyboard.press("Escape");
  await button("Profile and preferences").click();
  await button("System").click();
  await waitTheme("light");
  await page.emulateMedia({ colorScheme: "dark" });
  await waitTheme("dark");
  await page.reload();
  await page.locator(".os-center").waitFor();
  await waitTheme("dark");
  await page.emulateMedia({ colorScheme: "light" });
  await waitTheme("light");
  console.log(
    "PASS palette keyboard navigation, focus return, entry, sidebar, system theme persistence and OS changes",
  );
  for (const theme of ["light", "dark"]) {
    await button("Profile and preferences").click();
    await button(theme === "light" ? "Light" : "Dark").click();
    await waitTheme(theme);
    for (const width of [1440, 1024, 768, 390, 320]) {
      const suffix = theme + "-" + width;
      await page.setViewportSize({ width, height: width > 960 ? 960 : 844 });
      await visit("/dashboard");
      await waitTheme(theme);
      await page.locator(".os-week").waitFor();
      await button("Open command palette").focus();
      await page.keyboard.press("Tab");
      await page.keyboard.press("Shift+Tab");
      assert.ok(
        await button("Open command palette").evaluate(
          (el) =>
            el === document.activeElement &&
            parseFloat(getComputedStyle(el).outlineWidth) >= 2,
        ),
      );
      await page.evaluate(
        () =>
          new Promise((resolve, reject) => {
            const img = new Image();
            img.onload = () => resolve(true);
            img.onerror = reject;
            img.src = "/aurora/veil.webp";
          }),
      );
      assert.equal(await page.locator("main h1").count(), 1);
      assert.equal(
        await page
          .locator(".os-main main")
          .evaluate((el) => getComputedStyle(el).animationName),
        "none",
      );
      await capture("center-" + suffix);
      if (width <= 768) {
        await page.evaluate(() =>
          window.scrollTo(0, document.documentElement.scrollHeight),
        );
        assert.ok(
          await page.evaluate(
            () =>
              document.querySelector("main").getBoundingClientRect().bottom <=
              document.querySelector(".os-bottom").getBoundingClientRect().top,
          ),
        );
        await page.evaluate(() => window.scrollTo(0, 0));
      }
      const sizes = await page
        .locator(
          ".os-bar button,.os-bottom a,.os-bottom button,.os-center .os-btn",
        )
        .evaluateAll((nodes) =>
          nodes
            .map((el) => el.getBoundingClientRect())
            .filter((r) => r.width)
            .map((r) => [r.width, r.height]),
        );
      assert.ok(
        sizes.every(([w, h]) => w >= 44 && h >= 44),
        suffix + " touch " + JSON.stringify(sizes),
      );
      if (width <= 768) {
        await button("More").click();
        await page.getByRole("dialog", { name: "Navigation" }).waitFor();
        await capture("drawer-" + suffix);
        await page.keyboard.press("Escape");
      }
      await button("Open command palette").click();
      await search.waitFor();
      assert.equal(
        await search.evaluate((el) => el === document.activeElement),
        true,
      );
      await capture("palette-" + suffix);
      await page.keyboard.press("Escape");
      await visit("/copilot?q=What%20should%20I%20plan%20for%20tomorrow%3F");
      await page.getByText("Local coach", { exact: false }).waitFor();
      assert.match(
        await page.getByLabel("Your question").inputValue(),
        /tomorrow/,
      );
      await capture("copilot-" + suffix);
      await visit("/design-system");
      await page.locator(".os-chart svg.recharts-surface").first().waitFor();
      await capture("gallery-" + suffix);
      if (width === 1440)
        await page.screenshot({
          path: screenshots + "/collection-" + theme + ".png",
          fullPage: true,
          style: "nextjs-portal{display:none!important}",
        });
      await page.locator("summary").first().click();
      await page.getByRole("cell", { name: "Missing" }).first().waitFor();
      await page.getByRole("tab", { name: "Error" }).click();
      await page.getByText(/Your plan changed/).waitFor();
      await page.getByRole("tab", { name: "Loading" }).click();
      await page.getByText("Loading evidence…").waitFor();
      await button("Review example").click();
      await page.getByRole("dialog", { name: "Confirm example" }).waitFor();
      await page.keyboard.press("Escape");
      await page.waitForFunction(
        () => document.activeElement?.textContent === "Review example",
      );
      console.log(
        "PASS",
        suffix,
        "shell, touch, drawer where applicable, palette, Copilot, gallery, chart, confirmation and state tabs",
      );
    }
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
