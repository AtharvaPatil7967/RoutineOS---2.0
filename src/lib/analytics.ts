import type {DailyRoutine,DailyPlan} from "@prisma/client";
import { calculateDailyScore, DEFAULT_WEIGHTS, DEFAULT_TARGETS, ScoringWeights, TargetGoals } from "./scoring";
import { getLocalDateString, parseLocalDate } from "./dateUtils";
import { getActualStudyHours } from "./durationUtils";

export interface DateRange {
  startDate: string; // YYYY-MM-DD
  endDate: string;   // YYYY-MM-DD
}

export interface DayComparison {
  date: string;
  dayOfWeek: string;
  plannedStudy: number | null;
  actualStudy: number | null;
  studyRatio: number | null; // %

  plannedRun: number | null;
  actualRun: number | null;
  runRatio: number | null;

  plannedWorkout: number | null;
  actualWorkout: number | null;
  workoutRatio: number | null;

  plannedSleep: number | null;
  actualSleep: number | null;
  sleepRatio: number | null;

  score: number | null;
  status: string;
}

export interface WeekAggregate {
  weekStart: string;
  weekEnd: string;
  loggedDaysCount: number;
  totalDays: number;

  study: {
    totalHours: number;
    avgHoursPerLoggedDay: number;
    avgHoursAllDays: number;
    bestDay: { date: string; hours: number } | null;
    worstDay: { date: string; hours: number } | null;
    consistencyScore: number; // % of days >= target
  };

  sleep: {
    avgHours: number | null;
    minHours: number | null;
    maxHours: number | null;
    variationHours: number | null; // standard deviation
    loggedDays: number;
  };

  running: {
    totalKm: number;
    runningDaysCount: number;
    avgKmPerRun: number;
  };

  workout: {
    totalMinutes: number;
    workoutDaysCount: number;
    avgMinutesPerWorkout: number;
  };

  hobby: {
    hobbyDaysCount: number;
  };

  averageScore: number;
  dailyBreakdowns: DayComparison[];
}

export interface WeekComparisonMetric {
  name: string;
  current: number | null;
  previous: number | null;
  unit: string;
  delta: number | null;
  percentChange: number | null; // e.g. +18.5%
  trend: "up" | "down" | "neutral" | "no-data";
  isBetter: boolean | null; // true if the change is positive for this metric
}

export interface WeeklyAnalysisReport {
  currentWeek: WeekAggregate;
  previousWeek: WeekAggregate | null;
  comparisons: WeekComparisonMetric[];
  overallScore: number;
  scoreBreakdown: {
    study: { earned: number; max: number };
    sleep: { earned: number; max: number };
    exercise: { earned: number; max: number };
    hobby: { earned: number; max: number };
    consistency: { earned: number; max: number };
  };
}

/**
 * Computes safe percentage difference: ((current - prev) / prev) * 100
 */
export function computeSafeDelta(
  current: number | null,
  previous: number | null,
  higherIsBetter = true
): { delta: number | null; percentChange: number | null; trend: "up" | "down" | "neutral" | "no-data"; isBetter: boolean | null } {
  if (current === null || previous === null) {
    return { delta: null, percentChange: null, trend: "no-data", isBetter: null };
  }
  const delta = Math.round((current - previous) * 100) / 100;
  if (previous === 0) {
    if (current === 0) return { delta: 0, percentChange: 0, trend: "neutral", isBetter: true };
    return { delta, percentChange: null, trend: "up", isBetter: higherIsBetter };
  }
  const percentChange = Math.round(((current - previous) / previous) * 1000) / 10;
  const trend = percentChange > 0 ? "up" : percentChange < 0 ? "down" : "neutral";
  const isBetter = higherIsBetter ? percentChange >= 0 : percentChange <= 0;
  return { delta, percentChange, trend, isBetter };
}

/**
 * Aggregates a week of routines and plans
 */
