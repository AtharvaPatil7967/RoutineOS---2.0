import { test } from "node:test";
import assert from "node:assert/strict";
import {
  actions,
  allowed,
  draft,
  dates,
  stateOn,
  sequenceFits,
  protocol,
  validEntry,
  templates,
  type Entry,
} from "../src/lib/labContract";
const p = draft(0, "2027-01-01");
test("Eight measurable templates and custom protocol pass validation", () => {
  assert.equal(templates.length, 9);
  templates.forEach((_, i) =>
    assert.deepEqual(protocol.parse(draft(i, p.start)), draft(i, p.start)),
  );
});
test("Reject empty assumptions, invalid scales, dates and arbitrary measurement fields", () => {
  for (const bad of [
    { a: p.b },
    { question: " " },
    { hypothesis: "" },
    { primary: "learning" },
    { secondary: "study" },
    { secondary: "count" },
    { threshold: 0 },
    { minimum: 9 },
    { pairs: 29 },
    { start: "2027-02-29" },
    { manual: "AB" },
    { method: "manual", manual: "A".repeat(16) },
    { a: "Sleep deprivation" },
  ])
    assert.equal(protocol.safeParse({ ...p, ...bad }).success, false);
});
test("Approved assignments, source, owner, report and random seed are never client fields", () => {
  for (const bad of [
    { source: "synthetic" },
    { owner: "forged" },
    { seed: 42 },
    { sequence: [] },
    { report: {} },
  ])
    assert.equal(
      actions.safeParse({ action: "create", protocol: { ...p, ...bad } })
        .success,
      false,
    );
  for (const action of ["activate", "propose"])
    assert.equal(
      actions.safeParse({ action, id: "a", version: 1 }).success,
      false,
    );
});
test("Gaps and fixed orders must match every slot", () => {
  const d = { ...p, gap: 1, method: "crossover" as const };
  const slots = dates(d).map((day, i) => ({
    day,
    assigned: "ABBA"[i % 4] as "A" | "B",
  }));
  assert.equal(slots.at(-1)?.day, "2027-01-31");
  assert.ok(sequenceFits(d, slots));
  assert.ok(sequenceFits(pairs(), slots));
  function pairs() {
    return { ...p, gap: 1 };
  }
  slots[0].assigned = "B";
  assert.ok(!sequenceFits(d, slots));
  assert.ok(!sequenceFits(pairs(), slots));
});
test("Lifecycle closes edits at activation and does not allow early testing", () => {
  assert.equal(stateOn("scheduled", p.start, p.start), "active");
  assert.equal(stateOn("paused", p.start, p.start), "paused");
  for (const state of ["scheduled", "active", "paused", "cancelled"] as const)
    for (const a of ["evaluate", "edit", "review", "propose"])
      assert.ok(!allowed[state].includes(a));
  assert.ok(allowed.paused.includes("cancel"));
  assert.deepEqual(allowed.cancelled, []);
});
test("Zero is measured, missing stays missing, denominators are required", () => {
  const d = draft(6, p.start);
  const entry: Entry = {
    amount: 0,
    total: 2,
    missed: false,
    deviation: false,
    note: "",
    followed: "A",
  };
  assert.ok(validEntry(d, entry));
  assert.ok(!validEntry(d, { ...entry, total: null }));
  assert.ok(!validEntry(d, { ...entry, amount: 3 }));
  assert.ok(!validEntry(p, entry));
  assert.ok(!validEntry(d, { ...entry, missed: true }));
  assert.ok(
    validEntry(d, {
      ...entry,
      amount: null,
      total: null,
      followed: null,
      missed: true,
    }),
  );
  assert.ok(
    !actions.safeParse({
      action: "record",
      id: "a",
      version: 1,
      day: p.start,
      entry: { ...entry, total: 0 },
      replace: false,
    }).success,
  );
});
