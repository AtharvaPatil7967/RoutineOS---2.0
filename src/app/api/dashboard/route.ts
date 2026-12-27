import { readWeights } from "@/lib/scoring";
import { dateKey, shift, study, round, goalProjection } from "@/lib/behavior";
import { parseLocalDate } from "@/lib/dateUtils";
import { NextResponse } from "next/server";
import prisma from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { calculateStreaks } from "@/lib/streaks";
import { calculateDailyScore, DEFAULT_TARGETS } from "@/lib/scoring";
import { getLocalDateString } from "@/lib/dateUtils";
import { getActualStudyHours } from "@/lib/durationUtils";

export async function GET(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user)
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const requested = dateKey.safeParse(
      new URL(req.url).searchParams.get("today"),
    );
    const today = requested.success
      ? parseLocalDate(requested.data)
      : new Date();
    const todayStr = getLocalDateString(today);

    // Current week Monday to Sunday
    const dayOfWeek = today.getDay();
    const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
    const monday = new Date(today);
    monday.setDate(today.getDate() + diffToMonday);
    const sunday = new Date(monday);
    sunday.setDate(monday.getDate() + 6);
    const weekStartStr = getLocalDateString(monday);
    const weekEndStr = getLocalDateString(sunday);

    // Fetch in parallel
    const [
      allRoutines,
      todayRoutine,
      todayPlan,
      weekRoutines,
      goals,
      recentRoutines,
      habits,
    ] = await Promise.all([
      prisma.dailyRoutine.findMany({
        where: { userId: user.id },
        select: {
          date: true,
          studyHours: true,
          studyMinutes: true,
          runDistanceKm: true,
          workoutDurationMinutes: true,
          hobbyCompleted: true,
          status: true,
          totalSleepHours: true,
        },
        orderBy: { date: "desc" },
      }),
      prisma.dailyRoutine.findUnique({
        where: { userId_date: { userId: user.id, date: todayStr } },
      }),
      prisma.dailyPlan.findUnique({
        where: { userId_date: { userId: user.id, date: todayStr } },
      }),
      prisma.dailyRoutine.findMany({
        where: {
          userId: user.id,
          date: { gte: weekStartStr, lte: weekEndStr },
        },
      }),
      prisma.goal.findMany({
        where: { userId: user.id },
      }),
      prisma.dailyRoutine.findMany({
        where: { userId: user.id },
        orderBy: { date: "desc" },
        take: 5,
      }),
      prisma.habit.findMany({
        where: {
          userId: user.id,
          paused: false,
          startDate: { lte: todayStr },
          weekdays: { has: dayOfWeek },
        },
        select: {
          name: true,
          checks: { where: { date: todayStr }, select: { state: true } },
        },
        orderBy: { name: "asc" },
      }),
    ]);

    // Streaks
    const streaks = calculateStreaks(allRoutines, todayStr);

    // Today's Score & Plan vs Actual
    const weights = readWeights(user.settings?.scoringWeights);
    const todayScore = todayRoutine
      ? calculateDailyScore(todayRoutine, weights, DEFAULT_TARGETS)
      : null;

    const compare = (planned: number | null, actual: number | null) => ({
      planned,
      actual,
      ratio:
        actual !== null && planned !== null && planned > 0
          ? Math.round((actual / planned) * 100)
          : null,
    });
    const planVsActual = todayPlan
      ? {
          study: compare(
            todayPlan.plannedStudyHours,
            todayRoutine ? study(todayRoutine) : null,
          ),
          running: compare(
            todayPlan.plannedRunKm,
            todayRoutine?.runDistanceKm ?? null,
          ),
          workout: compare(
            todayPlan.plannedWorkoutMinutes,
            todayRoutine?.workoutDurationMinutes ?? null,
          ),
          sleep: compare(
            todayPlan.plannedSleepHours,
            todayRoutine?.totalSleepHours ?? null,
          ),
        }
      : null;
    // Week Totals
    let weekStudy = 0;
    let weekRun = 0;
    let weekWorkout = 0;
    let weekHobbyDays = 0;
    let weekSleepSum = 0;
    let weekSleepDays = 0;
    let weekScoreSum = 0;
    let weekScoreDays = 0;

    for (const r of weekRoutines) {
      weekStudy += getActualStudyHours(r);
      if (r.runDistanceKm) weekRun += Number(r.runDistanceKm);
      if (r.workoutDurationMinutes)
        weekWorkout += Number(r.workoutDurationMinutes);
      if (r.hobbyCompleted) weekHobbyDays++;
      if (r.totalSleepHours !== null) {
        weekSleepSum += Number(r.totalSleepHours);
        weekSleepDays++;
      }
      if (r.dailyScore !== null) {
        weekScoreSum += Number(r.dailyScore);
        weekScoreDays++;
      }
    }

    // Goals Progress calculation
    const goalsProgress = goals.map((g) => {
      const start =
        g.period === "DAILY"
          ? todayStr
          : g.period === "WEEKLY"
            ? weekStartStr
            : todayStr.slice(0, 7) + "-01";
      const rows = allRoutines.filter(
        (r) => r.date >= start && r.date <= todayStr,
      );
      const values = rows
        .map((r) =>
          g.type === "STUDY_HOURS"
            ? study(r)
            : g.type === "RUN_KM"
              ? r.runDistanceKm
              : g.type === "WORKOUT_MINUTES"
                ? r.workoutDurationMinutes
                : g.type === "SLEEP_HOURS"
                  ? r.totalSleepHours
                  : Number(r.hobbyCompleted),
        )
        .filter((v): v is number => v !== null);
      const currentVal = round(values.reduce((a, b) => a + b, 0));
      const end =
        g.period === "MONTHLY"
          ? getLocalDateString(
              new Date(today.getFullYear(), today.getMonth() + 1, 0),
            )
          : g.period === "WEEKLY"
            ? weekEndStr
            : todayStr;
      const unit =
        {
          STUDY_HOURS: "hrs",
          RUN_KM: "km",
          WORKOUT_MINUTES: "min",
          SLEEP_HOURS: "hrs",
          HOBBY_DAYS: "days",
        }[g.type] ?? "";
      const percent =
        g.targetValue > 0 ? Math.round((currentVal / g.targetValue) * 100) : 0;
      return {
        id: g.id,
        type: g.type,
        period: g.period,
        targetValue: g.targetValue,
        currentValue: currentVal,
        percentage: percent,
        isAchieved: g.targetValue > 0 && currentVal >= g.targetValue,
        projection: goalProjection(
          currentVal,
          values.length,
          start,
          todayStr,
          end,
        ),
        unit,
      };
    });

    return NextResponse.json({
      todayDate: todayStr,
      todayHabits: {
        scheduled: habits.length,
        done: habits.filter((habit) => habit.checks[0]?.state === "done")
          .length,
        next: habits.find((habit) => !habit.checks.length)?.name ?? null,
      },
      todayRoutine,
      todayPlan,
      todayScore,
      planVsActual,
      streaks,
      weekSummary: {
        weekStart: weekStartStr,
        weekEnd: weekEndStr,
        loggedDays: weekRoutines.length,
        totalStudyHours: Math.round(weekStudy * 10) / 10,
        totalRunKm: Math.round(weekRun * 10) / 10,
        totalWorkoutMinutes: weekWorkout,
        hobbyDays: weekHobbyDays,
        avgSleep:
          weekSleepDays > 0
            ? Math.round((weekSleepSum / weekSleepDays) * 10) / 10
            : null,
        avgScore:
          weekScoreDays > 0 ? Math.round(weekScoreSum / weekScoreDays) : 0,
      },
      goalsProgress,
      weekDays: Array.from({ length: 7 }, (_, i) => {
        const date = shift(weekStartStr, i),
          row = weekRoutines.find((r) => r.date === date);
        return {
          label: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"][i],
          hours: row ? study(row) : null,
        };
      }),
      recentRoutines,
    });
  } catch {
    console.error("GET /api/dashboard error:");
    return NextResponse.json(
      { error: "Failed to fetch dashboard data" },
      { status: 500 },
    );
  }
}
