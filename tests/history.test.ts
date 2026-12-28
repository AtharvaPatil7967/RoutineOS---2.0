import test from "node:test";
import assert from "node:assert/strict";
import { parseSheet } from "../src/lib/history";
test("history normalizes spreadsheet serials, zero and minute totals", () => {
  const { entries } = parseSheet("sample", [
    [
      "Dates",
      "Running",
      "WorkOut",
      "Study",
      "Night Sleep",
      "Afternoon Sleep",
      "Work on Hobby",
    ],
    [45292, "3 km 20", "0 min", "1.5 hr", "7 hr", "30 min", "yes"],
  ]);
  const r = entries[0].day!;
  assert.deepEqual(
    [
      r.date,
      r.studyMinutes,
      r.workoutDurationMinutes,
      r.runDistanceKm,
      r.runDurationMinutes,
      r.totalSleepHours,
      r.hobbyCompleted,
    ],
    ["2024-01-01", 90, 0, 3, 20, 7.5, true],
  );
});
test("history rejects impossible dates, negative values, ranges and duplicate headers", () => {
  const { entries } = parseSheet("sample", [
    ["Date", "Study"],
    ["31/02/24", 10],
    ["01/02/24", -1],
    ["2024-01-31", "2–3 hr"],
    ["2024-01-02", ""],
  ]);
  assert.equal(entries.length, 3);
  assert.ok(entries.every((r) => r.issue));
  assert.ok(
    parseSheet("dup", [["Dates", "Study", "StudyMinutes"]]).entries[0].issue,
  );
});
