import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";

const publicPages = ["", "login", "register"];
const privatePages = [
  "dashboard",
  "daily-log",
  "calendar",
  "analytics",
  "goals",
  "weekly-analysis",
  "monthly-review",
  "assistant",
  "planner",
  "habits",
  "focus",
  "settings",
];
export async function auditScreens({ browser, base, cookie, directory }) {
  mkdirSync(directory, { recursive: true });
  const results = [];
  for (const theme of ["dark", "light"]) {
    const context = await browser.newContext({
      colorScheme: theme,
      viewport: { width: 1280, height: 900 },
      reducedMotion: "reduce",
    });
    try {
      const page = await context.newPage();
      const capture = async (path) => {
        const loaded = await page.goto(base + "/" + path);
        assert.equal(loaded?.status(), 200, path);
        const heading = page.locator("h1").first();
        await heading.waitFor();
        if (path && !publicPages.includes(path)) {
          await page.waitForFunction(
            (value) => document.documentElement.dataset.theme === value,
            theme,
          );
        }
        if (path === "daily-log" || path === "goals") {
          await page
            .getByText(/Loading routine records|Loading goal benchmarks/)
            .waitFor({ state: "hidden" });
        }
        if (path === "assistant") {
          await page.getByText("Local coach", { exact: false }).waitFor();
        }
        if (path === "settings") {
          await page.getByRole("heading", { name: "Daily reminder" }).waitFor();
        }

        const content = {
          analytics: "Activity Time Series",
          "weekly-analysis": "Weekly goals",
          "monthly-review": "Month over month",
          planner: "Routine templates",
        }[path];
        if (content)
          await page
            .getByRole("heading", { name: content, exact: true })
            .waitFor({ timeout: 10000 });
        await page.evaluate(() => document.fonts.ready.then(() => true));
        assert.ok(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth + 1,
          ),
          path,
        );
        results.push({
          theme,
          path: path || "landing",
          heading: await heading.textContent(),
        });
        await page.screenshot({
          path: directory + "/" + theme + "-" + (path || "landing") + ".png",
        });
      };
      for (const path of publicPages) await capture(path);
      const [name, ...value] = cookie.split("=");
      await context.addCookies([{ name, value: value.join("="), url: base }]);
      const settings = await context.request.put(base + "/api/settings", {
        data: { theme },
      });
      assert.equal(settings.status(), 200);
      for (const path of privatePages) await capture(path);
      assert.equal(
        await page.evaluate(() => document.documentElement.dataset.theme),
        theme,
      );
    } finally {
      await context.close();
    }
  }
  writeFileSync(directory + "/index.json", JSON.stringify(results, null, 2));
  console.log(
    "Captured",
    results.length,
    "light/dark page screenshots in",
    directory,
  );
}
