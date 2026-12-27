import { test } from "node:test";
import assert from "node:assert/strict";
import {
  blankDay,
  totals,
  compare,
  order,
  page,
  evaluate,
  stage,
  period,
  transitions,
  draft,
  actionSchema,
  querySchema,
  type Event,
} from "../src/lib/lifeContract";
import { shift } from "../src/lib/behavior";
const start = "2024-02-28",
  end = "2024-02-29",
  today = "2024-03-02";
const choice = draft.parse({
  title: "Practice",
  category: "Study",
  date: start,
  context: "Project",
  alternatives: ["Read", "Build"],
  choice: "Build",
  reason: "Test skills",
  expectation: "Practice",
  criteria: "60 min total",
  assumptions: "",
  links: [],
  target: 60,
  review: end,
  method: "Study minutes",
});
const event = (id: string, date = start, at: string | null = null): Event => ({
  id,
  date,
  at,
  category: "Activity",
  owner: "test",
  source: "synthetic",
  ref: id,
  version: "1",
  entity: "DailyRoutine",
  status: "Observed",
  duration: 30,
  description: "Study",
  created: null,
  evidence: [id],
  links: ["goal"],
  metric: "study",
});
test("UTC calendar includes leap days and crosses the year", () => {
  assert.deepEqual(period(end, "month"), { start: "2024-02-01", end });
  assert.deepEqual(period("2025-01-01", "week"), {
    start: "2024-12-30",
    end: "2025-01-05",
  });
  assert.equal(shift("2024-03-10", 1), "2024-03-11");
  assert.equal(
    querySchema.safeParse({ view: "replay", date: "2025-02-29" }).success,
    false,
  );
});
test("event identities deduplicate and date-only ties remain deterministic", () => {
  const rows = [
    event("b"),
    event("a"),
    event("b"),
    event("d", start, start + "T13:00:00Z"),
    event("e", start, start + "T09:00:00Z"),
  ];
  assert.deepEqual(
    order(rows).map((x) => x.id),
    ["e", "d", "a", "b"],
  );
  assert.deepEqual(order(rows), order(rows.reverse()));
  assert.equal(order(rows)[2].at, null);
});
test("timeline filters before pagination and counts dates across pages", () => {
  const events = Array.from({ length: 15 }, (_, i) => event(String(i)));
  const q = {
    view: "timeline" as const,
    start,
    end,
    search: "study",
    page: 2,
    group: "month" as const,
  };
  assert.equal(page(events, q).events.length, 3);
  assert.equal(page(events, q).groups["2024-02-01"].dates, 1);
  assert.equal(page(events, { ...q, link: "other" }).total, 0);
  assert.equal(page(events, { ...q, category: "Decision" }).total, 0);
});
test("explicit zero differs from unobserved, timers do not increase study", () => {
  const d = blankDay(start);
  d.focus = 20;
  assert.equal(totals([d], { start, end }).stats[0].sum, null);
  d.study = 0;
  assert.equal(totals([d], { start, end }).stats[0].sum, 0);
  assert.equal(totals([d], { start, end }).stats[0].n, 1);
});
test("duration delta uses only paired dates and task ratio excludes breaks", () => {
  const d = blankDay(start);
  d.study = 40;
  d.planned = { study: 60, sleep: null, distance: null, exercise: null };
  d.blocks = [
    { kind: "study", label: "one", done: true, minutes: 60 },
    { kind: "break", label: "two", done: false, minutes: 5 },
  ];
  const out = totals([d, { ...blankDay(end), study: 80 }], { start, end });
  assert.deepEqual(
    [out.paired, out.difference, out.checked, out.tasks],
    [1, -20, 1, 1],
  );
});
test("partial, open or overlapping periods abstain", () => {
  const x = totals([{ ...blankDay(start), study: 25 }], { start, end: start });
  const y = totals([{ ...blankDay(end), study: 5 }], { start: end, end });
  assert.equal(compare(x, y, today).changes[0], -20);
  assert.equal(compare(x, y, end).changes[0], null);
  assert.equal(compare(y, y, today).changes[0], null);
  assert.equal(compare(x, { ...y, days: 28 }, today).changes[0], null);
});
test("decision requires distinct alternatives, a valid choice and a review window", () => {
  for (const partial of [
    { alternatives: ["Read", "Read"] },
    { choice: "Neither" },
    { review: "2024-01-01" },
    { links: ["x", "x"] },
  ])
    assert.ok(!draft.safeParse({ ...choice, ...partial }).success);
  assert.ok(
    !actionSchema.safeParse({ action: "create", draft: choice, userId: "x" })
      .success,
  );
});
test("decision transitions freeze original reasoning after confirmation", () => {
  assert.equal(stage("DECIDED", end, start), "DECIDED");
  assert.equal(stage("DECIDED", end, end), "AWAITING_REVIEW");
  assert.equal(stage("REVIEWED", end, today), "REVIEWED");
  assert.ok(!transitions.DECIDED.includes("edit"));
  assert.ok(transitions.REVIEWED.includes("revise"));
  assert.ok(!transitions.CANCELLED.includes("outcome"));
});
test("evaluation distinguishes absence, incomplete observation and measured shortfall", () => {
  const a = { ref: "A", date: start, value: 25 },
    b = { ref: "B", date: end, value: 20 };
  assert.equal(evaluate(choice, [], today).status, "Insufficient data");
  assert.equal(evaluate(choice, [a], today).status, "Inconclusive");
  assert.equal(evaluate(choice, [a, b], today).status, "Not met");
  assert.equal(evaluate(choice, [a, { ...b, value: 35 }], today).status, "Met");
  assert.equal(
    evaluate(choice, [a, b, { ...b, date: today, value: 200 }], today).result,
    45,
  );
});
test("manual and objective criteria remain distinct", () => {
  assert.equal(
    evaluate({ ...choice, method: "Manual" }, [], today, "Met").result,
    null,
  );
  const e = evaluate(
    { ...choice, method: "Assessment score", quiz: "fixed" },
    [
      { ref: "a", date: start, value: 30 },
      { ref: "b", date: end, value: 45 },
    ],
    today,
  );
  assert.equal(e.result, 45);
  assert.equal(e.status, "Not met");
});
test("bounded timeline grouping benchmark", () => {
  for (const n of [30, 300, 1000]) {
    const events = Array.from({ length: n * 3 }, (_, i) =>
      event(String(i), shift(start, -Math.floor(i / 3))),
    );
    const begin = performance.now();
    for (let i = 0; i < 20; i++)
      assert.equal(
        page(events, {
          view: "timeline",
          start: shift(start, -n),
          end,
          group: "week",
          search: "",
          page: 1,
        }).total,
        n * 3,
      );
    console.log(
      "Life grouping",
      n,
      ((performance.now() - begin) / 20).toFixed(3),
      "ms",
      (process.memoryUsage().heapUsed / 1048576).toFixed(1),
      "MiB",
    );
  }
});
