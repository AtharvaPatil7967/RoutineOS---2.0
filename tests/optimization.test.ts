import assert from "node:assert/strict";
import { test } from "node:test";
import {
  actions,
  capacity,
  response,
  verify,
  type Input,
  type Candidate,
  type Settings,
} from "../src/lib/optimizationContract";
const first = {
  id: "A",
  label: "Read",
  kind: "study" as const,
  minutes: 60,
  original: 0,
  priority: 5,
  due: 0,
  after: null,
  required: true,
  favorite: false,
};
const settings: Settings = {
  start: "2026-12-19",
  length: 1,
  scenario: null,
  revision: "abc",
  mode: "duration",
  opening: 0,
  closing: 1440,
  available: 200,
  fixed: 15,
  rest: 60,
  personal: 30,
  rate: null,
  blocks: [],
  preference: "early",
  tasks: [first],
  event: null,
};
const day = {
  start: 0,
  end: 1440,
  available: 200,
  rest: 60,
  personal: 30,
  fixed: 15,
  reserved: 20,
  busy: [],
  slots: 16,
  room: 1440,
};
const input: Input = {
  settings,
  source: "synthetic",
  effective: [{ ...first, earliest: 0 }],
  days: [day],
  baseline: [],
  completed: [],
  reference: "test",
  rateSource: "none",
  period: 1,
  goal: 100,
  observed: 0,
  retainedStudy: 0,
  asOf: "2026-12-19T00:00:00.000Z",
};
const row = { id: "A", day: 0, at: null, minutes: 60 };
const c: Candidate = {
  strategy: "priority",
  rows: [row],
  deferred: [],
  metrics: {
    priority: 5,
    goal: 60,
    study: 60,
    assigned: 60,
    covered: 1,
    changes: 0,
    favorites: 0,
    spread: 0,
    unused: [15],
  },
};
test("Schedule verifier recomputes capacity and score totals", () => {
  assert.equal(capacity(day), 75);
  assert.deepEqual(verify(input, c), []);
  assert.ok(
    verify(input, { ...c, metrics: { ...c.metrics, priority: 50 } }).length,
  );
  assert.ok(verify({ ...input, days: [{ ...day, rest: 80 }] }, c, true).length);
  assert.ok(verify({ ...input, days: [{ ...day, slots: 0 }] }, c).length);
});
test("Schedule verifier rejects missing, duplicate, early, fabricated or mistimed work", () => {
  for (const rows of [
    [],
    [row, row],
    [{ ...row, id: "B" }],
    [{ ...row, day: 1 }],
    [{ ...row, minutes: 45 }],
    [{ ...row, at: 0 }],
  ])
    assert.ok(verify(input, { ...c, rows }).length);
  assert.ok(
    verify({ ...input, effective: [{ ...first, earliest: 1 }] }, c).length,
  );
  assert.ok(
    verify({ ...input, effective: [{ ...first, earliest: 0, after: "B" }] }, c)
      .length,
  );
  assert.ok(
    verify(
      {
        ...input,
        settings: { ...settings, mode: "clock" },
        days: [{ ...day, busy: [{ start: 55, end: 60 }] }],
      },
      { ...c, rows: [{ ...row, at: 0 }] },
      true,
    ).includes("Conflicting or out-of-window blocks"),
  );
});
test("Approval accepts only stored identifiers, a strategy and affirmative confirmation", () => {
  const approve = {
    action: "approve",
    id: "a",
    strategy: "stable",
    confirm: "APPLY",
  };
  assert.ok(actions.safeParse(approve).success);
  for (const v of [
    { owner: "other" },
    { confirm: "yes" },
    { rows: [] },
    { strategy: "AI" },
    { settings },
  ])
    assert.ok(!actions.safeParse({ ...approve, ...v }).success);
  assert.ok(!actions.safeParse({ action: "restore", id: "a" }).success);
});
test("Proposal contracts bound tasks and exclude forged evidence and worker data", () => {
  const gen = { action: "generate", settings, version: "7.0" };
  assert.ok(actions.safeParse(gen).success);
  for (const v of [
    { tasks: Array(51).fill(first) },
    { tasks: [{ ...first, minutes: 0 }] },
    { length: 8 },
    { source: "user-entered" },
    { event: { origin: "forecast", kind: "loss", value: 30, task: null } },
  ])
    assert.ok(
      !actions.safeParse({ ...gen, settings: { ...settings, ...v } }).success,
    );
  assert.ok(!response.safeParse({ version: "7.0", candidates: [c] }).success);
});
