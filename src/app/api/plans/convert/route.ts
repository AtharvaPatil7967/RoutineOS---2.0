import { readWeights } from "@/lib/scoring";
import { Prisma } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { calculateDailyScore, DEFAULT_TARGETS } from "@/lib/scoring";
import { getLocalDayOfWeek } from "@/lib/dateUtils";

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { date, actuals } = await req.json();
    if (!date) return NextResponse.json({ error: "Date is required." }, { status: 400 });

    const plan = await prisma.dailyPlan.findUnique({
      where: { userId_date: { userId: user.id, date } },
    });

    if (!plan) return NextResponse.json({ error: "Plan unavailable." }, { status: 404 });
    const dayOfWeek = getLocalDayOfWeek(date);

    // Use passed actuals or fallback to plan's values
    const studyHours = actuals?.studyHours ?? plan?.plannedStudyHours ?? null;
    const runDistanceKm = actuals?.runDistanceKm ?? plan?.plannedRunKm ?? null;
    const workoutDurationMinutes = actuals?.workoutDurationMinutes ?? plan?.plannedWorkoutMinutes ?? null;
    const totalSleepHours = actuals?.totalSleepHours ?? plan?.plannedSleepHours ?? null;
    const hobbyCompleted = actuals?.hobbyCompleted ?? plan?.plannedHobby ?? false;

    const scoreResult = calculateDailyScore({
      studyHours,
      totalSleepHours,
      runDistanceKm,
      workoutDurationMinutes,
      hobbyCompleted,
      status: "COMPLETED",
    }, readWeights(user.settings?.scoringWeights), DEFAULT_TARGETS);

    const routine = await prisma.dailyRoutine.create({
      data: {
        userId: user.id,
        date,
        dayOfWeek,
        status: "COMPLETED",
        studyHours,
        runDistanceKm,
        workoutDurationMinutes,
        totalSleepHours,
        nightSleepHours: totalSleepHours,
        hobbyCompleted,
        notes: actuals?.notes || plan?.notes || null,
        dailyScore: scoreResult.totalScore,
      },
    });

    return NextResponse.json({ message: "Converted plan into completed routine.", routine });
  } catch (error: unknown) {
    return NextResponse.json({ error: (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") ? "A routine already exists for this day." : "Conversion failed" }, { status: (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") ? 409 : 500 });
  }
}
