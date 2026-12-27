import assert from "node:assert/strict";
import { test } from "node:test";
import {
  advance,
  operations,
  privateReport,
} from "../src/lib/scenarioContract";

const input = {
  key: "A",
  name: "Balanced week",
  start: new Date(Date.now() + 86400000).toISOString().slice(0, 10),
  length: 2,
  deadline: 2,
  target: 200,
  days: [0, 1],
  study: 120,
  policy: "add",
  rate: 75,
  opening: 480,
  closing: 1140,
  available: 480,
  fixed: 60,
  rest: 90,
  personal: 30,
  task: 30,
  category: "projects",
  blocks: [],
  spare: 120,
  low: 60,
  high: 80,
  iterations: 500,
  seed: 42,
  axis: "study",
  change: 30,
  shock: "loss",
  loss: 120,
};
const request = { version: "6.0", action: "run", proposals: [input] };
test("Simulation inputs restrict actions, account fields and research controls", () => {
  assert.ok(operations.safeParse(request).success);
  for (const override of [
    { userId: "other" },
    { action: "apply" },
    { version: "5.0" },
    { source: "synthetic" },
    { id: "other" },
    { proposals: [input, input] },
    { action: "save", proposals: [input, { ...input, key: "B" }] },
  ])
    assert.ok(!operations.safeParse({ ...request, ...override }).success);
});
test("Simulation limits guard clocks, dates and bounded sampling", () => {
  assert.equal(advance("2028-02-28", 2), "2028-03-01");
  for (const override of [
    { start: "2027-02-29" },
    { length: 8 },
    { deadline: 3 },
    { days: [1, 1] },
    { low: 81 },
    { study: -1 },
    { available: 1441 },
    { opening: 1200 },
    { rate: 101 },
    { seed: -1 },
    { iterations: 5001 },
    { blocks: [{ kind: "fixed", offset: 1, at: 1420, minutes: 21 }] },
  ])
    assert.ok(
      !operations.safeParse({
        ...request,
        proposals: [{ ...input, ...override }],
      }).success,
    );
});
test("Private reports require owner and result metadata", () => {
  assert.ok(!privateReport.safeParse({ owner: "x", results: [] }).success);
  assert.ok(
    !operations.safeParse({ action: "delete", id: "x", owner: "x" }).success,
  );
  assert.ok(operations.safeParse({ action: "delete", id: "x" }).success);
});