export function aggregateWeek(
  startDate: string,
  endDate: string,
  routines: DailyRoutine[],
  plans: DailyPlan[],
  targets: TargetGoals = DEFAULT_TARGETS
): WeekAggregate {
  const routineMap = new Map<string, DailyRoutine>();
  for (const r of routines) routineMap.set(r.date, r);

  const planMap = new Map<string, DailyPlan>();
  for (const p of plans) planMap.set(p.date, p);

  // Generate all 7 days of the week
  const days: DayComparison[] = [];
  const start = parseLocalDate(startDate);
  const end = parseLocalDate(endDate);

  let totalStudyHours = 0;
  const validStudyDays: { date: string; hours: number }[] = [];
  const sleepValues: number[] = [];
  let totalRunKm = 0;
  let runDaysCount = 0;
  let totalWorkoutMinutes = 0;
  let workoutDaysCount = 0;
  let hobbyDaysCount = 0;
  let totalScores = 0;
  let scoredDaysCount = 0;
  let loggedDaysCount = 0;

  for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
    const dStr = getLocalDateString(d);
    const dayOfWeek = d.toLocaleDateString("en-US", { weekday: "short" });
    const routine = routineMap.get(dStr);
    const plan = planMap.get(dStr);

    let actualStudy: number | null = null;
    let actualSleep: number | null = null;
    let actualRun: number | null = null;
    let actualWorkout: number | null = null;
    let score: number | null = null;
    let status = "MISSING";

    if (routine) {
      loggedDaysCount++;
      status = routine.status || "COMPLETED";

      if ((routine.studyHours !== null && routine.studyHours !== undefined) || (routine.studyMinutes !== null && routine.studyMinutes !== undefined)) {
        actualStudy = getActualStudyHours(routine);
        totalStudyHours += actualStudy;
        validStudyDays.push({ date: dStr, hours: actualStudy });
      }

      if (routine.totalSleepHours !== null && routine.totalSleepHours !== undefined) {
        actualSleep = Number(routine.totalSleepHours);
        sleepValues.push(actualSleep);
      } else if (routine.nightSleepHours !== null && routine.nightSleepHours !== undefined) {
        actualSleep = Number(routine.nightSleepHours) + Number(routine.afternoonSleepHours || 0);
        sleepValues.push(actualSleep);
      }

      if (routine.runDistanceKm !== null && routine.runDistanceKm !== undefined && Number(routine.runDistanceKm) > 0) {
        actualRun = Number(routine.runDistanceKm);
        totalRunKm += actualRun;
        runDaysCount++;
      } else if (routine.runDistanceKm !== null && routine.runDistanceKm !== undefined) {
        actualRun = Number(routine.runDistanceKm);
      }

      if (routine.workoutDurationMinutes !== null && routine.workoutDurationMinutes !== undefined && Number(routine.workoutDurationMinutes) > 0) {
        actualWorkout = Number(routine.workoutDurationMinutes);
        totalWorkoutMinutes += actualWorkout;
        workoutDaysCount++;
      } else if (routine.workoutDurationMinutes !== null && routine.workoutDurationMinutes !== undefined) {
        actualWorkout = Number(routine.workoutDurationMinutes);
      }

      if (routine.hobbyCompleted) {
        hobbyDaysCount++;
      }

      const scoreObj = calculateDailyScore(routine, DEFAULT_WEIGHTS, targets);
      score = scoreObj.totalScore;
      totalScores += score;
      scoredDaysCount++;
    } else if (plan) {
      status = "PLANNED";
    }

    // Planned values
    const plannedStudy = plan?.plannedStudyHours !== undefined && plan?.plannedStudyHours !== null ? Number(plan.plannedStudyHours) : null;
    const plannedRun = plan?.plannedRunKm !== undefined && plan?.plannedRunKm !== null ? Number(plan.plannedRunKm) : null;
    const plannedWorkout = plan?.plannedWorkoutMinutes !== undefined && plan?.plannedWorkoutMinutes !== null ? Number(plan.plannedWorkoutMinutes) : null;
    const plannedSleep = plan?.plannedSleepHours !== undefined && plan?.plannedSleepHours !== null ? Number(plan.plannedSleepHours) : null;

    const calcRatio = (act: number | null, pln: number | null) => {
      if (act === null || pln === null || pln === 0) return null;
      return Math.round((act / pln) * 100);
    };

    days.push({
      date: dStr,
      dayOfWeek,
      plannedStudy,
      actualStudy: actualStudy !== null ? Math.round(actualStudy * 10) / 10 : null,
      studyRatio: calcRatio(actualStudy, plannedStudy),
      plannedRun,
      actualRun,
      runRatio: calcRatio(actualRun, plannedRun),
      plannedWorkout,
      actualWorkout,
      workoutRatio: calcRatio(actualWorkout, plannedWorkout),
      plannedSleep,
      actualSleep: actualSleep !== null ? Math.round(actualSleep * 10) / 10 : null,
      sleepRatio: calcRatio(actualSleep, plannedSleep),
      score,
      status,
    });
  }

  // Study stats
  validStudyDays.sort((a, b) => b.hours - a.hours);
  const bestDay = validStudyDays.length > 0 ? validStudyDays[0] : null;
  const worstDay = validStudyDays.length > 0 ? validStudyDays[validStudyDays.length - 1] : null;
  const daysMeetingStudyTarget = validStudyDays.filter((d) => d.hours >= targets.studyHours).length;
  const studyConsistency = validStudyDays.length > 0 ? Math.round((daysMeetingStudyTarget / 7) * 100) : 0;

  // Sleep stats
  let avgSleep: number | null = null;
  let minSleep: number | null = null;
  let maxSleep: number | null = null;
  let sleepStdDev: number | null = null;

  if (sleepValues.length > 0) {
    const sum = sleepValues.reduce((acc, v) => acc + v, 0);
    avgSleep = Math.round((sum / sleepValues.length) * 10) / 10;
    minSleep = Math.min(...sleepValues);
    maxSleep = Math.max(...sleepValues);

    const variance =
      sleepValues.reduce((acc, v) => acc + Math.pow(v - avgSleep!, 2), 0) / sleepValues.length;
    sleepStdDev = Math.round(Math.sqrt(variance) * 10) / 10;
  }

  return {
    weekStart: startDate,
    weekEnd: endDate,
    loggedDaysCount,
    totalDays: 7,
    study: {
      totalHours: Math.round(totalStudyHours * 10) / 10,
      avgHoursPerLoggedDay:
        validStudyDays.length > 0
          ? Math.round((totalStudyHours / validStudyDays.length) * 10) / 10
          : 0,
      avgHoursAllDays: Math.round((totalStudyHours / 7) * 10) / 10,
      bestDay,
      worstDay,
      consistencyScore: studyConsistency,
    },
    sleep: {
      avgHours: avgSleep,
      minHours: minSleep,
      maxHours: maxSleep,
      variationHours: sleepStdDev,
      loggedDays: sleepValues.length,
    },
    running: {
      totalKm: Math.round(totalRunKm * 10) / 10,
      runningDaysCount: runDaysCount,
      avgKmPerRun: runDaysCount > 0 ? Math.round((totalRunKm / runDaysCount) * 10) / 10 : 0,
    },
    workout: {
      totalMinutes: totalWorkoutMinutes,
      workoutDaysCount: workoutDaysCount,
      avgMinutesPerWorkout:
        workoutDaysCount > 0 ? Math.round(totalWorkoutMinutes / workoutDaysCount) : 0,
    },
    hobby: {
      hobbyDaysCount,
    },
    averageScore:
      scoredDaysCount > 0 ? Math.round(totalScores / scoredDaysCount) : 0,
    dailyBreakdowns: days,
  };
}

