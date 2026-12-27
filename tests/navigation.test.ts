import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import {
  activeWorkspace,
  destinations,
  sections,
  workspaces,
} from "../src/components/layout/navigation";
import config from "../next.config";

test("Workspace hierarchy keeps all live pages and excludes planned commands", () => {
  assert.deepEqual(
    sections.map((s) => s.links.length),
    [4, 6, 3],
  );
  assert.equal(workspaces.filter((w) => w.status === "planned").length, 0);
  assert.equal(activeWorkspace("/digital-twin")?.label, "Digital Twin");
  assert.equal(activeWorkspace("/digital-twin")?.status, "available");
  for (const w of workspaces) {
    assert.equal(w.permission, "authenticated");
    if (w.status === "planned") assert.equal(w.href, null);
  }
  assert.equal(new Set(destinations.map((d) => d.href)).size, 17);
  assert.equal(activeWorkspace("/journal")?.status, "available");
  assert.equal(activeWorkspace("/memory")?.status, "available");
  assert.equal(activeWorkspace("/experiments")?.status, "available");
  assert.equal(activeWorkspace("/simulation")?.label, "Simulation Studio");
  assert.equal(activeWorkspace("/simulation")?.status, "available");
  for (const item of destinations) {
    assert.ok(existsSync("src/app" + item.href + "/page.tsx"));
    assert.ok(activeWorkspace(item.href));
  }
  assert.equal(activeWorkspace("/habits")?.label, "My Day");
  assert.equal(activeWorkspace("/monthly-review")?.label, "Reports");
  assert.deepEqual(
    destinations.filter((d) => d.mobile).map((d) => d.mobile),
    ["Today", "My Day", "Focus", "Copilot"],
  );
});
test("Each route alias redirects directly to one existing page", async () => {
  const redirects = await config.redirects!();
  assert.equal(redirects.length, 13);
  assert.equal(new Set(redirects.map((d) => d.source)).size, 13);
  for (const r of redirects) {
    assert.ok(!activeWorkspace(r.source));
    assert.ok(
      destinations
        .find((d) => d.href === r.destination)
        ?.aliases.includes(r.source),
    );
    assert.equal(r.permanent, false);
  }
});
const css = readFileSync("src/app/intelligence.css", "utf8");
function luminance(hex: string) {
  const full = hex.length === 3 ? [...hex].map((c) => c + c).join("") : hex;
  const [r, g, b] = full
    .match(/../g)!
    .map((v) => parseInt(v, 16) / 255)
    .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
for (const mode of ["dark", "light"])
  test(
    "Shared " + mode + " palette meets text and control contrast thresholds",
    () => {
      const colors = Object.fromEntries(
        [
          ...css
            .split(":root")
            [mode === "dark" ? 1 : 2].matchAll(/--os-([\w-]+): #([a-f0-9]+);/g),
        ].map(([, name, value]) => [name, luminance(value)]),
      );
      function check(a: string, b: string, threshold: number) {
        const ratio =
          (Math.max(colors[a], colors[b]) + 0.05) /
          (Math.min(colors[a], colors[b]) + 0.05);
        assert.ok(ratio >= threshold, a + " / " + b + " " + ratio);
        return ratio;
      }
      const text = [],
        ui = [];
      for (const bg of ["bg", "surface", "subtle"]) {
        for (const fg of [
          "ink",
          "muted",
          "primary",
          "intel",
          "warning",
          "success",
          "error",
          "info",
        ])
          text.push(check(fg, bg, 4.5));
        for (const fg of ["focus", "control"]) ui.push(check(fg, bg, 3));
      }
      text.push(check("on-primary", "primary", 4.5));
      console.log(
        mode,
        "minimum text contrast",
        Math.min(...text),
        "minimum UI contrast",
        Math.min(...ui),
      );
    },
  );
