import { readWeights } from "@/lib/scoring";
import { goalTargetsAt, goalsWithProgress } from "@/lib/goalHistory";
import { dateKey, summarize } from "@/lib/behavior";
import { parseLocalDate } from "@/lib/dateUtils";
import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { buildWeeklyReport } from "@/lib/analytics";
import { generateDeterministicInsights } from "@/lib/insights";
import { DEFAULT_TARGETS } from "@/lib/scoring";
import { getLocalDateString } from "@/lib/dateUtils";

export async function GET(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user)
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { searchParams } = new URL(req.url);
    const offsetWeeks = Number(searchParams.get("offsetWeeks") ?? "0");

    // Compute start (Monday) and end (Sunday) for target week
    if (!Number.isInteger(offsetWeeks) || Math.abs(offsetWeeks) > 520)
      return NextResponse.json({ error: "Invalid week." }, { status: 400 });
    const requested = dateKey.safeParse(searchParams.get("today"));
    const now = requested.success ? parseLocalDate(requested.data) : new Date();
    // Shift by offsetWeeks
    now.setDate(now.getDate() + offsetWeeks * 7);

    // Current day of week (0=Sun, 1=Mon, ..., 6=Sat)
    const dayOfWeek = now.getDay();
    const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;

    const monday = new Date(now);
    monday.setDate(now.getDate() + diffToMonday);

    const sunday = new Date(monday);
    sunday.setDate(monday.getDate() + 6);

    const currentWeekStart = getLocalDateString(monday);
    const currentWeekEnd = getLocalDateString(sunday);

    // Previous week Monday to Sunday
    const prevMonday = new Date(monday);
    prevMonday.setDate(monday.getDate() - 7);
    const prevSunday = new Date(prevMonday);
    prevSunday.setDate(prevMonday.getDate() + 6);

    const prevWeekStart = getLocalDateString(prevMonday);
    const prevWeekEnd = getLocalDateString(prevSunday);

    // Fetch routines and plans for both weeks
    const [currentRoutines, currentPlans, prevRoutines, prevPlans, targets] =
      await Promise.all([
        prisma.dailyRoutine.findMany({
          where: {
            userId: user.id,
            date: { gte: currentWeekStart, lte: currentWeekEnd },
          },
        }),
        prisma.dailyPlan.findMany({
          where: {
            userId: user.id,
            date: { gte: currentWeekStart, lte: currentWeekEnd },
          },
        }),
        prisma.dailyRoutine.findMany({
          where: {
            userId: user.id,
            date: { gte: prevWeekStart, lte: prevWeekEnd },
          },
        }),
        prisma.dailyPlan.findMany({
          where: {
            userId: user.id,
            date: { gte: prevWeekStart, lte: prevWeekEnd },
          },
        }),
        goalTargetsAt(user.id, currentWeekEnd, "WEEKLY"),
      ]);

    const weights = readWeights(user.settings?.scoringWeights);

    const report = buildWeeklyReport(
      currentWeekStart,
      currentWeekEnd,
      currentRoutines,
      currentPlans,
      prevWeekStart,
      prevWeekEnd,
      prevRoutines,
      prevPlans,
      weights,
      DEFAULT_TARGETS,
    );

    const insights = generateDeterministicInsights(report);

    return NextResponse.json({
      report,
      goals: goalsWithProgress(
        targets,
        summarize(currentRoutines, currentPlans),
      ),
      insights,
      weekRange: {
        start: currentWeekStart,
        end: currentWeekEnd,
        offsetWeeks,
      },
    });
  } catch {
    console.error("GET /api/analytics/weekly error:");
    return NextResponse.json(
      { error: "Failed to generate weekly analysis" },
      { status: 500 },
    );
  }
}
