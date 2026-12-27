import { test } from "node:test";
import assert from "node:assert/strict";
import { forecastSchema } from "../src/lib/forecastContract";

const point = {
  method: "weekday-28-v1",
  day: "2026-09-08",
  h: 1,
  n: 40,
  minutes: 90,
  peers: 5,
  metrics: null,
  band: null,
};
test("Future durations and bands require physical bounds and replay evidence", () => {
  const schema = forecastSchema.shape.daily.element;
  assert.ok(schema.safeParse(point).success);
  for (const diff of [
    { minutes: -1 },
    { minutes: 1441 },
    { h: 4 },
    { peers: 50 },
    { method: "ridge" },
    { band: { lower: 0, upper: 100, coverage: 0.9, n: 20, width: 100 } },
  ]) {
    assert.equal(schema.safeParse({ ...point, ...diff }).success, false);
  }
});
test("Forecast contract blocks swapped dates, live synthetic models and false outcomes", () => {
  const schema = forecastSchema.shape.model;
  const model = {
    id: "a".repeat(64),
    status: "VALIDATION_FAILED",
    trained: "2026-09-07T12:00:00Z",
    start: null,
    cutoff: null,
    active: false,
    baseline: null,
    candidate: null,
    reference: null,
    coverage: null,
    width: null,
    bytes: 0,
    shadow: null,
    comparing: false,
  };
  assert.ok(schema.safeParse(model).success);
  for (const change of [
    { active: true },
    { shadow: 45 },
    { status: "RESEARCH_ONLY" },
    { comparing: true },
  ])
    assert.equal(schema.safeParse({ ...model, ...change }).success, false);
  const report = {
    owner: "a".repeat(64),
    sources: [],
    version: "5.0",
    source: "synthetic",
    generated: model.trained,
    asOf: model.trained,
    origin: "2026-09-07",
    state: "NO_DATA",
    model: null,
    n: 0,
    matched: 0,
    first: null,
    last: null,
    removed: 0,
    invalidated: false,
    weekly: null,
    goal: null,
    alerts: [],
    daily: [],
    history: [],
    task: { method: "unavailable", minutes: null, n: 0, mad: null },
    adherence: { ratio: null, n: 0, plan: null },
    chart: Array.from({ length: 28 }, (_, i) => ({
      day: new Date(Date.parse("2026-09-07") - (27 - i) * 86400000)
        .toISOString()
        .slice(0, 10),
      actual: null,
      replay: null,
    })),
  };
  assert.ok(forecastSchema.safeParse(report).success);
  for (const change of [
    { chart: report.chart.slice().reverse() },
    { source: "user-entered", model },
    {
      history: [
        {
          day: "2026-09-08",
          issued: model.trained,
          model: point.method,
          minutes: 10,
          h: 1,
          status: "observed",
          actual: 0,
        },
      ],
    },
  ])
    assert.equal(
      forecastSchema.safeParse({ ...report, ...change }).success,
      false,
    );
});
test("Partial week totals cannot misrepresent the observed prefix", () => {
  const schema = forecastSchema.shape.weekly;
  const w = {
    end: "2026-09-13",
    observed: 300,
    remaining: 450,
    total: 750,
    historical: 725,
    weeks: 4,
    metrics: null,
    band: null,
  };
  assert.ok(schema.safeParse(w).success);
  assert.equal(schema.safeParse({ ...w, total: 450 }).success, false);
  assert.equal(schema.safeParse({ ...w, weeks: 2 }).success, false);
});
