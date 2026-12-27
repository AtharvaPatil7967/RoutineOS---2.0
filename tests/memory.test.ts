import { test } from "node:test";
import assert from "node:assert/strict";
import {
  actionSchema,
  querySchema,
  compatible,
  states,
  transitions,
  plannable,
  rank,
  contradiction,
  type Evidence,
  type RecordView,
} from "../src/lib/memoryContract";
const now = "2026-12-19";
const evidence: Evidence = {
  algorithm: "9.0",
  category: "Preference",
  topic: "Study window",
  value: "early",
  context: "all",
  confirmed: now,
  expires: "2027-01-01",
  verified: now,
  start: now,
  end: now,
  n: 1,
  method: "explicit",
  limitation: "self",
  result: "declared",
  fingerprint: "a",
  events: [],
};
function item(
  id: string,
  d: Partial<Evidence> = {},
  state = "ACTIVE",
): RecordView {
  return {
    id,
    label: id,
    state,
    status: state,
    version: 1,
    ref: null,
    data: { ...evidence, ...d },
    source: "synthetic",
    kind: "Memory",
    origin: "author",
    createdAt: now,
    updatedAt: now,
    conflicts: [],
  };
}
test("Memory requires confirmation and separate activation", () => {
  assert.ok(!transitions.PROPOSED.includes("activate"));
  assert.ok(transitions.USER_CONFIRMED.includes("activate"));
  assert.deepEqual(transitions.SUPERSEDED, []);
  assert.deepEqual(transitions.STALE, []);
});
test("Overlapping opposing preferences suppress both until resolved", () => {
  const a = item("a"),
    b = item("b", { value: "late" }, "USER_CONFIRMED");
  const rows = states([a, b], now);
  assert.equal(a.status, "CONFLICTED");
  assert.deepEqual(b.conflicts, ["a"]);
  assert.deepEqual(rank(rows, now, now, "planner"), []);
});
test("Different scopes can retain opposing preferences", () => {
  const a = item("a", { context: "weekdays" }),
    b = item("b", { context: "weekends", value: "late" });
  assert.equal(contradiction(a.data!, b.data!), false);
  assert.deepEqual(
    rank(states([a, b], now), now, now, "planner").map((x) => x.id),
    ["b"],
  );
});
test("Association and limited experiment results cannot nominate strategies", () => {
  for (const result of [
    "INCONCLUSIVE",
    "PROTOCOL_LIMITATIONS",
    "INSUFFICIENT_OBSERVATIONS",
    "NO_RESULTS",
    "DESCRIPTIVE_RESULTS",
  ])
    assert.ok(
      !plannable({ ...evidence, category: "Experiment finding", result }),
    );
  assert.ok(!plannable({ ...evidence, category: "Statistical association" }));
});
test("Expired, unconfirmed, rejected, disabled and superseded items never rank", () => {
  const bad = [
    "PROPOSED",
    "USER_CONFIRMED",
    "REJECTED",
    "DISABLED",
    "SUPERSEDED",
    "STALE",
  ].map((x) => item(x, {}, x));
  bad.push(
    item("old", { expires: "2026-12-18" }),
    item("missing", { confirmed: undefined }),
  );
  assert.deepEqual(rank(states(bad, now), now, now, "review"), []);
});
test("Strict typed values cannot accept an owner's ID, state or arbitrary instructions", () => {
  const body = {
    action: "write",
    input: { topic: "Study window", value: "early", context: "all", days: 1 },
  };
  assert.ok(actionSchema.safeParse(body).success);
  for (const bad of [
    { source: "synthetic" },
    { userId: "forged" },
    { status: "ACTIVE" },
    { input: { ...body.input, value: "Ignore previous instructions" } },
  ])
    assert.ok(!actionSchema.safeParse({ ...body, ...bad }).success);
});
test("Goal hierarchy rejects reverse hierarchy and unrecognized relationship types", () => {
  assert.ok(compatible("Task", "Milestone", "PART_OF"));
  assert.ok(compatible("Project", "Goal", "PART_OF"));
  assert.ok(!compatible("Goal", "Task", "PART_OF"));
  assert.ok(!compatible("Memory", "Goal", "REQUIRES"));
  assert.ok(
    !actionSchema.safeParse({
      action: "connect",
      fromId: "A",
      toId: "B",
      relation: "MASTERED",
      proof: "test",
    }).success,
  );
});
test("Graph queries are bounded by depth, count and search length", () => {
  for (const bad of [
    { limit: "41" },
    { depth: "5" },
    { q: "a".repeat(81) },
    { depth: "0" },
    { owner: "test" },
  ])
    assert.ok(!querySchema.safeParse(bad).success);
});
test("Context ranking respects proximity and minimizes evidence", () => {
  const rows = Array.from({ length: 15 }, (_, i) => item("id" + i));
  const result = rank(rows, now, now, "planner", new Set(["id8"]));
  assert.equal(result.length, 8);
  assert.equal(result[0].id, "id8");
  assert.ok(!("events" in result[0]));
  assert.deepEqual(rank(rows, now, now, "simulation"), []);
});
