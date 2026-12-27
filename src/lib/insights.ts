import { WeeklyAnalysisReport } from "./analytics";

export interface NaturalLanguageInsights {
  overall: string;
  whatWentWell: string[];
  problems: string[];
  recommendations: string[];
  isAiGenerated: boolean;
  generatedAt: string;
}

/**
 * Deterministic, rule-based natural language insights engine.
 * Guarantees zero hallucinations and only produces statements based on real verified numbers.
 */
export function generateDeterministicInsights(
  report: WeeklyAnalysisReport
): NaturalLanguageInsights {
  const { currentWeek, previousWeek, comparisons, overallScore } = report;

  if (!currentWeek.loggedDaysCount) return {
    overall:"There are no recorded routines in this week.",whatWentWell:[],problems:[],
    recommendations:["Choose a week with records or log a day to start a review."],
    isAiGenerated:false,generatedAt:new Date().toISOString(),
  };
  // 1. Overall assessment
  let overall = "";
  if (overallScore >= 85) {
    overall = `You had an exceptional week with an overall routine score of ${overallScore}/100! Your dedication to your goals and daily habits is evident.`;
  } else if (overallScore >= 70) {
    overall = `You had a solid, productive week with a ${overallScore}/100 routine score. Most core habits were maintained with a few areas for optimization.`;
  } else if (overallScore >= 50) {
    overall = `You had a moderate week with a ${overallScore}/100 routine score. While certain routines were kept, consistency dipped on several days.`;
  } else {
    overall = `This was a challenging week with a routine score of ${overallScore}/100. Reviewing what held you back can help reset your momentum.`;
  }

  const whatWentWell: string[] = [];
  const problems: string[] = [];
  const recommendations: string[] = [];

  // Study insights
  const studyComp = comparisons.find((c) => c.name === "Total Study Hours");
  if (studyComp && studyComp.percentChange !== null) {
    if (studyComp.percentChange > 10) {
      whatWentWell.push(
        `Study time increased by ${studyComp.percentChange > 0 ? "+" : ""}${studyComp.percentChange}% compared with last week (logged ${currentWeek.study.totalHours} hrs vs ${studyComp.previous} hrs).`
      );
    } else if (studyComp.percentChange < -15) {
      problems.push(
        `Study time dropped by ${Math.abs(studyComp.percentChange)}% compared with last week (${currentWeek.study.totalHours} hrs vs ${studyComp.previous} hrs).`
      );
    }
  } else if (currentWeek.study.totalHours >= 20) {
    whatWentWell.push(
      `Strong study focus with ${currentWeek.study.totalHours} total hours logged this week.`
    );
  }

  // Study low days check
  const lowStudyDays = currentWeek.dailyBreakdowns.filter(
    (d) => d.status === "COMPLETED" && (d.actualStudy ?? 0) > 0 && (d.actualStudy ?? 0) < 3.0
  );
  if (lowStudyDays.length >= 2) {
    problems.push(
      `${lowStudyDays.length} days had less than 3 hours of study recorded.`
    );
  }

  // Plan vs Actual study gap
  const studyPlanGaps = currentWeek.dailyBreakdowns.filter(
    (d) => d.plannedStudy !== null && d.actualStudy !== null && d.actualStudy < d.plannedStudy * 0.8
  );
  if (studyPlanGaps.length >= 3) {
    problems.push(
      `Your planned study time was consistently higher than your actual study time on ${studyPlanGaps.length} days.`
    );
    recommendations.push(
      `Calibrate planned study hours slightly downward (e.g. 1 hour less) to prevent over-planning fatigue and build sustainable momentum.`
    );
  }

  // Sleep insights
  if (currentWeek.sleep.avgHours !== null) {
    if (previousWeek?.sleep.avgHours !== null && previousWeek?.sleep.avgHours !== undefined) {
      const sleepDelta = Math.round((currentWeek.sleep.avgHours - previousWeek.sleep.avgHours) * 10) / 10;
      if (sleepDelta < -0.6) {
        problems.push(
          `Your average sleep decreased from ${previousWeek.sleep.avgHours} hrs to ${currentWeek.sleep.avgHours} hrs.`
        );
      } else if (sleepDelta > 0.6) {
        whatWentWell.push(
          `Sleep improved from an average of ${previousWeek.sleep.avgHours} hrs to ${currentWeek.sleep.avgHours} hrs.`
        );
      }
    }

    if (currentWeek.sleep.avgHours < 6.8) {
      problems.push(
        `Average sleep was ${currentWeek.sleep.avgHours} hrs on days with sleep records.`
      );
      recommendations.push(
        `Compare your sleep entries with the sleep target you set.`
      );
    } else if (currentWeek.sleep.avgHours >= 7.2 && currentWeek.sleep.avgHours <= 8.5) {
      whatWentWell.push(
        `Recorded an average sleep duration of ${currentWeek.sleep.avgHours} hrs/night.`
      );
    }

    if (currentWeek.sleep.variationHours !== null && currentWeek.sleep.variationHours > 1.4) {
      problems.push(
        `Sleep schedule showed high variability (±${currentWeek.sleep.variationHours} hrs variation between nights).`
      );
      recommendations.push(
        `Keep bedtime and wake-up times within a 45-minute window even on weekends to reinforce circadian rhythm.`
      );
    }
  }

  // Running & Workout insights
  if (currentWeek.running.totalKm > 0) {
    if (currentWeek.running.totalKm >= 15) {
      whatWentWell.push(
        `Completed a high running volume of ${currentWeek.running.totalKm} km across ${currentWeek.running.runningDaysCount} sessions.`
      );
    } else {
      whatWentWell.push(
        `Maintained running habit with ${currentWeek.running.totalKm} km logged.`
      );
    }
  }

  if (currentWeek.workout.totalMinutes >= 120) {
    whatWentWell.push(
      `Achieved ${currentWeek.workout.totalMinutes} minutes of workout across ${currentWeek.workout.workoutDaysCount} days.`
    );
  } else if (currentWeek.workout.totalMinutes === 0 && currentWeek.running.totalKm === 0) {
    problems.push(`No exercise (running or workout) was recorded this week.`);
    recommendations.push(`Schedule at least 2 short 25-minute workouts or brisk walks to keep your physical energy high.`);
  }

  // Hobby insights
  if (currentWeek.hobby.hobbyDaysCount >= 3) {
    whatWentWell.push(
      `Carved out personal time for your hobbies on ${currentWeek.hobby.hobbyDaysCount} days.`
    );
  } else if (currentWeek.hobby.hobbyDaysCount === 0) {
    problems.push(`No hobby or personal decompression time was logged.`);
    recommendations.push(`Protect at least 30 minutes for a hobby or creative outlet to avoid cognitive burnout.`);
  }

  // Logging consistency
  if (currentWeek.loggedDaysCount >= 6) {
    whatWentWell.push(
      `Excellent tracking discipline: logged routine data for ${currentWeek.loggedDaysCount} out of 7 days.`
    );
  } else if (currentWeek.loggedDaysCount <= 4) {
    problems.push(
      `Missing records on ${7 - currentWeek.loggedDaysCount} days this week.`
    );
    recommendations.push(
      `Set a recurring daily reminder in the evening or morning to quickly record your day in under 60 seconds.`
    );
  }

  // Default fallbacks if lists are short
  if (whatWentWell.length === 0) {
    whatWentWell.push("Recorded baseline tracking data for review and improvement.");
  }
  if (problems.length === 0) {
    problems.push("No major bottlenecks detected in this week's routine.");
  }
  if (recommendations.length === 0) {
    recommendations.push("Continue your current routine cadence and aim for progressive improvements in your target focus areas.");
  }

  return {
    overall,
    whatWentWell,
    problems,
    recommendations,
    isAiGenerated: false,
    generatedAt: new Date().toISOString(),
  };
}
