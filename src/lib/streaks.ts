import { getLocalDateString, parseLocalDate } from "./dateUtils";

export interface StreakSummary {
  studyStreak: number;
  runningStreak: number;
  workoutStreak: number;
  hobbyStreak: number;
  loggingStreak: number;
  longestLoggingStreak: number;
}

interface MinimalRoutine {
  date: string; // YYYY-MM-DD
  studyHours?: number | null;
  studyMinutes?: number | null;
  runDistanceKm?: number | null;
  workoutDurationMinutes?: number | null;
  hobbyCompleted?: boolean | null;
  status?: string | null;
}

/**
 * Calculates accurate streaks based on sorted daily routines.
 * Streak counts backwards from reference date (today or yesterday if today isn't logged yet).
 */
export function calculateStreaks(
  routines: MinimalRoutine[],
  referenceDateStr?: string
): StreakSummary {
  if (!routines || routines.length === 0) {
    return {
      studyStreak: 0,
      runningStreak: 0,
      workoutStreak: 0,
      hobbyStreak: 0,
      loggingStreak: 0,
      longestLoggingStreak: 0,
    };
  }

  // Map routines by date string YYYY-MM-DD
  const mapByDate = new Map<string, MinimalRoutine>();
  for (const r of routines) {
    mapByDate.set(r.date, r);
  }

  const today = referenceDateStr ? parseLocalDate(referenceDateStr) : new Date();
  const formatYMD = (d: Date) => getLocalDateString(d);

  const getSubDays = (base: Date, days: number) => {
    const d = new Date(base);
    d.setDate(d.getDate() - days);
    return formatYMD(d);
  };

  const todayStr = formatYMD(today);
  const yesterdayStr = getSubDays(today, 1);

  // Helper to compute consecutive active days for a predicate
  const computeActiveStreak = (
    predicate: (r: MinimalRoutine) => boolean
  ): number => {
    // Check if streak is active today or yesterday
    let startDate = todayStr;
    const todayRecord = mapByDate.get(todayStr);

    if (!todayRecord || !predicate(todayRecord)) {
      // If today is not completed yet, check if yesterday was completed
      const yesterdayRecord = mapByDate.get(yesterdayStr);
      if (yesterdayRecord && predicate(yesterdayRecord)) {
        startDate = yesterdayStr;
      } else {
        return 0; // streak broken
      }
    }

    // Now count backwards from startDate
    let streak = 0;
    const cursor = parseLocalDate(startDate);
    while (true) {
      const dateStr = formatYMD(cursor);
      const record = mapByDate.get(dateStr);
      if (record && predicate(record)) {
        streak++;
        cursor.setDate(cursor.getDate() - 1);
      } else {
        break;
      }
    }
    return streak;
  };

  const hasStudy = (r: MinimalRoutine) =>
    ((r.studyHours ?? 0) > 0 || (r.studyMinutes ?? 0) > 0);

  const hasRun = (r: MinimalRoutine) =>
    (r.runDistanceKm ?? 0) > 0;

  const hasWorkout = (r: MinimalRoutine) =>
    (r.workoutDurationMinutes ?? 0) > 0;

  const hasHobby = (r: MinimalRoutine) =>
    r.hobbyCompleted === true;

  const hasLog = (r: MinimalRoutine) =>
    r.status !== "MISSED";

  // Longest logging streak across entire history
  const sortedDates = Array.from(mapByDate.keys()).sort();
  let longestLogging = 0;
  let currentRun = 0;
  let prevDate: Date | null = null;

  for (const dStr of sortedDates) {
    const r = mapByDate.get(dStr);
    if (r && hasLog(r)) {
      const curDate = new Date(dStr);
      if (prevDate) {
        const diffDays = Math.round((curDate.getTime() - prevDate.getTime()) / (1000 * 3600 * 24));
        if (diffDays === 1) {
          currentRun++;
        } else {
          currentRun = 1;
        }
      } else {
        currentRun = 1;
      }
      prevDate = curDate;
      if (currentRun > longestLogging) {
        longestLogging = currentRun;
      }
    } else {
      currentRun = 0;
      prevDate = null;
    }
  }

  return {
    studyStreak: computeActiveStreak(hasStudy),
    runningStreak: computeActiveStreak(hasRun),
    workoutStreak: computeActiveStreak(hasWorkout),
    hobbyStreak: computeActiveStreak(hasHobby),
    loggingStreak: computeActiveStreak(hasLog),
    longestLoggingStreak: Math.max(longestLogging, computeActiveStreak(hasLog)),
  };
}
