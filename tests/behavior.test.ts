import { test } from "node:test";
import assert from "node:assert/strict";
import {
  summarize,
  forecast,
  matchedWeekAverage,
  goalProjection,
  periodSchema,
  preceding,
  shift,
  correlation,
  study,
} from "../src/lib/behavior";
test("goal estimates require complete observations and days remaining in the period", () => {
  const periodStart = "2026-11-16",
    today = "2026-11-18",
    end = "2026-11-22";
  assert.deepEqual(goalProjection(9, 3, periodStart, today, end), {
    amount: 21,
    observations: 3,
    end,
  });
  assert.equal(goalProjection(9, 2, periodStart, today, end), null);
  assert.equal(goalProjection(9, 3, periodStart, today, today), null);
});
import { computeSafeDelta } from "../src/lib/analytics";
import { chooseLocalAnswer } from "../src/lib/coach/local";
import { localDraft } from "../src/lib/entryDraft";
import {
  calculateSleepDuration,
  parseExistingStudy,
  parseStudyDurationInput,
} from "../src/lib/durationUtils";
const empty = {
  date: "2026-09-01",
  studyHours: null,
  studyMinutes: null,
  totalSleepHours: null,
  runDistanceKm: null,
  workoutDurationMinutes: null,
  dailyScore: null,
  hobbyCompleted: false,
};
test("civil ranges reject impossible dates and keep inclusive previous periods", () => {
  assert.equal(
    periodSchema.safeParse({ start: "2026-02-30", end: "2026-03-01" }).success,
    false,
  );
  assert.deepEqual(preceding({ start: "2024-03-01", end: "2024-03-07" }), {
    start: "2024-02-23",
    end: "2024-02-29",
  });
});
test("synchronized, legacy, zero and missing observations stay distinct", () => {
  assert.equal(study({ studyHours: 1.5, studyMinutes: 90 }), 1.5);
  assert.equal(parseExistingStudy(30, 1).totalMinutes, 90);
  assert.equal(study(empty), null);
  assert.equal(study({ ...empty, studyMinutes: 0 }), 0);
  const r = summarize(
    [
      empty,
      { ...empty, date: "2026-09-02", studyMinutes: 0, totalSleepHours: 0 },
    ],
    [],
  );
  assert.equal(r.studyHours, 0);
  assert.equal(r.studyDays, 1);
  assert.equal(r.meanSleep, 0);
  assert.equal(r.runningKm, null);
  assert.equal(computeSafeDelta(1, 0).percentChange, null);
  assert.equal(parseStudyDurationInput("1.30")?.totalMinutes, 90);
  assert.equal(calculateSleepDuration("23:00", "07:00")?.hours, 8);
});
test("relationships and projections require usable observations", () => {
  assert.equal(correlation([[1, 2]]).r, null);
  assert.equal(correlation(Array(9).fill([1, 2])).r, null);
  assert.equal(
    correlation(Array.from({ length: 8 }, (_, i) => [i, 2 * i])).r,
    1,
  );
  const rows = Array.from({ length: 21 }, (_, i) => ({
    ...empty,
    date: shift(empty.date, i),
    studyHours: 1,
  }));
  assert.deepEqual(forecast(rows, rows[20].date), {
    weeks: 3,
    expected: 7,
    low: 7,
    high: 7,
  });
  assert.equal(forecast(rows.slice(1), rows[20].date), null);
});
test("text entry examples produce drafts with only specified activities", () => {
  const today = "2026-11-18";
  assert.deepEqual(
    localDraft("I studied DSA for 3 hours and ran 4 km today.", today).fields,
    { studyMinutes: 180, studySubject: "DSA", runDistanceKm: 4 },
  );
  assert.deepEqual(
    localDraft(
      "Yesterday I slept from 11 PM to 7 AM and worked out for 40 minutes.",
      today,
    ),
    {
      kind: "routine",
      date: "2026-11-17",
      fields: {
        bedtime: "23:00",
        wakeTime: "07:00",
        workoutDurationMinutes: 40,
      },
    },
  );
  assert.deepEqual(
    localDraft(
      "Plan 4 hours of study and 30 minutes of exercise for tomorrow.",
      today,
    ),
    {
      kind: "plan",
      date: "2026-11-19",
      fields: { studyMinutes: 240, workoutDurationMinutes: 30 },
    },
  );
});