/**
 * Builds the complete weekly analysis report with comparison to previous week
 */
export function buildWeeklyReport(
  currentWeekStart: string,
  currentWeekEnd: string,
  currentRoutines: DailyRoutine[],
  currentPlans: DailyPlan[],
  prevWeekStart: string,
  prevWeekEnd: string,
  prevRoutines: DailyRoutine[],
  prevPlans: DailyPlan[],
  weights: ScoringWeights = DEFAULT_WEIGHTS,
  targets: TargetGoals = DEFAULT_TARGETS
): WeeklyAnalysisReport {
  const currentWeek = aggregateWeek(currentWeekStart, currentWeekEnd, currentRoutines, currentPlans, targets);
  const previousWeek = prevRoutines.length > 0 || prevPlans.length > 0
    ? aggregateWeek(prevWeekStart, prevWeekEnd, prevRoutines, prevPlans, targets)
    : null;

  // Compare metrics
  const comparisons: WeekComparisonMetric[] = [
    {
      name: "Total Study Hours",
      current: currentWeek.study.totalHours,
      previous: previousWeek ? previousWeek.study.totalHours : null,
      unit: "hrs",
      ...computeSafeDelta(currentWeek.study.totalHours, previousWeek ? previousWeek.study.totalHours : null, true),
    },
    {
      name: "Average Daily Study",
      current: currentWeek.study.avgHoursPerLoggedDay,
      previous: previousWeek ? previousWeek.study.avgHoursPerLoggedDay : null,
      unit: "hrs/day",
      ...computeSafeDelta(currentWeek.study.avgHoursPerLoggedDay, previousWeek ? previousWeek.study.avgHoursPerLoggedDay : null, true),
    },
    {
      name: "Average Sleep",
      current: currentWeek.sleep.avgHours,
      previous: previousWeek ? previousWeek.sleep.avgHours : null,
      unit: "hrs",
      ...computeSafeDelta(currentWeek.sleep.avgHours, previousWeek ? previousWeek.sleep.avgHours : null, true),
    },
    {
      name: "Total Running",
      current: currentWeek.running.totalKm,
      previous: previousWeek ? previousWeek.running.totalKm : null,
      unit: "km",
      ...computeSafeDelta(currentWeek.running.totalKm, previousWeek ? previousWeek.running.totalKm : null, true),
    },
    {
      name: "Workout Time",
      current: currentWeek.workout.totalMinutes,
      previous: previousWeek ? previousWeek.workout.totalMinutes : null,
      unit: "min",
      ...computeSafeDelta(currentWeek.workout.totalMinutes, previousWeek ? previousWeek.workout.totalMinutes : null, true),
    },
    {
      name: "Hobby Days",
      current: currentWeek.hobby.hobbyDaysCount,
      previous: previousWeek ? previousWeek.hobby.hobbyDaysCount : null,
      unit: "days",
      ...computeSafeDelta(currentWeek.hobby.hobbyDaysCount, previousWeek ? previousWeek.hobby.hobbyDaysCount : null, true),
    },
    {
      name: "Routine Score",
      current: currentWeek.averageScore,
      previous: previousWeek ? previousWeek.averageScore : null,
      unit: "/100",
      ...computeSafeDelta(currentWeek.averageScore, previousWeek ? previousWeek.averageScore : null, true),
    },
  ];

  // Calculate transparent score breakdown for the week
  // Total study points: (totalStudyHours / (targets.studyHours * 7)) * weights.study
  const studyTargetWeekly = targets.studyHours * 7;
  const studyRatio = Math.min(currentWeek.study.totalHours / (studyTargetWeekly || 1), 1.0);
  const studyPoints = Math.round(studyRatio * weights.study);

  // Sleep points: based on average sleep proximity to target
  let sleepPoints = 0;
  if (currentWeek.sleep.avgHours !== null) {
    const diff = Math.abs(currentWeek.sleep.avgHours - targets.sleepHours);
    if (diff <= 0.5) sleepPoints = weights.sleep;
    else if (diff <= 1.0) sleepPoints = Math.round(weights.sleep * 0.85);
    else if (diff <= 2.0) sleepPoints = Math.round(weights.sleep * 0.65);
    else sleepPoints = Math.round(weights.sleep * 0.4);
  }

  // Exercise points: running + workout
  const runTargetWeekly = targets.runKm * 5; // e.g. 15-20km/week
  const workoutTargetWeekly = targets.workoutMinutes * 5; // e.g. 150m/week
  const runFraction = runTargetWeekly > 0 ? Math.min(currentWeek.running.totalKm / runTargetWeekly, 1.0) : 0;
  const workoutFraction = workoutTargetWeekly > 0 ? Math.min(currentWeek.workout.totalMinutes / workoutTargetWeekly, 1.0) : 0;
  const exerciseFraction = Math.min(Math.max(runFraction, workoutFraction, (runFraction + workoutFraction) / 1.5), 1.0);
  const exercisePoints = Math.round(exerciseFraction * weights.exercise);

  // Hobby points: target is e.g. 4 days/week
  const hobbyFraction = Math.min(currentWeek.hobby.hobbyDaysCount / (targets.hobbyDaysPerWeek || 1), 1.0);
  const hobbyPoints = Math.round(hobbyFraction * weights.hobby);

  // Consistency points: logged days out of 7
  const consistencyPoints = Math.round((currentWeek.loggedDaysCount / 7) * weights.consistency);

  const overallScore = Math.min(100, studyPoints + sleepPoints + exercisePoints + hobbyPoints + consistencyPoints);

  return {
    currentWeek,
    previousWeek,
    comparisons,
    overallScore,
    scoreBreakdown: {
      study: { earned: studyPoints, max: weights.study },
      sleep: { earned: sleepPoints, max: weights.sleep },
      exercise: { earned: exercisePoints, max: weights.exercise },
      hobby: { earned: hobbyPoints, max: weights.hobby },
      consistency: { earned: consistencyPoints, max: weights.consistency },
    },
  };
}
