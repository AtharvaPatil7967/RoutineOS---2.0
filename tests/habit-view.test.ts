import { test } from "node:test";
import assert from "node:assert/strict";
import { applyCheck, dashboardHabits } from "../src/lib/habitView";

const today = "2026-12-28";
const check = { habitId: "a", date: today, state: "done" };
const habit = {
  id: "a",
  name: "Read",
  weekdays: [1],
  paused: false,
  startDate: today,
  checks: [{ ...check, date: "2026-12-27" }],
};

test("weekly checks preserve other dates and other rows without mutating saved state", () => {
  const other = { ...habit, id: "b", checks: [] };
  const before = [habit, other];
  const done = applyCheck(before, check);
  assert.equal(done[1], other);
  assert.equal(done[0].checks.length, 2);
  const changed = applyCheck(done, { ...check, state: "missed" });
  assert.equal(changed[0].checks.length, 2);
  assert.equal(changed[0].checks[1].state, "missed");
  assert.equal(done[0].checks[1].state, "done");
  assert.deepEqual(
    applyCheck(changed, { ...check, state: "unlogged" }),
    before,
  );
  assert.equal(before[0].checks.length, 1);
});

test("dashboard uses all scheduled rows for counts and only five rows for the map", () => {
  const data = dashboardHabits(
    [
      habit,
      { ...habit, id: "b", paused: true },
      { ...habit, id: "c", weekdays: [2] },
      { ...habit, id: "d", startDate: "2026-12-29" },
      {
        ...habit,
        id: "e",
        checks: [{ ...check, habitId: "e", state: "missed" }],
      },
      { ...habit, id: "f", checks: [{ ...check, habitId: "f" }] },
    ],
    today,
    1,
  );
  assert.deepEqual(data.todayHabits, { scheduled: 3, done: 1, next: "Read" });
  assert.equal(data.habitWeek.length, 5);
  assert.equal(data.habitWeek[1].paused, true);
  assert.equal(dashboardHabits([], today, 1).todayHabits.next, null);
});
