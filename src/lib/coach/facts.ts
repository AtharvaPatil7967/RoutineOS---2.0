import { round } from "../behavior";
import type { Evidence } from "./evidence";
const observed = (n: number | null, unit: string) =>
  n === null ? "unrecorded" : n + " " + unit;
export function verifiedFacts(e: Evidence) {
  const s = e.summary,
    p = e.previous,
    c = e.studyChange,
    period = e.period.start + " through " + e.period.end;
  const weeklyTarget = e.goals.find(
    (g) => g.type === "STUDY_HOURS" && g.period === "WEEKLY",
  )?.targetValue;
  const knownGoals = e.goals.filter((g) => g.targetValue !== null);
  const averageWeek = e.averageWeek;
  const facts: Record<string, string> = {
    coverage: `From ${period}, you logged ${s.loggedDays} days. Study time was recorded on ${s.studyDays} of those days.`,
    study: `Recorded study totaled ${observed(s.studyHours, "hours")}, averaging ${observed(s.meanStudy, "hours")} per day with a study entry.`,
    compare:
      `Study totaled ${observed(p.studyHours, "hours")} from ${e.previousPeriod.start} through ${e.previousPeriod.end} and ${observed(s.studyHours, "hours")} in the selected period.` +
      (c.delta === null
        ? " A change cannot be calculated with missing observations."
        : ` The difference was ${c.delta} hours.`) +
      (c.percentChange === null
        ? " A percentage comparison is unavailable."
        : ` The percentage change was ${c.percentChange}%.`),
    sleep: `Average recorded sleep was ${observed(s.meanSleep, "hours")} across ${s.sleepDays} days with sleep data.`,
    movement: `Recorded running distance was ${observed(s.runningKm, "km")}. Workout time was ${observed(s.workoutMinutes, "minutes")}.`,
    score: `Your average recorded daily score was ${observed(s.meanScore, "points")}. Personal time was marked complete on ${s.hobbyDays} logged days.`,
    plan: s.matchedPlans
      ? `Across ${s.matchedPlans} days with both values, you planned an average of ${s.meanPlanned} study hours and recorded ${s.meanCompleted} hours. The mean absolute gap was ${s.planMeanAbsoluteError} hours.`
      : "There are no paired study plans and actuals in this period.",
    suggestion:
      e.suggestedStudyHours === null
        ? "Set a study target that fits your available time. More observations will help tailor the plan."
        : `Start with ${e.suggestedStudyHours} hours of study, using recorded study time and your daily goal where available. Review the suggestion in Planner and leave time for breaks.`,
    relationship:
      s.sleepStudy.r === null
        ? `There are ${s.sleepStudy.n} paired sleep and study observations. The available pairs do not support a correlation.`
        : `Sleep and study have a Pearson correlation of ${s.sleepStudy.r} across ${s.sleepStudy.n} paired days. Other factors may explain the association.`,
    best: s.bestStudy
      ? `Your highest logged study time in this period was ${s.bestStudy.hours} hours on ${s.bestStudy.date}.`
      : "There are no study observations in the requested period.",
    streak: `Within this range, your current study streak at the end of the period was ${e.streaks.studyStreak} days, and your longest study streak was ${s.longestStudy} days and your longest logging streak was ${e.streaks.longestLoggingStreak} days.`,
    goals: knownGoals.length
      ? "Recorded targets at the end of this period are " +
        knownGoals
          .map(
            (g) =>
              g.targetValue +
              " " +
              g.type.toLowerCase().replaceAll("_", " ") +
              " (" +
              g.period.toLowerCase() +
              ")",
          )
          .join(", ") +
        "."
      : "No goal targets were recorded for this period.",
    forecast: e.forecast
      ? `Across ${e.forecast.weeks} fully logged weeks, weekly study averaged ${e.forecast.expected} hours and ranged from ${e.forecast.low} to ${e.forecast.high} hours. Treat this as a planning estimate.`
      : "A weekly projection requires at least three complete weeks of study observations.",
    averageWeek:
      averageWeek.current !== null && averageWeek.average !== null
        ? `You logged ${averageWeek.current} study hours across the first ${averageWeek.elapsedDays} days of the selected week. The same days in ${averageWeek.weeks} prior weeks averaged ${averageWeek.average} hours, with an observed range of ${averageWeek.low} to ${averageWeek.high} hours.`
        : "This comparison needs an observation for each elapsed day of the selected week and the equivalent days in at least two previous weeks.",
    scoreChange:
      s.meanScore !== null && p.meanScore !== null
        ? `Mean recorded score moved from ${p.meanScore} to ${s.meanScore} points, a change of ${round(s.meanScore - p.meanScore)} points. The earlier and later samples contain ${p.scoreDays} and ${s.scoreDays} scored days. The score alone cannot identify the cause. Review changes in study, sleep and exercise alongside the score.`
        : "Both periods need recorded scores for a score comparison.",
    goalPace:
      weeklyTarget == null
        ? "No weekly study target was recorded at the end of this period."
        : e.forecast
          ? `The recorded weekly study target was ${weeklyTarget} hours. Across ${e.forecast.weeks} fully observed seven-day windows, study averaged ${e.forecast.expected} hours and ranged from ${e.forecast.low} to ${e.forecast.high} hours. Use that range when revising the target.`
          : `The recorded weekly target was ${weeklyTarget} hours. At least three complete seven-day study windows are needed to compare it with recent pace.`,
    monthlyStudy: e.months.length
      ? "Recorded study by month: " +
        e.months
          .map(
            (m) =>
              `${m.month}: ${observed(m.studyHours, "hours")} across ${m.studyDays} observations`,
          )
          .join(", ") +
        ". Coverage can vary by month."
      : "There are no monthly study observations in this range.",
    next: "Choose one activity to track consistently, then review how often your plans match your recorded activity.",
    unavailable:
      "The available records do not establish an answer to that question.",
  };
  const { ranked, limited } = e.habitConsistency;
  facts.habits = ranked.length
    ? "Habits ranked by completion share among recorded checks: " +
      ranked
        .map(
          (h) =>
            h.name +
            " (" +
            h.done +
            " done out of " +
            h.recorded +
            " recorded)",
        )
        .join(", ") +
      ". Unlogged days are excluded." +
      (limited ? " The comparison covered up to 60 habits." : "")
    : "A habit needs at least two recorded checks in this period for a consistency comparison.";
  facts.habitMisses = e.habitConsistency.missed.length
    ? "Most frequently missed among recorded checks: " +
      e.habitConsistency.missed
        .map(
          (h) =>
            `${h.name} (${h.recorded - h.done} missed out of ${h.recorded} recorded)`,
        )
        .join(", ") +
      ". Unlogged days are excluded." +
      (limited ? " The comparison covered up to 60 habits." : "")
    : "No habits with at least two recorded checks had a recorded miss in this range.";
  const consistency = s.weekdays
    .filter((d) => d.n >= 2)
    .sort((a, b) => b.positive / b.n - a.positive / a.n || b.n - a.n);
  const dayNames = [
    "Sunday",
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
  ];
  facts.consistency = consistency.length
    ? "Study completion among observed weekdays: " +
      consistency
        .map(
          (day) =>
            `${dayNames[day.weekday]} (${day.positive} of ${day.n} with study)`,
        )
        .join(", ") +
      ". Unlogged days are excluded."
    : "At least two observations for a weekday are needed to compare consistency.";
  const weekdays = s.weekdays
    .filter((d) => d.n >= 2)
    .sort((a, b) => b.meanStudy! - a.meanStudy!);
  facts.weekday = weekdays[0]
    ? `Among weekdays with repeated observations, ${["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][weekdays[0].weekday]} had the highest average study time at ${weekdays[0].meanStudy} hours across ${weekdays[0].n} days.`
    : "No weekday has enough repeated observations for a weekday comparison.";
  const months = e.months
    .filter((m) => m.meanScore !== null)
    .sort((a, b) => b.meanScore! - a.meanScore!);
  facts.month = months[0]
    ? `Among the months observed in this range, ${months[0].month} had the highest mean recorded score at ${months[0].meanScore}, with ${months[0].loggedDays} logged days. Coverage varies by month.`
    : "There are no scored months in this range.";
  for (const [i, p] of e.plans.entries())
    facts["plan" + i] =
      `On ${p.date}, the plan includes ${observed(p.plannedStudyHours, "hours of study")}, ${observed(p.plannedRunKm, "km of running")} and ${observed(p.plannedWorkoutMinutes, "minutes of exercise")}.`;
  return facts;
}
// Stream only complete source identifiers. Provider prose and invented measurements cannot enter saved answers.
export async function* renderSelections(
  stream: AsyncIterable<string>,
  facts: Record<string, string>,
) {
  let buffer = "";
  const used = new Set<string>();
  const select = (raw: string) => {
    const id = raw.trim();
    if (!Object.hasOwn(facts, id) || used.has(id) || used.size >= 7) return "";
    used.add(id);
    return facts[id] + "\n\n";
  };
  for await (const piece of stream) {
    buffer += piece;
    if (buffer.length > 4096) throw Error("Invalid selection");
    let i;
    while ((i = buffer.indexOf("\n")) >= 0) {
      const text = select(buffer.slice(0, i));
      buffer = buffer.slice(i + 1);
      if (text) yield text;
    }
  }
  const tail = select(buffer);
  if (tail) yield tail;
  if (!used.size) throw Error("No supported answer.");
}