test("calendar months compare like periods and text keeps minute notation", () => {
  assert.deepEqual(preceding({ start: "2026-03-01", end: "2026-03-31" }), {
    start: "2026-02-01",
    end: "2026-02-28",
  });
  assert.equal(
    localDraft("I studied for 1.30 hours today", "2026-11-18").fields
      .studyMinutes,
    90,
  );
});

test("local coach uses civil weeks, month boundaries and a follow-up range", () => {
  const today = "2026-03-09"; // Monday after US daylight saving begins
  const lastWeek = chooseLocalAnswer("How much did I study last week?", today);
  assert.deepEqual(lastWeek.period, { start: "2026-03-02", end: "2026-03-08" });
  assert.deepEqual(chooseLocalAnswer("And sleep?", today, lastWeek.period), {
    period: lastWeek.period,
    facts: ["sleep"],
  });
  assert.deepEqual(
    chooseLocalAnswer("Compare my study performance over three months", today)
      .period,
    { start: "2025-12-01", end: "2026-02-28" },
  );
  assert.ok(
    chooseLocalAnswer(
      "How does my current week compare with my average week?",
      today,
    ).facts.includes("averageWeek"),
  );
});

test("matched weekday baselines keep zeros and exclude incomplete weeks", () => {
  const rows = Array.from({ length: 22 }, (_, index) => ({
    ...empty,
    date: shift("2026-03-02", index),
    studyHours: index === 21 ? 0 : 2,
  }));
  assert.deepEqual(matchedWeekAverage(rows, "2026-03-23"), {
    current: 0,
    average: 2,
    weeks: 3,
    elapsedDays: 1,
    low: 2,
    high: 2,
  });
  assert.equal(matchedWeekAverage(rows.slice(-1), "2026-03-23").average, null);
});

test("local extraction handles mixed units, explicit futures, and uncertain text", () => {
  const today = "2026-11-27";
  assert.deepEqual(
    localDraft(
      "I studied calculus for one hour and 30 minutes and read for 20 minutes today",
      today,
    ).fields,
    {
      studyMinutes: 90,
      studySubject: "calculus",
      hobbyType: "Reading",
      hobbyDurationMinutes: 20,
    },
  );
  assert.equal(
    localDraft("Sleep from 11 PM to 7 AM on 2026-11-28", today).fields
      .nightSleepHours,
    8,
  );
  assert.equal(
    localDraft("Sleep for eight hours on 2026-11-28", today).kind,
    "plan",
  );
  assert.throws(
    () => localDraft("I studied for 1 to 2 hours today", today),
    /single confirmed/,
  );
  assert.throws(
    () =>
      localDraft("I studied for 2 hours yesterday and ran 2 km today", today),
    /one date/,
  );
  assert.throws(() => localDraft("I studied", today), /duration/);
});

test("keyless study paraphrases and related periods keep the right date context", () => {
  const today = "2026-11-27";
  const first = chooseLocalAnswer(
    "How many hours did I spend studying last week?",
    today,
  );
  assert.deepEqual(first, {
    period: { start: "2026-11-16", end: "2026-11-22" },
    facts: ["study"],
  });
  assert.deepEqual(
    chooseLocalAnswer("Compare it with the previous week.", today, first.period)
      .facts,
    ["compare"],
  );
  assert.deepEqual(
    chooseLocalAnswer(
      "How about sleep and habits in that same period?",
      today,
      first.period,
    ),
    { period: first.period, facts: ["habits", "sleep"] },
  );
  assert.deepEqual(
    chooseLocalAnswer("Study in the week before that?", today, first.period)
      .period,
    { start: "2026-11-09", end: "2026-11-15" },
  );
  assert.ok(
    chooseLocalAnswer("How productive was I this week?", today).facts.includes(
      "coverage",
    ),
  );
  assert.deepEqual(
    chooseLocalAnswer("What is the weather forecast?", today).facts,
    ["unavailable"],
  );
});
