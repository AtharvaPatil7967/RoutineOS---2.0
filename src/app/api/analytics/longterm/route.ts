import {
  dateKey,
  summarize,
  forecast,
  periodSchema,
  shift,
  study,
} from "@/lib/behavior";
import { getActualStudyHours } from "@/lib/durationUtils";
import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { computeSafeDelta } from "@/lib/analytics";
import { getLocalDateString } from "@/lib/dateUtils";

export async function GET(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user)
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { searchParams } = new URL(req.url);
    const range = searchParams.get("range") || "30d";
    const startDateParam = searchParams.get("startDate");
    const endDateParam = searchParams.get("endDate");

    const requested = dateKey.safeParse(searchParams.get("today"));
    const today = requested.success ? requested.data : getLocalDateString();
    const endDate = endDateParam || today;
    if (!dateKey.safeParse(endDate).success) {
      return NextResponse.json(
        { error: "Choose a valid end date." },
        { status: 400 },
      );
    }
    const monthsBack = range === "3m" ? 3 : range === "6m" ? 6 : 0;
    let startDate =
      range === "custom"
        ? (startDateParam ?? "")
        : shift(endDate, range === "7d" ? -6 : range === "1y" ? -364 : -29);
    if (monthsBack) {
      const first = new Date(endDate.slice(0, 7) + "-01T12:00Z");
      first.setUTCMonth(first.getUTCMonth() - monthsBack);
      const last = new Date(first);
      last.setUTCMonth(last.getUTCMonth() + 1, 0);
      first.setUTCDate(Math.min(Number(endDate.slice(-2)), last.getUTCDate()));
      startDate = first.toISOString().slice(0, 10);
    }
    if (!periodSchema.safeParse({ start: startDate, end: endDate }).success)
      return NextResponse.json(
        { error: "Select a range of up to 366 days." },
        { status: 400 },
      );
    const where = { userId: user.id, date: { gte: startDate, lte: endDate } };
    const [routines, plans] = await Promise.all([
      prisma.dailyRoutine.findMany({
        where,
        orderBy: { date: "asc" },
        select: {
          date: true,
          studyHours: true,
          studyMinutes: true,
          totalSleepHours: true,
          runDistanceKm: true,
          workoutDurationMinutes: true,
          dailyScore: true,
          hobbyCompleted: true,
          status: true,
        },
      }),
      prisma.dailyPlan.findMany({
        where,
        select: { date: true, plannedStudyHours: true },
      }),
    ]);
    // Time-series points for Recharts
    const chartData = routines.map((r) => ({
      date: r.date,
      studyHours:
        r.studyHours !== null || r.studyMinutes !== null
          ? getActualStudyHours(r)
          : null,
      sleepHours:
        r.totalSleepHours !== null
          ? Math.round(Number(r.totalSleepHours) * 10) / 10
          : null,
      runDistanceKm:
        r.runDistanceKm !== null
          ? Math.round(Number(r.runDistanceKm) * 10) / 10
          : null,
      workoutMinutes: r.workoutDurationMinutes,
      dailyScore: r.dailyScore,
      status: r.status,
    }));

    const summary = summarize(routines, plans);
    const monthGroups = new Map<string, typeof routines>();
    for (const row of routines) {
      const month = row.date.slice(0, 7);
      const group = monthGroups.get(month);
      if (group) group.push(row);
      else monthGroups.set(month, [row]);
    }
    const monthlyTrends = [...monthGroups].map(([monthKey, rows]) => {
      const monthName = new Date(monthKey + "-01T12:00Z").toLocaleString(
        "en-US",
        {
          timeZone: "UTC",
          month: "short",
          year: "numeric",
        },
      );
      const stats = summarize(rows, []);
      return {
        monthKey,
        monthName,
        studyHours: stats.studyHours,
        runDistanceKm: stats.runningKm,
        workoutMinutes: stats.workoutMinutes,
        avgSleep: stats.meanSleep,
        avgScore: stats.meanScore,
        loggedDays: stats.loggedDays,
        studyDays: stats.studyDays,
      };
    });

    // Compare observed daily averages so partial months are not compared as full totals.
    let growthRate: number | null = null;
    if (monthlyTrends.length >= 2) {
      const latest = monthlyTrends[monthlyTrends.length - 1];
      const prior = monthlyTrends[monthlyTrends.length - 2];
      if (
        latest.studyDays >= 3 &&
        prior.studyDays >= 3 &&
        latest.studyHours !== null &&
        prior.studyHours !== null
      ) {
        growthRate = computeSafeDelta(
          latest.studyHours / latest.studyDays,
          prior.studyHours / prior.studyDays,
          true,
        ).percentChange;
      }
    }

    return NextResponse.json({
      range,
      startDate,
      endDate,
      patterns: {
        period: { start: startDate, end: endDate },
        summary,
        forecast: forecast(routines, endDate),
        days: routines.map((r) => ({ date: r.date, hours: study(r) })),
      },
      totalLoggedDays: routines.length,
      totals: {
        studyHours: summary.studyHours,
        avgStudyHours: summary.meanStudy,
        runDistanceKm: summary.runningKm,
        runDays: routines.filter((row) => (row.runDistanceKm ?? 0) > 0).length,
        workoutMinutes: summary.workoutMinutes,
        workoutDays: routines.filter(
          (row) => (row.workoutDurationMinutes ?? 0) > 0,
        ).length,
        avgSleep: summary.meanSleep,
        hobbyDays: summary.hobbyDays,
        avgScore: summary.meanScore,
        studyGrowthRate: growthRate,
      },
      chartData,
      monthlyTrends,
    });
  } catch {
    console.error("GET /api/analytics/longterm error:");
    return NextResponse.json(
      { error: "Failed to generate long-term analytics" },
      { status: 500 },
    );
  }
}
