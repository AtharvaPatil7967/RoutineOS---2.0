import db from "./db";
import type { summarize } from "./behavior";

const measures = {
  STUDY_HOURS: "studyHours",
  RUN_KM: "runningKm",
  WORKOUT_MINUTES: "workoutMinutes",
  HOBBY_DAYS: "hobbyDays",
  SLEEP_HOURS: "totalSleep",
} as const;

export async function goalTargetsAt(
  userId: string,
  end: string,
  period?: string,
) {
  const goals = await db.goal.findMany({
    where: { userId, ...(period ? { period } : {}) },
    select: {
      id: true,
      type: true,
      period: true,
      targetValue: true,
      updatedAt: true,
      revisions: {
        where: { effectiveDate: { lte: end } },
        orderBy: { effectiveDate: "desc" },
        take: 1,
      },
      _count: { select: { revisions: true } },
    },
  });
  return goals.map((goal) => {
    const revision = goal.revisions[0];
    const knownLegacy =
      !goal._count.revisions &&
      goal.updatedAt.toISOString().slice(0, 10) <= end;
    return {
      id: goal.id,
      type: goal.type,
      period: goal.period,
      targetValue:
        revision?.targetValue ?? (knownLegacy ? goal.targetValue : null),
      effectiveDate:
        revision?.effectiveDate ??
        (knownLegacy ? goal.updatedAt.toISOString().slice(0, 10) : null),
    };
  });
}

export function goalsWithProgress(
  goals: Awaited<ReturnType<typeof goalTargetsAt>>,
  summary: ReturnType<typeof summarize>,
) {
  return goals.map((goal) => {
    const measure = measures[goal.type as keyof typeof measures];
    const amount = measure && summary.loggedDays > 0 ? summary[measure] : null;
    return {
      ...goal,
      amount,
      achieved:
        amount !== null &&
        goal.targetValue !== null &&
        goal.targetValue > 0 &&
        amount >= goal.targetValue,
    };
  });
}
