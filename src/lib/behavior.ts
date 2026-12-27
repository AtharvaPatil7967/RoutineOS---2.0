import { z } from "zod";
import { getActualStudyHours } from "./durationUtils";
export const dateKey = z.iso.date();
export const periodSchema = z
  .object({ start: dateKey, end: dateKey })
  .strict()
  .refine(
    (p) => p.start <= p.end && dayNumber(p.end) - dayNumber(p.start) < 366,
    "Choose up to 366 calendar days.",
  );
export type Period = z.infer<typeof periodSchema>;
export const dayNumber = (s: string) => Date.parse(s + "T00:00:00Z") / 86400000;
export const shift = (s: string, n: number) =>
  new Date((dayNumber(s) + n) * 86400000).toISOString().slice(0, 10);
export function preceding(p: Period) {
  if (
    p.start.endsWith("-01") &&
    p.start.slice(0, 7) === p.end.slice(0, 7) &&
    shift(p.end, 1).endsWith("-01")
  ) {
    const end = shift(p.start, -1);
    return { start: end.slice(0, 7) + "-01", end };
  }
  return {
    start: shift(p.start, -(dayNumber(p.end) - dayNumber(p.start) + 1)),
    end: shift(p.start, -1),
  };
}
export const round = (n: number) => Math.round(n * 100) / 100;
export function goalProjection(
  total: number,
  observations: number,
  start: string,
  today: string,
  end: string,
) {
  const elapsed = dayNumber(today) - dayNumber(start) + 1;
  const remaining = dayNumber(end) - dayNumber(today);
  if (remaining <= 0 || observations < 3 || observations !== elapsed)
    return null;
  return {
    amount: round(total + (total / observations) * remaining),
    observations,
    end,
  };
}
export const mean = (values: number[]) =>
  values.length
    ? round(values.reduce((a, b) => a + b, 0) / values.length)
    : null;
const sum = (values: number[]) =>
  values.length ? round(values.reduce((a, b) => a + b, 0)) : null;
const known = (v: number | null): v is number => v !== null;
export type Observation = {
  date: string;
  studyHours: number | null;
  studyMinutes: number | null;
  totalSleepHours: number | null;
  runDistanceKm: number | null;
  workoutDurationMinutes: number | null;
  dailyScore: number | null;
  hobbyCompleted: boolean;
};
export function study(r: Pick<Observation, "studyHours" | "studyMinutes">) {
  return r.studyHours === null && r.studyMinutes === null
    ? null
    : getActualStudyHours(r);
}
export function correlation(pairs: number[][]) {
  const n = pairs.length;
  if (n < 7) return { n, r: null };
  const x = pairs.reduce((s, p) => s + p[0], 0) / n,
    y = pairs.reduce((s, p) => s + p[1], 0) / n;
  const cov = pairs.reduce((s, p) => s + (p[0] - x) * (p[1] - y), 0);
  const den = Math.sqrt(
    pairs.reduce((s, p) => s + (p[0] - x) ** 2, 0) *
      pairs.reduce((s, p) => s + (p[1] - y) ** 2, 0),
  );
  return { n, r: den ? round(cov / den) : null };
}
export function matchedWeekAverage(rows: Observation[], end: string) {
  const weekday = (new Date(end + "T12:00Z").getUTCDay() + 6) % 7;
  const start = shift(end, -weekday);
  const daily = new Map(rows.map((row) => [row.date, study(row)]));
  const totals = Array.from({ length: 5 }, (_, week) => {
    const values = Array.from(
      { length: weekday + 1 },
      (_, day) => daily.get(shift(start, day - week * 7)) ?? null,
    );
    return values.every(known) ? sum(values) : null;
  });
  const historic = totals.slice(1).filter(known);
  return {
    current: totals[0],
    average: historic.length >= 2 ? mean(historic) : null,
    weeks: historic.length,
    elapsedDays: weekday + 1,
    low: historic.length >= 2 ? Math.min(...historic) : null,
    high: historic.length >= 2 ? Math.max(...historic) : null,
  };
}

