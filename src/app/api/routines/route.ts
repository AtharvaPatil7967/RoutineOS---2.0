import { readWeights } from "@/lib/scoring";
import { routineInput } from "@/lib/input";
import { Prisma } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { calculateDailyScore, DEFAULT_TARGETS } from "@/lib/scoring";
import { getLocalDayOfWeek } from "@/lib/dateUtils";
import { calculateSleepDuration, calculateStudyDuration, parseStudyDurationInput, getActualStudyHours } from "@/lib/durationUtils";

export async function GET(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const startDate = searchParams.get("startDate");
    const endDate = searchParams.get("endDate");
    const status = searchParams.get("status");
    const limit = Number(searchParams.get("limit") ?? (startDate || endDate ? 366 : 100));
    const offset = Number(searchParams.get("offset") ?? 0);
    if (!Number.isInteger(limit) || limit < 1 || limit > 1000 || !Number.isInteger(offset) || offset<0) {
      return NextResponse.json({error:"Invalid page size or offset."},{status:400});
    }
    const where: Prisma.DailyRoutineWhereInput = { userId: user.id };
    const query=searchParams.get("q")?.trim().slice(0,180);
    if(query)where.OR=["date","studySubject","notes","hobbyType","workoutType"].map(key=>({[key]:{contains:query,mode:"insensitive"}}));
    if (startDate && endDate) {
      where.date = { gte: startDate, lte: endDate };
    } else if (startDate) {
      where.date = { gte: startDate };
    } else if (endDate) {
      where.date = { lte: endDate };
    }

    if (status && status !== "ALL") {
      where.status = status;
    }

    const routines = await prisma.dailyRoutine.findMany({
      where,
      orderBy: { date: "desc" },
      take: limit+1,skip:offset,
    });

    return NextResponse.json({ routines:routines.slice(0,limit),hasMore:routines.length>limit });
  } catch {
    console.error("GET /api/routines error:");
    return NextResponse.json({ error: "Failed to fetch routines" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json().catch(()=>null);
    if (!routineInput.safeParse(body).success) return NextResponse.json({error:"Check the date, activity values, and durations."},{status:400});
    const {
      date,
      status = "COMPLETED",
      studyDuration,
      studyHours,
      studyMinutes,
      studySubject,
      studyNotes,
      bedtime,
      wakeTime,
      nightSleepHours,
      afternoonSleepHours,
      totalSleepHours,
      runDistanceKm,
      runDurationMinutes,
      workoutDurationMinutes,
      workoutType,
      steps,
      hobbyCompleted,
      hobbyType,
      hobbyDurationMinutes,
      hobbyNotes,
      customFields,
      notes,
    } = body;

    if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return NextResponse.json({ error: "Valid date in YYYY-MM-DD format is required." }, { status: 400 });
    }

    // Sleep Duration Calculation
    let parsedNightSleep = nightSleepHours !== undefined && nightSleepHours !== null && nightSleepHours !== "" ? Number(nightSleepHours) : null;
    if (bedtime && wakeTime) {
      const sleepCalc = calculateSleepDuration(bedtime, wakeTime);
      if (sleepCalc) {
        if (!sleepCalc.isValid) {
          return NextResponse.json({ error: sleepCalc.error || "Calculated sleep duration must be between 0 and 24 hours." }, { status: 400 });
        }
        parsedNightSleep = sleepCalc.hours;
      }
    } else if (parsedNightSleep !== null && (parsedNightSleep < 0 || parsedNightSleep > 24)) {
      return NextResponse.json({ error: "Night sleep hours must be between 0 and 24." }, { status: 400 });
    }

    const parsedAfternoonSleep = afternoonSleepHours !== undefined && afternoonSleepHours !== null && afternoonSleepHours !== "" ? Number(afternoonSleepHours) : null;
    if (parsedAfternoonSleep !== null && (parsedAfternoonSleep < 0 || parsedAfternoonSleep > 12)) {
      return NextResponse.json({ error: "Afternoon sleep hours must be between 0 and 12." }, { status: 400 });
    }

    let parsedTotalSleep = totalSleepHours !== undefined && totalSleepHours !== null && totalSleepHours !== "" ? Number(totalSleepHours) : null;
    if (parsedTotalSleep === null && (parsedNightSleep !== null || parsedAfternoonSleep !== null)) {
      parsedTotalSleep = Math.round(((parsedNightSleep || 0) + (parsedAfternoonSleep || 0)) * 100) / 100;
    }
    if (parsedTotalSleep !== null && (parsedTotalSleep < 0 || parsedTotalSleep > 24)) {
      return NextResponse.json({ error: "Total sleep hours must be between 0 and 24." }, { status: 400 });
    }

    // Study Duration Calculation & Synchronization
    let parsedStudyHours: number | null = null;
    let parsedStudyMinutes: number | null = null;

    if (studyDuration !== undefined && studyDuration !== null && String(studyDuration).trim() !== "") {
      const studyCalc = parseStudyDurationInput(studyDuration);
      if (studyCalc) {
        if (!studyCalc.isValid) {
          return NextResponse.json({ error: studyCalc.error || "Invalid study duration." }, { status: 400 });
        }
        parsedStudyHours = studyCalc.totalHours;
        parsedStudyMinutes = studyCalc.totalMinutes;
      }
    } else {
      const rawStudyHours = studyHours !== undefined && studyHours !== null && studyHours !== "" ? Number(studyHours) : null;
      const rawStudyMinutes = studyMinutes !== undefined && studyMinutes !== null && studyMinutes !== "" ? Number(studyMinutes) : null;

      if (rawStudyHours !== null || rawStudyMinutes !== null) {
        const synchronized = rawStudyMinutes !== null && (rawStudyHours === null || Math.abs(rawStudyHours - rawStudyMinutes/60)<0.01);
        const studyCalc = synchronized ? parseStudyDurationInput(String(rawStudyMinutes)+" min") : calculateStudyDuration(rawStudyHours, rawStudyMinutes);
        if (studyCalc) {
          if (!studyCalc.isValid) {
            return NextResponse.json({ error: studyCalc.error || "Invalid study duration." }, { status: 400 });
          }
          parsedStudyHours = studyCalc.totalHours;
          parsedStudyMinutes = studyCalc.totalMinutes;
        }
      }
    }

    const parsedRunKm = runDistanceKm !== undefined && runDistanceKm !== null && runDistanceKm !== "" ? Number(runDistanceKm) : null;
    if (parsedRunKm !== null && parsedRunKm < 0) {
      return NextResponse.json({ error: "Running distance cannot be negative." }, { status: 400 });
    }

    const parsedWorkoutMins = workoutDurationMinutes !== undefined && workoutDurationMinutes !== null && workoutDurationMinutes !== "" ? Number(workoutDurationMinutes) : null;
    if (parsedWorkoutMins !== null && parsedWorkoutMins < 0) {
      return NextResponse.json({ error: "Workout duration cannot be negative." }, { status: 400 });
    }

    // Day of week
    const dayOfWeek = getLocalDayOfWeek(date);

    // Calculate score
    const scoreResult = calculateDailyScore(
      {
        studyHours: parsedStudyHours,
        studyMinutes: parsedStudyMinutes,
        totalSleepHours: parsedTotalSleep,
        nightSleepHours: parsedNightSleep,
        afternoonSleepHours: parsedAfternoonSleep,
        runDistanceKm: parsedRunKm,
        workoutDurationMinutes: parsedWorkoutMins,
        hobbyCompleted: Boolean(hobbyCompleted),
        status,
      },
      readWeights(user.settings?.scoringWeights),
      DEFAULT_TARGETS
    );

    const routineData = {
      dayOfWeek,
      status,
      studyHours: parsedStudyHours,
      studyMinutes: parsedStudyMinutes,
      studySubject: studySubject?.trim() || null,
      studyNotes: studyNotes?.trim() || null,
      bedtime: bedtime || null,
      wakeTime: wakeTime || null,
      nightSleepHours: parsedNightSleep,
      afternoonSleepHours: parsedAfternoonSleep,
      totalSleepHours: parsedTotalSleep,
      runDistanceKm: parsedRunKm,
      runDurationMinutes: runDurationMinutes != null && runDurationMinutes !== "" ? Number(runDurationMinutes) : null,
      workoutDurationMinutes: parsedWorkoutMins,
      workoutType: workoutType?.trim() || null,
      steps: steps != null && steps !== "" ? Number(steps) : null,
      hobbyCompleted: Boolean(hobbyCompleted),
      hobbyType: hobbyType?.trim() || null,
      hobbyDurationMinutes: hobbyDurationMinutes != null && hobbyDurationMinutes !== "" ? Number(hobbyDurationMinutes) : null,
      hobbyNotes: hobbyNotes?.trim() || null,
      customFields: customFields != null && typeof customFields === "object" ? JSON.stringify(customFields) : customFields || null,
      notes: notes?.trim() || null,
      dailyScore: scoreResult.totalScore,
    };

    // Creation and revision-checked edits share the owner/date constraint.
    const ownerDate = { userId: user.id, date };
    const revision = body.expectedUpdatedAt;
    const routine = await prisma.$transaction(async (tx) => {
      if (!revision) return tx.dailyRoutine.create({ data: { ...ownerDate, ...routineData } });
      const existing = await tx.dailyRoutine.findUnique({where:{userId_date:ownerDate}});
      if (!existing || existing.updatedAt.toISOString()!==revision) return null;
      if (parsedStudyMinutes!==null && (existing.studyHours!==null || existing.studyMinutes!==null) &&
          Math.round(getActualStudyHours(existing)*60)===parsedStudyMinutes) {
        routineData.studyHours=existing.studyHours;
        routineData.studyMinutes=existing.studyMinutes;
      }
      const updated = await tx.dailyRoutine.updateMany({
        where: { ...ownerDate, updatedAt: new Date(revision) }, data: routineData,
      });
      if (!updated.count) return null;
      return tx.dailyRoutine.findUniqueOrThrow({ where: { userId_date: ownerDate } });
    });
    if (!routine) return NextResponse.json({ error: "This day changed. Reopen its latest entry before saving." }, { status: 409 });

    return NextResponse.json({
      message: "Routine saved successfully.",
      routine,
      scoreBreakdown: scoreResult,
    });
  } catch (error: unknown) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") return NextResponse.json({ error: "An entry already exists. Open it in Calendar to review and edit." }, { status: 409 });
    console.error("POST /api/routines error:");
    return NextResponse.json({ error: "Failed to save routine" }, { status: 500 });
  }
}
