import { test } from "node:test";
import assert from "node:assert/strict";
import { isolatedDemo } from "../src/lib/demo";
import {
  blockKey,
  completedBlocks,
  daysBetween,
  moveDay,
  checkSummary,
} from "../src/lib/dayView";
test("Demo requires the isolated launcher, development mode and matching local targets", () => {
  const url = "postgresql://routineos_local@127.0.0.1:4210/postgres";
  const dev = {
    NODE_ENV: "development",
    ROUTINEOS_ISOLATED_DEMO: "1",
    DATABASE_URL: url,
    DIRECT_URL: url,
  } as const;
  assert.equal(isolatedDemo(dev), true);
  assert.equal(isolatedDemo({ ...dev, NODE_ENV: "production" }), false);
  assert.equal(
    isolatedDemo({ ...dev, ROUTINEOS_ISOLATED_DEMO: undefined }),
    false,
  );
  assert.equal(isolatedDemo({ ...dev, DIRECT_URL: undefined }), false);
  for (const target of [
    url.replace("127.0.0.1", "host.invalid"),
    url + "?host=example.invalid",
    "invalid",
  ])
    assert.equal(
      isolatedDemo({ ...dev, DATABASE_URL: target, DIRECT_URL: target }),
      false,
    );
});
test("Calendar navigation crosses leap days and retains dates without measurements", () => {
  assert.deepEqual(daysBetween("2024-02-28", "2024-03-01"), [
    "2024-02-28",
    "2024-02-29",
    "2024-03-01",
  ]);
  assert.equal(moveDay("2026-01-01", -1), "2025-12-31");
});
test("Habit denominators use only saved checks within each period", () => {
  const rows = [
    { date: "2026-03-01", state: "missed" },
    { date: "2026-03-09", state: "done" },
  ];
  assert.deepEqual(checkSummary(rows, "2026-03-03", "2026-03-09"), {
    done: 1,
    observed: 1,
  });
  assert.deepEqual(checkSummary(rows, "2026-03-01", "2026-03-09"), {
    done: 1,
    observed: 2,
  });
  assert.deepEqual(checkSummary([], "2026-03-01", "2026-03-09"), {
    done: 0,
    observed: 0,
  });
});
test("Plan checks stay specific to unchanged blocks and older plans remain readable", () => {
  const block = { label: "Read", kind: "study", minutes: 40 } as const;
  const raw = JSON.stringify({ routineOsChecked: [blockKey(block, 0)] });
  assert.deepEqual(completedBlocks(raw, [block, block]), [true, false]);
  assert.deepEqual(completedBlocks(raw, [{ ...block, minutes: 50 }]), [false]);
  assert.deepEqual(completedBlocks(null, [block]), [false]);
});
