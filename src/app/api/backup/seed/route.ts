import { isolatedDemo } from "@/lib/demo";
import { NextResponse } from "next/server";
import { demoSleep } from "@/lib/demoSleep";
import prisma from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { calculateDailyScore, DEFAULT_WEIGHTS, DEFAULT_TARGETS } from "@/lib/scoring";

export async function POST() {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (!isolatedDemo()||!user.email.endsWith("@demo.routine.invalid")) return NextResponse.json({ error: "Available in demo workspaces only." }, { status: 403 });

    const now = new Date();
    const routinesToCreate = [];
    const plansToCreate = [];

    const subjects = [
      "DSA & Algorithms",
      "Machine Learning & PyTorch",
      "System Design & Distributed Systems",
      "TypeScript & React Architecture",
      "Database Internals & SQL Optimization",
    ];

    const workoutTypes = [
      "Strength Training (Upper Body)",
      "Strength Training (Lower Body)",
      "Full Body Hypertrophy",
      "HIIT & Core Conditioning",
      "Mobility & Active Recovery",
    ];

    const hobbies = [
      "Reading Non-Fiction",
      "Acoustic Guitar",
      "Chess Tactics",
      "Digital Art & Sketching",
      "Journaling & Philosophy",
    ];

    // Generate past 30 days
    for (let i = 29; i >= 0; i--) {
      const d = new Date(now);
      d.setUTCDate(d.getUTCDate() - i);
      const dateStr = d.toISOString().split("T")[0];
      const dayOfWeek = d.toLocaleDateString("en-US", { weekday: "long", timeZone: "UTC" });

      // Deterministic pseudo-random variation based on day index
      const studyHrs = i % 7 === 0 ? 2.5 : i % 5 === 0 ? 5.5 : 4.0 + (i % 3) * 0.5;
      const { bedtime, wakeTime, sleepNight, sleepAfternoon, totalSleep } = demoSleep(i);
      const runDist = i % 3 === 0 ? 5.0 + (i % 2) * 2 : (i % 5 === 0 ? 3.5 : 0);
      const workoutMins = i % 2 === 0 ? 45 : (i % 3 === 1 ? 35 : 0);
      const hobbyDone = i % 2 === 0 || i % 5 === 0;

      const scoreRes = calculateDailyScore({
        studyHours: studyHrs,
        totalSleepHours: totalSleep,
        runDistanceKm: runDist,
        workoutDurationMinutes: workoutMins,
        hobbyCompleted: hobbyDone,
        status: "COMPLETED",
      }, DEFAULT_WEIGHTS, DEFAULT_TARGETS);

      routinesToCreate.push({
        userId: user.id,
        date: dateStr,
        dayOfWeek,
        status: "COMPLETED",
        studyHours: studyHrs,
        studyMinutes: Math.round(studyHrs * 60),
        studySubject: subjects[i % subjects.length],
        studyNotes: `Solved ${3 + (i % 4)} problem sets and reviewed system design principles.`,
        bedtime,
        wakeTime,
        nightSleepHours: sleepNight,
        afternoonSleepHours: sleepAfternoon,
        totalSleepHours: totalSleep,
        runDistanceKm: runDist,
        runDurationMinutes: runDist > 0 ? Math.round(runDist * 6.2) : null,
        workoutDurationMinutes: workoutMins,
        workoutType: workoutMins > 0 ? workoutTypes[i % workoutTypes.length] : null,
        steps: 6500 + (i % 6) * 1100,
        hobbyCompleted: hobbyDone,
        hobbyType: hobbyDone ? hobbies[i % hobbies.length] : null,
        hobbyDurationMinutes: hobbyDone ? 35 : null,
        hobbyNotes: hobbyDone ? "Great creative session and focused progress." : null,
        dailyScore: scoreRes.totalScore,
        notes: `Solid routine executed for ${dayOfWeek}. Energy levels stayed consistent throughout.`,
      });

      // Also create paired plan for plan-vs-actual comparison
      plansToCreate.push({
        userId: user.id,
        date: dateStr,
        plannedStudyHours: studyHrs + (i % 3 === 1 ? 1.0 : -0.5),
        plannedRunKm: runDist > 0 ? runDist : 4.0,
        plannedWorkoutMinutes: workoutMins > 0 ? workoutMins : 30,
        plannedSleepHours: 8.0,
        plannedHobby: true,
        notes: `Daily focus plan for ${dayOfWeek}`,
      });
    }

    // Generate upcoming 5 future planned days
    for (let j = 1; j <= 5; j++) {
      const d = new Date(now);
      d.setUTCDate(d.getUTCDate() + j);
      const dateStr = d.toISOString().split("T")[0];
      const dayOfWeek = d.toLocaleDateString("en-US", { weekday: "long", timeZone: "UTC" });

      plansToCreate.push({
        userId: user.id,
        date: dateStr,
        plannedStudyHours: 5.0,
        plannedRunKm: j % 2 === 0 ? 5.0 : 3.0,
        plannedWorkoutMinutes: 40,
        plannedSleepHours: 8.0,
        plannedHobby: true,
        notes: `Upcoming focus targets for ${dayOfWeek}`,
      });
    }

    // Insert routines and plans with upsert to avoid duplicate key conflicts
    for (const r of routinesToCreate) {
      await prisma.dailyRoutine.upsert({
        where: { userId_date: { userId: r.userId, date: r.date } },
        update: r,
        create: r,
      });
    }

    for (const p of plansToCreate) {
      await prisma.dailyPlan.upsert({
        where: { userId_date: { userId: p.userId, date: p.date } },
        update: p,
        create: p,
      });
    }

    // Also initialize default goals
    const defaultGoals = [
      { type: "STUDY_HOURS", period: "DAILY", targetValue: 4.0 },
      { type: "STUDY_HOURS", period: "WEEKLY", targetValue: 28.0 },
      { type: "SLEEP_HOURS", period: "DAILY", targetValue: 8.0 },
      { type: "RUN_KM", period: "WEEKLY", targetValue: 20.0 },
      { type: "WORKOUT_MINUTES", period: "WEEKLY", targetValue: 150.0 },
      { type: "HOBBY_DAYS", period: "WEEKLY", targetValue: 4.0 },
    ];

    for (const g of defaultGoals) {
      await prisma.goal.upsert({
        where: { userId_type_period: { userId: user.id, type: g.type, period: g.period } },
        update: { targetValue: g.targetValue },
        create: { userId: user.id, type: g.type, period: g.period, targetValue: g.targetValue },
      });
    }

    return NextResponse.json({
      message: `Successfully seeded 30 days of historical data and 5 upcoming planned days.`,
      routinesCount: routinesToCreate.length,
      plansCount: plansToCreate.length,
    });
  } catch {
    console.error("POST /api/backup/seed error:");
    return NextResponse.json({ error: "Failed to seed data" }, { status: 500 });
  }
}