export function summarize(
  rows: Observation[],
  plans: { date: string; plannedStudyHours: number | null }[],
) {
  const studies = rows.map(study).filter(known),
    sleeps = rows.map((r) => r.totalSleepHours).filter(known);
  const planMap = new Map(plans.map((p) => [p.date, p.plannedStudyHours]));
  const pairs = rows.flatMap((r) => {
    const a = study(r),
      p = planMap.get(r.date);
    return a !== null && p != null ? [[p, a]] : [];
  });
  const sleepPairs = rows.flatMap((r) => {
    const a = study(r);
    return a !== null && r.totalSleepHours !== null
      ? [[r.totalSleepHours, a]]
      : [];
  });
  const byWeekday: number[][] = Array.from({ length: 7 }, () => []);
  for (const row of rows) {
    const hours = study(row);
    if (hours !== null)
      byWeekday[new Date(row.date + "T12:00Z").getUTCDay()].push(hours);
  }
  const weekdays = byWeekday.map((values, weekday) => ({
    weekday,
    n: values.length,
    meanStudy: mean(values),
    positive: values.filter((hours) => hours > 0).length,
  }));
  const ordered = rows
    .filter((r) => study(r) !== null)
    .sort((a, b) => study(b)! - study(a)!);
  const exercise = rows.filter(
    (r) =>
      r.dailyScore !== null &&
      (r.runDistanceKm !== null || r.workoutDurationMinutes !== null),
  );
  const active = exercise.filter(
    (r) => (r.runDistanceKm ?? 0) > 0 || (r.workoutDurationMinutes ?? 0) > 0,
  );
  const rest = exercise.filter(
    (r) => r.runDistanceKm === 0 && r.workoutDurationMinutes === 0,
  );
  const workoutValues = rows.map((r) => r.workoutDurationMinutes).filter(known);
  let longestStudy = 0,
    streak = 0,
    last = "";
  for (const r of [...rows].sort((a, b) => a.date.localeCompare(b.date))) {
    if ((study(r) ?? 0) > 0) {
      streak = last && shift(last, 1) === r.date ? streak + 1 : 1;
      longestStudy = Math.max(longestStudy, streak);
      last = r.date;
    }
  }
  return {
    longestStudy,
    totalSleep: sum(sleeps),
    meanWorkout: mean(workoutValues),
    workoutDays: workoutValues.length,
    exerciseScore: {
      activeDays: active.length,
      restDays: rest.length,
      activeMean: mean(active.map((r) => r.dailyScore!)),
      restMean: mean(rest.map((r) => r.dailyScore!)),
    },
    loggedDays: rows.length,
    studyDays: studies.length,
    studyHours: sum(studies),
    meanStudy: mean(studies),
    sleepDays: sleeps.length,
    meanSleep: mean(sleeps),
    runningKm: sum(rows.map((r) => r.runDistanceKm).filter(known)),
    workoutMinutes: sum(
      rows.map((r) => r.workoutDurationMinutes).filter(known),
    ),
    hobbyDays: rows.filter((r) => r.hobbyCompleted).length,
    scoreDays: rows.filter((r) => r.dailyScore !== null).length,
    meanScore: mean(rows.map((r) => r.dailyScore).filter(known)),
    planMeanAbsoluteError: mean(
      pairs.map(([planned, actual]) => Math.abs(planned - actual)),
    ),
    bestStudy: ordered[0]
      ? { date: ordered[0].date, hours: study(ordered[0]) }
      : null,
    matchedPlans: pairs.length,
    meanPlanned: mean(pairs.map((p) => p[0])),
    meanCompleted: mean(pairs.map((p) => p[1])),
    sleepStudy: correlation(sleepPairs),
    weekdays,
  };
}
export function forecast(rows: Observation[], end: string) {
  const weeks: number[] = [];
  for (let i = 0; i < 4; i++) {
    const last = shift(end, -7 * i),
      first = shift(last, -6),
      values = rows
        .filter((r) => r.date >= first && r.date <= last)
        .map(study)
        .filter(known);
    if (values.length === 7) weeks.push(sum(values)!);
  }
  return weeks.length >= 3
    ? {
        weeks: weeks.length,
        expected: mean(weeks),
        low: Math.min(...weeks),
        high: Math.max(...weeks),
      }
    : null;
}
