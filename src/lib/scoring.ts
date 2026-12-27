import { getActualStudyHours } from "./durationUtils";

export interface ScoringWeights {
  study: number;      // default: 35
  sleep: number;      // default: 30
  exercise: number;   // default: 20
  hobby: number;      // default: 10
  consistency: number;// default: 5
}

export const DEFAULT_WEIGHTS: ScoringWeights = {
  study: 35,
  sleep: 30,
  exercise: 20,
  hobby: 10,
  consistency: 5,
};

export function readWeights(raw?:string|null):ScoringWeights{
  try{
    const weights=JSON.parse(raw??"null");
    const keys=Object.keys(DEFAULT_WEIGHTS) as (keyof ScoringWeights)[];
    if(weights && keys.every(k=>Number.isFinite(weights[k])&&weights[k]>=0) && keys.reduce((sum,k)=>sum+weights[k],0)===100)return weights;
  }catch{}
  return DEFAULT_WEIGHTS;
}

export interface TargetGoals {
  studyHours: number;        // default: 4.0
  sleepHours: number;        // default: 8.0
  runKm: number;             // default: 3.0
  workoutMinutes: number;    // default: 30
  hobbyDaysPerWeek: number;  // default: 4
}

export const DEFAULT_TARGETS: TargetGoals = {
  studyHours: 4.0,
  sleepHours: 8.0,
  runKm: 3.0,
  workoutMinutes: 30,
  hobbyDaysPerWeek: 4,
};

export interface ScoreComponent {
  name: string;
  earned: number;
  max: number;
  target: string;
  actual: string;
  description: string;
}

export interface DailyScoreResult {
  totalScore: number;
  maxScore: number;
  percentage: number;
  components: {
    study: ScoreComponent;
    sleep: ScoreComponent;
    exercise: ScoreComponent;
    hobby: ScoreComponent;
    consistency: ScoreComponent;
  };
}

/**
 * Calculates a transparent, fair 0-100 score for a single day's routine.
 */
export function calculateDailyScore(
  routine: {
    studyHours?: number | null;
    studyMinutes?: number | null;
    totalSleepHours?: number | null;
    nightSleepHours?: number | null;
    afternoonSleepHours?: number | null;
    runDistanceKm?: number | null;
    workoutDurationMinutes?: number | null;
    hobbyCompleted?: boolean | null;
    status?: string | null;
  },
  weights: ScoringWeights = DEFAULT_WEIGHTS,
  targets: TargetGoals = DEFAULT_TARGETS
): DailyScoreResult {
  // 1. Study Score (Max weights.study)
  const actualStudy = getActualStudyHours(routine);
  let studyEarned = 0;
  if (targets.studyHours > 0) {
    const ratio = Math.min(actualStudy / targets.studyHours, 1.25); // cap at 125% bonus/full
    studyEarned = Math.round(Math.min(ratio * weights.study, weights.study) * 10) / 10;
  }

  // 2. Sleep Score (Max weights.sleep)
  // Optimal sleep is within +/- 1 hour of target (e.g. 7-9 hours for an 8-hour target)
  const actualSleep =
    routine.totalSleepHours ??
    ((routine.nightSleepHours ?? 0) + (routine.afternoonSleepHours ?? 0));
  let sleepEarned = 0;
  if (actualSleep > 0) {
    const diff = Math.abs(actualSleep - targets.sleepHours);
    if (diff <= 0.5) {
      sleepEarned = weights.sleep; // perfect
    } else if (diff <= 1.0) {
      sleepEarned = Math.round(weights.sleep * 0.9 * 10) / 10;
    } else if (diff <= 2.0) {
      sleepEarned = Math.round(weights.sleep * 0.75 * 10) / 10;
    } else if (diff <= 3.0) {
      sleepEarned = Math.round(weights.sleep * 0.5 * 10) / 10;
    } else {
      sleepEarned = Math.round(weights.sleep * 0.25 * 10) / 10;
    }
  }

  // 3. Exercise Score (Max weights.exercise)
  // Either running target OR workout target (or combination)
  const runKm = routine.runDistanceKm ?? 0;
  const workoutMins = routine.workoutDurationMinutes ?? 0;
  const runRatio = targets.runKm > 0 ? runKm / targets.runKm : 0;
  const workoutRatio = targets.workoutMinutes > 0 ? workoutMins / targets.workoutMinutes : 0;
  const exerciseRatio = Math.min(Math.max(runRatio, workoutRatio, (runRatio + workoutRatio) / 1.5), 1.0);
  const exerciseEarned = Math.round(exerciseRatio * weights.exercise * 10) / 10;

  // 4. Hobby Score (Max weights.hobby)
  const hobbyEarned = routine.hobbyCompleted ? weights.hobby : 0;

  // 5. Daily Consistency / Completeness (Max weights.consistency)
  let consistencyEarned = 0;
  if (routine.status === "COMPLETED") {
    consistencyEarned = weights.consistency;
  } else if (routine.status === "PARTIALLY_COMPLETED") {
    consistencyEarned = Math.round(weights.consistency * 0.6 * 10) / 10;
  }

  const totalEarned = Math.min(
    100,
    Math.round((studyEarned + sleepEarned + exerciseEarned + hobbyEarned + consistencyEarned) * 10) / 10
  );

  return {
    totalScore: totalEarned,
    maxScore: 100,
    percentage: Math.round(totalEarned),
    components: {
      study: {
        name: "Study",
        earned: studyEarned,
        max: weights.study,
        target: `${targets.studyHours} hrs`,
        actual: `${actualStudy.toFixed(1)} hrs`,
        description: `${actualStudy.toFixed(1)} / ${targets.studyHours} hrs target`,
      },
      sleep: {
        name: "Sleep",
        earned: sleepEarned,
        max: weights.sleep,
        target: `${targets.sleepHours} hrs`,
        actual: `${actualSleep.toFixed(1)} hrs`,
        description: `${actualSleep.toFixed(1)} hrs (ideal ${targets.sleepHours}h ± 1h)`,
      },
      exercise: {
        name: "Exercise",
        earned: exerciseEarned,
        max: weights.exercise,
        target: `${targets.runKm}km / ${targets.workoutMinutes}m`,
        actual: `${runKm}km, ${workoutMins}m`,
        description: `Run ${runKm}km or Workout ${workoutMins}m`,
      },
      hobby: {
        name: "Hobby",
        earned: hobbyEarned,
        max: weights.hobby,
        target: "Completed",
        actual: routine.hobbyCompleted ? "Yes" : "No",
        description: routine.hobbyCompleted ? "Completed hobby activity" : "No hobby logged",
      },
      consistency: {
        name: "Consistency",
        earned: consistencyEarned,
        max: weights.consistency,
        target: "Full Day Logged",
        actual: routine.status || "Incomplete",
        description: routine.status === "COMPLETED" ? "All core routines recorded" : "Partial or missed",
      },
    },
  };
}
