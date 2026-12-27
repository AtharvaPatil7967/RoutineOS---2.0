import db from "../db";
import { getCurrentUser } from "../auth";
import {
  summarize,
  forecast,
  periodSchema,
  matchedWeekAverage,
  preceding,
  round,
  study,
} from "../behavior";
import { computeSafeDelta } from "../analytics";
import { goalTargetsAt, goalsWithProgress } from "../goalHistory";
import { calculateStreaks } from "../streaks";
const select = {
  date: true,
  studyHours: true,
  studyMinutes: true,
  totalSleepHours: true,
  runDistanceKm: true,
  workoutDurationMinutes: true,
  hobbyCompleted: true,
  dailyScore: true,
  status: true,
};
export async function getEvidence(input: unknown) {
  const user = await getCurrentUser();
  if (!user) throw new Error("Unauthorized");
  const period = periodSchema.parse(input),
    previousPeriod = preceding(period);
  const where = {
    userId: user.id,
    date: { gte: previousPeriod.start, lte: period.end },
  };
  const [rows, plans, goals, habits] = await Promise.all([
    db.dailyRoutine.findMany({
      where,
      select,
      orderBy: { date: "asc" },
      take: 732,
    }),
    db.dailyPlan.findMany({
      where,
      select: {
        date: true,
        plannedStudyHours: true,
        plannedWorkoutMinutes: true,
        plannedRunKm: true,
      },
      take: 732,
    }),
    goalTargetsAt(user.id, period.end),
    db.habit.findMany({
      where: {
        userId: user.id,
        checks: { some: { date: { gte: period.start, lte: period.end } } },
      },
      select: {
        name: true,
        checks: {
          where: { date: { gte: period.start, lte: period.end } },
          select: { state: true },
        },
      },
      orderBy: { id: "asc" },
      take: 61,
    }),
  ]);
  const habitRanking = habits
    .slice(0, 60)
    .map(({ name, checks }) => {
      const done = checks.filter((check) => check.state === "done").length;
      const recorded =
        done + checks.filter((check) => check.state === "missed").length;
      return { name, done, recorded };
    })
    .filter((habit) => habit.recorded >= 2)
    .sort(
      (a, b) =>
        b.done / b.recorded - a.done / a.recorded ||
        b.recorded - a.recorded ||
        a.name.localeCompare(b.name),
    );
  const current = rows.filter((r) => r.date >= period.start),
    prior = rows.filter((r) => r.date < period.start);
  const summary = summarize(current, plans),
    previous = summarize(prior, plans);
  const months = Array.from(
    new Set(current.map((r) => r.date.slice(0, 7))),
  ).map((month) => ({
    month,
    ...(() => {
      const s = summarize(
        current.filter((r) => r.date.startsWith(month)),
        [],
      );
      return {
        studyHours: s.studyHours,
        loggedDays: s.loggedDays,
        studyDays: s.studyDays,
        meanScore: s.meanScore,
      };
    })(),
  }));
  const goal = goals.find(
    (g) => g.type === "STUDY_HOURS" && g.period === "DAILY",
  );
  const observed =
    summary.matchedPlans >= 3 ? summary.meanCompleted : summary.meanStudy;
  const suggested =
    observed === null
      ? (goal?.targetValue ?? null)
      : Math.min(observed, goal?.targetValue ?? observed);
  return {
    period,
    previousPeriod,
    summary,
    previous,
    studyChange: computeSafeDelta(
      summary.studyHours,
      previous.studyHours,
      true,
    ),
    forecast: forecast(current, period.end),
    averageWeek: matchedWeekAverage(current, period.end),
    streaks: calculateStreaks(current, period.end),
    goals: goalsWithProgress(goals, summary),
    habitConsistency: {
      ranked: habitRanking.slice(0, 3),
      missed: habitRanking
        .filter((habit) => habit.done < habit.recorded)
        .sort(
          (a, b) =>
            (b.recorded - b.done) / b.recorded -
            (a.recorded - a.done) / a.recorded,
        )
        .slice(0, 3),
      limited: habits.length > 60,
    },
    months,
    plans: plans.filter((p) => p.date >= period.start).slice(0, 14),
    suggestedStudyHours: suggested === null ? null : round(suggested),
    days: current.map((r) => ({ date: r.date, hours: study(r) })),
  };
}
export type Evidence = Awaited<ReturnType<typeof getEvidence>>;
