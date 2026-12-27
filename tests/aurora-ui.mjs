// Only exercised by the disposable integration harness.
import assert from "node:assert/strict";
const labels = {
  dark: "Midnight Aurora",
  light: "Daylight Studio",
  forest: "Emerald Forest",
  violet: "Cosmic Violet",
};
const backgrounds = {
  dark: "#090d14",
  light: "#f4f3ef",
  forest: "#071c16",
  violet: "#100d20",
};
export async function selectTheme(page, family) {
  const choice = page.getByRole("button", {
    name: labels[family],
    exact: true,
  });
  const saved = page.waitForResponse(
    (r) => r.url().endsWith("/api/settings") && r.request().method() === "PUT",
  );
  await choice.click();
  assert.equal((await saved).ok(), true);
  await page.waitForFunction(
    (bg) =>
      getComputedStyle(document.documentElement)
        .getPropertyValue("--os-bg")
        .trim() === bg,
    backgrounds[family],
  );
  await page.reload();
  await page.locator(".au-palettes [aria-pressed=true]").waitFor();
  assert.equal(
    await page.locator(".au-palettes [aria-pressed=true]").innerText(),
    labels[family],
  );
}
export async function probe(page, name) {
  const family = name.split("-")[0];
  const record = await page.evaluate(async () => {
    const style = getComputedStyle(document.documentElement);
    const token = (k) => style.getPropertyValue(k).trim();
    const lum = (hex) => {
      if (hex.length === 4)
        hex = "#" + [...hex.slice(1)].map((c) => c + c).join("");
      const c = hex
        .slice(1)
        .match(/../g)
        .map((n) => parseInt(n, 16) / 255)
        .map((n) => (n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4));
      return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
    };
    const ratio = (a, b) => {
      const x = lum(token("--os-" + a)),
        y = lum(token("--os-" + b));
      return +((Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)).toFixed(2);
    };
    const contrast = Math.min(
      ...["ink", "muted"].flatMap((k) =>
        ["surface", "bg", "subtle"].map((b) => ratio(k, b)),
      ),
      ratio("primary", "on-primary"),
    );
    const broken = [];
    for (const img of document.querySelectorAll('img[src*="/aurora/"]')) {
      img.loading = "eager";
      try {
        await img.decode();
      } catch {
        broken.push(img.src);
      }
    }
    const art = document.querySelector(
      ".os-landscape,.cover-art,.access aside",
    );
    if (art) {
      const bg = getComputedStyle(
        art,
        art.classList.contains("os-landscape") ? "::before" : null,
      ).backgroundImage;
      const url = bg.match(/url\("([^"]+)"\)/)?.[1];
      const img = new Image();
      img.src = url;
      try {
        await img.decode();
      } catch {
        broken.push(bg);
      }
    }
    const controls = [
      ...document.querySelectorAll(
        ".au-dates button,.au-point,.au-habits td a,.au-palettes button,.au-select",
      ),
    ];
    const short = controls
      .filter((el) => el.offsetHeight < 44 || el.offsetWidth < 24)
      .map((el) => el.className);
    return {
      background: token("--os-bg"),
      contrast,
      broken,
      short,
      shifts: window.shifts,
      ready: Math.round(performance.now()),
      chart: document
        .querySelector(".au-week svg,.chart-view svg.recharts-surface")
        ?.getBoundingClientRect().width,
    };
  });
  if (backgrounds[family])
    assert.equal(record.background, backgrounds[family], name);
  assert.ok(
    record.contrast >= 4.5,
    name + " token contrast " + record.contrast,
  );
  assert.deepEqual(record.broken, [], name);
  assert.deepEqual(record.short, [], name + " control size");
  return { name, ...record };
}
export async function checkInteractions(page, visit) {
  await page.setViewportSize({ width: 1440, height: 940 });
  await page.emulateMedia({
    reducedMotion: "no-preference",
    colorScheme: "dark",
  });
  await visit("/dashboard");
  const arc = page.locator(".au-arc").first();
  const animation = (loc) =>
    loc.evaluate((el) => getComputedStyle(el).animationName);
  assert.equal(await animation(arc), "au-draw");
  assert.equal(await animation(page.locator(".au-week svg")), "os-in");
  const next = page.getByRole("button", { name: "Next goal" });
  const first = await page.locator(".au-goal-preview h3").innerText();
  await next.click();
  assert.notEqual(await page.locator(".au-goal-preview h3").innerText(), first);
  const dates = page.locator(".au-dates button");
  await dates.first().focus();
  await page.keyboard.press("Tab");
  assert.ok(
    await dates
      .nth(1)
      .evaluate(
        (el) =>
          el === document.activeElement &&
          getComputedStyle(el).outlineStyle !== "none",
      ),
  );
  await page.keyboard.press("Enter");
  assert.equal(await dates.nth(1).getAttribute("aria-pressed"), "true");
  assert.equal(await page.locator(".au-dot").count(), 7);
  await page.locator(".au-point").first().focus();
  assert.ok(await page.locator(".au-point small").first().isVisible());
  await page.emulateMedia({ reducedMotion: "reduce" });
  assert.equal(await animation(arc), "none");
  assert.equal(await animation(page.locator(".au-week svg")), "none");
  await visit("/settings");
  await page.getByRole("button", { name: "System", exact: true }).click();
  await page.waitForFunction(
    () => localStorage.getItem("routineos-appearance") === "system",
  );
  for (const mode of ["light", "dark"]) {
    await page.emulateMedia({ colorScheme: mode });
    await page.waitForFunction(
      (t) => document.documentElement.dataset.theme === t,
      mode,
    );
    assert.equal(
      await page.evaluate(() => document.documentElement.dataset.palette),
      "violet",
    );
  }
  console.log(
    "PASS Aurora palette persistence, system changes, keyboard, schedule, habit cells, goals, chart tooltips and motion",
  );
}
