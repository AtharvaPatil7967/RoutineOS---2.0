import test from "node:test";
import assert from "node:assert/strict";
import { demoSleep } from "../src/lib/demoSleep";
import { twinSchema } from "../src/lib/twinContract";

test("All 30 synthetic sleep totals agree with their overnight clocks and naps", () => {
  const minutes = (s: string) =>
    Number(s.slice(0, 2)) * 60 + Number(s.slice(-2));
  for (let i = 0; i < 30; i++) {
    const v = demoSleep(i);
    assert.equal(
      (minutes(v.wakeTime) - minutes(v.bedtime) + 1440) % 1440,
      Math.round(v.sleepNight * 60),
    );
    assert.equal(
      Math.round(v.totalSleep * 60),
      Math.round((v.sleepNight + v.sleepAfternoon) * 60),
    );
  }
  assert.equal(demoSleep(1).wakeTime, "06:48");
});
test("Twin protocol rejects missing evidence and out-of-domain percentages", () => {
  const metric = {
    dimension: "study",
    id: "study.active",
    label: "Active",
    value: 100,
    unit: "%",
    n: 1,
    days: 1,
    span: 30,
    latest: "2026-01-01",
    refs: [0],
    method: "Share",
    state: "available",
  };
  const shape = twinSchema.shape.metrics;
  assert.ok(shape.safeParse([metric]).success);
  for (const change of [
    { value: 101 },
    { value: null },
    { days: 31 },
    { refs: [-1] },
    { owner: "another" },
  ]) {
    assert.equal(shape.safeParse([{ ...metric, ...change }]).success, false);
  }
});
test("Twin rejects unsupported associations and incompatible effects", () => {
  const group = { label: "paired", value: 0.5, n: 20, possible: 30 };
  const stamp = "2026-01-31T00:00:00Z";
  const f = {
    id: "sleepStudy",
    dimension: "sleep",
    label: "Sleep and study",
    unit: "ρ",
    category: "association",
    effect: 0.5,
    threshold: 0.35,
    groups: [group],
    sensitivity: [0.7, 0.3],
    method: "Spearman",
    limitation: "Observational",
    refs: Array.from({ length: 20 }, (_, i) => i),
    statement: "Exploratory",
    n: 20,
    version: "4.0.0",
    source: "synthetic",
    createdAt: stamp,
    asOf: stamp,
    start: "2026-01-02",
    end: "2026-01-31",
  };
  const parse = (item: unknown) =>
    twinSchema.shape.findings.element.safeParse(item).success;
  assert.ok(parse(f));
  for (const change of [
    { sensitivity: [-0.2, 0.6] },
    { effect: 1 },
    { groups: [{ ...group, n: 19 }], n: 19 },
    { version: "new" },
  ])
    assert.equal(parse({ ...f, ...change }), false);
});
