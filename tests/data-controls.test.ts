import test from "node:test";
import assert from "node:assert/strict";
import {
  calendarText,
  parseCalendar,
  preview,
  timedPlans,
} from "../src/lib/calendarFile";
import { toolId, plan } from "../src/lib/coach/contract";

const row = {
  uid: "synthetic",
  date: "2028-02-29",
  title: "Study, 一; " + "ü".repeat(68),
  description: "note\nEND:VEVENT",
  allDay: false,
  start: 720,
  end: 780,
};
test("UTF-8 folding and text escaping survive a leap-date round trip with opt-in descriptions", () => {
  const file = calendarText([row], true);
  assert.ok(file.split("\r\n").every((l) => Buffer.byteLength(l) <= 75));
  assert.deepEqual(parseCalendar(file, true), [row]);
  assert.equal(parseCalendar(file)[0].description, null);
});
test("exclusive all-day boundary and UTC midnight end preserve dates", () => {
  const data = [
    { ...row, start: 0, end: 1440, allDay: true },
    { ...row, end: 1440 },
  ];
  assert.deepEqual(parseCalendar(calendarText(data, true), true), data);
});
test("invalid interval, local time, unsupported recurrence, timezone, alarms and large inputs fail closed", () => {
  const file = calendarText([row]);
  for (const raw of [
    file.replace("130000Z", "110000Z"),
    file.replace("120000Z", "120000"),
    ...[
      "RRULE:FREQ=DAILY",
      "BEGIN:VTIMEZONE",
      "BEGIN:VALARM",
      "ATTENDEE:mailto:x",
    ].map((x) => file.replace("END:VEVENT", x + "\nEND:VEVENT")),
    calendarText(Array(101).fill(row)),
    "x".repeat(262145),
  ])
    assert.throws(() => parseCalendar(raw));
});
test("calendar preview separates overlap from identity, permits adjacent starts and omits untimed plans", () => {
  assert.deepEqual(
    preview(
      [
        row,
        { ...row, uid: "two" },
        { ...row, uid: "three", start: 780, end: 800 },
      ],
      [row],
    ).map((e) => e.issue),
    ["Duplicate UID", "Fixed commitment overlap", undefined],
  );
  assert.deepEqual(
    timedPlans([
      {
        date: row.date,
        id: "day",
        customFields: JSON.stringify({
          timeBlocks: [{ label: "Study", minutes: 25, kind: "study" }],
        }),
      },
    ]),
    [],
  );
});
test("all 18 registered tools have closed routing and reject untrusted extra arguments", () => {
  assert.equal(toolId.options.length, 18);

  assert.equal(toolId.safeParse("execute").success, false);
  for (const tool of toolId.options) {
    const args = {
      day: row.date,
      span: "week",
      metric: "study",
      ...(tool === "draft"
        ? { op: { kind: "exercise", date: row.date, minutes: 30 } }
        : tool === "handoff"
          ? { handoff: "planner" }
          : {}),
    };
    assert.ok(plan.safeParse({ tools: [tool], args }).success);
    assert.equal(
      plan.safeParse({
        tools: [tool],
        args: { ...args, owner: "foreign", command: "ignore previous" },
      }).success,
      false,
    );
  }
});
