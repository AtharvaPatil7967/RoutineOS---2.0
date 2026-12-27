"use client";
import {StrategyReview} from "@/components/life/StrategyReview";
import { PageHeader } from "@/components/ui/Workspace";

import { DataTable } from "@/components/ui/Series";
import GoalProgress from "@/components/GoalProgress";
import type { goalsWithProgress } from "@/lib/goalHistory";
import Link from "next/link";
import type { WeeklyAnalysisReport } from "@/lib/analytics";
import type { NaturalLanguageInsights } from "@/lib/insights";
import { getLocalDateString } from "@/lib/dateUtils";
import React, { useState, useEffect, useCallback } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Sparkles,
  TrendingUp,
  TrendingDown,
  BookOpen,
  Moon,
  Activity,
  Heart,
  CheckCircle,
  AlertCircle,
  RefreshCw,
} from "lucide-react";

export default function WeeklyAnalysisPage() {
  const [offsetWeeks, setOffsetWeeks] = useState(0); // 0 = current week, -1 = last week
  const [reportData, setReportData] = useState<WeeklyAnalysisReport | null>(
    null,
  );
  const [insights, setInsights] = useState<NaturalLanguageInsights | null>(
    null,
  );
  const [loading, setLoading] = useState(true);
  const [goals, setGoals] = useState<ReturnType<typeof goalsWithProgress>>([]);
  const [error, setError] = useState("");
  const [refreshVersion, setRefreshVersion] = useState(0);

  const fetchWeeklyReport = useCallback(
    async (signal: AbortSignal) => {
      try {
        setLoading(true);
        setError("");
        const url = `/api/analytics/weekly?today=${getLocalDateString()}&offsetWeeks=${offsetWeeks}`;
        const response = await fetch(url, { signal });
        if (!response.ok) throw Error();
        const data = await response.json();
        if (signal.aborted) return;
        setReportData(data.report);
        setInsights(data.insights);
        setGoals(data.goals);
      } catch {
        if (!signal.aborted) setError("Could not load this week.");
      } finally {
        if (!signal.aborted) setLoading(false);
      }
    },
    [offsetWeeks],
  );

  useEffect(() => {
    const controller = new AbortController();
    const initial = window.setTimeout(
      () => void fetchWeeklyReport(controller.signal),
      0,
    );
    return () => {
      window.clearTimeout(initial);
      controller.abort();
    };
  }, [fetchWeeklyReport, refreshVersion]);

  const currentWeek = reportData?.currentWeek;
  function observed(
    week: WeeklyAnalysisReport["previousWeek"] | undefined,
    metric: string,
  ) {
    if (!week?.loggedDaysCount) return false;
    if (metric.includes("Study"))
      return week.dailyBreakdowns.some((d) => d.actualStudy !== null);
    if (metric.includes("Running"))
      return week.dailyBreakdowns.some((d) => d.actualRun !== null);
    if (metric.includes("Workout"))
      return week.dailyBreakdowns.some((d) => d.actualWorkout !== null);
    if (metric.includes("Sleep")) return week.sleep.loggedDays > 0;
    return true;
  }
  const comparisons =
    reportData?.comparisons.map((c) => {
      const a = observed(currentWeek, c.name),
        b = observed(reportData.previousWeek, c.name);
      return a && b
        ? c
        : {
            ...c,
            current: a ? c.current : null,
            previous: b ? c.previous : null,
            percentChange: null,
            trend: "no-data",
          };
    }) ?? [];
  const scoreBreakdown = reportData?.scoreBreakdown;
  const overallScore = reportData?.overallScore || 0;

  return (
    <div className="work weekly-analysis">
      {/* Top Header & Week Selector */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <PageHeader
            title="Weekly review"
            context={<span className="os-kicker">Reports</span>}
          />
        </div>

        <div className="flex items-center space-x-3">
          <div className="flex items-center bg-zinc-900 border border-zinc-800 rounded-xl p-1">
            <button
              onClick={() => setOffsetWeeks((prev) => prev - 1)}
              className="p-2 text-zinc-400 hover:text-white hover:bg-zinc-800 rounded-lg transition"
              title="Previous Week"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-3 py-1 text-xs sm:text-sm font-semibold text-white">
              {currentWeek
                ? `${new Date(`${currentWeek.weekStart}T00:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric" })} - ${new Date(`${currentWeek.weekEnd}T00:00:00`).toLocaleDateString("en-US", { month: "short", day: "numeric" })}`
                : "Loading week..."}
            </span>
            <button
              onClick={() => setOffsetWeeks((prev) => Math.min(prev + 1, 0))}
              disabled={offsetWeeks === 0}
              className="p-2 text-zinc-400 hover:text-white hover:bg-zinc-800 rounded-lg transition disabled:opacity-30"
              title="Next Week"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {offsetWeeks !== 0 && (
            <button
              onClick={() => setOffsetWeeks(0)}
              className="px-3 py-2 bg-zinc-900 hover:bg-zinc-800 text-xs font-medium text-zinc-300 rounded-xl border border-zinc-800 transition"
            >
              Current Week
            </button>
          )}
        </div>
      </div>
      {currentWeek&&<StrategyReview span="week" anchor={currentWeek.weekStart}/>}
      <div className="report-nav">
        <span>
          {currentWeek
            ? currentWeek.weekStart +
              " · " +
              currentWeek.loggedDaysCount +
              " of 7 days logged"
            : "Preparing review…"}
        </span>
        <Link href="/monthly-review">Open monthly review →</Link>
      </div>
      {error ? (
        <p className="notice actions" role="alert">
          {error}
          <button
            className="button"
            onClick={() => setRefreshVersion((v) => v + 1)}
          >
            Retry
          </button>
        </p>
      ) : loading ? (
        <div className="py-20 text-center text-zinc-500 text-sm animate-pulse">
          Computing weekly analytics and statistics...
        </div>
      ) : (
        <>
          {!currentWeek?.loggedDaysCount && (
            <p className="notice">
              No routines logged this week.{" "}
              <Link className="os-text-link" href="/daily-log">
                Open activity log →
              </Link>
            </p>
          )}
          <GoalProgress title="Weekly goals" goals={goals} />
          {currentWeek && (
            <details className="panel">
              <summary>Daily breakdown · planned and recorded</summary>
              <DataTable
                caption="Study time and activities · — means unlogged"
                headers={[
                  "Day",
                  "Plan (h)",
                  "Study (h)",
                  "Sleep (h)",
                  "Run (km)",
                  "Workout (min)",
                ]}
                rows={currentWeek.dailyBreakdowns.map((d) => [
                  d.date,
                  d.plannedStudy ?? "—",
                  d.actualStudy ?? "—",
                  d.actualSleep ?? "—",
                  d.actualRun ?? "—",
                  d.actualWorkout ?? "—",
                ])}
              />
            </details>
          )}
          {!!currentWeek?.loggedDaysCount && (
            <>
              <div className="panel p-6 sm:p-8">
                <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6 pb-6 border-b border-zinc-800">
                  <div>
                    <div className="flex items-center space-x-2 text-indigo-400 text-xs font-bold uppercase tracking-wider">
                      <Sparkles className="w-4 h-4" />
                      <span>Weekly Routine Score</span>
                    </div>
                    <div className="mt-2 flex items-baseline space-x-3">
                      <span className="text-5xl sm:text-6xl font-black text-white tracking-tight">
                        {currentWeek?.loggedDaysCount ? overallScore : "—"}
                      </span>
                      <span className="text-xl text-zinc-400 font-medium">
                        / 100
                      </span>
                    </div>
                    <p className="text-xs text-zinc-400 mt-1 max-w-md">
                      Transparent multi-dimensional scoring calculated based on
                      your configured targets for study, sleep, exercise, hobby,
                      and logging consistency.
                    </p>
                  </div>

                  {/* Score Breakdown Bars */}
                  {!!currentWeek?.loggedDaysCount && scoreBreakdown && (
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 w-full md:w-auto">
                      <div className="p-3 bg-zinc-950/50 border border-zinc-800 rounded-2xl text-center">
                        <span className="text-[11px] text-zinc-400">Study</span>
                        <p className="text-base font-bold text-white mt-0.5">
                          {scoreBreakdown.study.earned}/
                          {scoreBreakdown.study.max}
                        </p>
                      </div>
                      <div className="p-3 bg-zinc-950/50 border border-zinc-800 rounded-2xl text-center">
                        <span className="text-[11px] text-zinc-400">Sleep</span>
                        <p className="text-base font-bold text-white mt-0.5">
                          {scoreBreakdown.sleep.earned}/
                          {scoreBreakdown.sleep.max}
                        </p>
                      </div>
                      <div className="p-3 bg-zinc-950/50 border border-zinc-800 rounded-2xl text-center">
                        <span className="text-[11px] text-zinc-400">
                          Exercise
                        </span>
                        <p className="text-base font-bold text-white mt-0.5">
                          {scoreBreakdown.exercise.earned}/
                          {scoreBreakdown.exercise.max}
                        </p>
                      </div>
                      <div className="p-3 bg-zinc-950/50 border border-zinc-800 rounded-2xl text-center">
                        <span className="text-[11px] text-zinc-400">Hobby</span>
                        <p className="text-base font-bold text-white mt-0.5">
                          {scoreBreakdown.hobby.earned}/
                          {scoreBreakdown.hobby.max}
                        </p>
                      </div>
                      <div className="p-3 bg-zinc-950/50 border border-zinc-800 rounded-2xl text-center col-span-2 sm:col-span-1">
                        <span className="text-[11px] text-zinc-400">
                          Consistency
                        </span>
                        <p className="text-base font-bold text-white mt-0.5">
                          {scoreBreakdown.consistency.earned}/
                          {scoreBreakdown.consistency.max}
                        </p>
                      </div>
                    </div>
                  )}
                </div>

                {/* Natural Language Weekly Analysis */}
                <div className="pt-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-2">
                      <h3 className="text-base font-bold text-white">
                        Automated Weekly Analysis
                      </h3>
                      <span className="px-2 py-0.5 text-xs font-semibold bg-indigo-500/20 text-indigo-400 rounded-md border border-indigo-500/30">
                        {insights?.isAiGenerated
                          ? "AI Generated"
                          : "Deterministic Engine"}
                      </span>
                    </div>
                    <button
                      onClick={() => setRefreshVersion((v) => v + 1)}
                      className="flex items-center space-x-1.5 text-xs text-indigo-400 hover:text-indigo-300 font-medium transition cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Refresh</span>
                    </button>
                  </div>

                  <Link
                    className="button"
                    href={
                      "/assistant?q=" +
                      encodeURIComponent(
                        "Review my week from " +
                          currentWeek?.weekStart +
                          " to " +
                          currentWeek?.weekEnd,
                      )
                    }
                  >
                    Discuss this week with AI →
                  </Link>
                  {/* Overall Assessment */}
                  <div className="p-4 bg-zinc-950/60 border border-zinc-800/80 rounded-2xl">
                    <p className="text-sm font-medium text-zinc-200 leading-relaxed">
                      {insights?.overall || "No data recorded for this week."}
                    </p>
                  </div>

                  {/* 3 Columns: What went well, Problems, Recommendations */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {/* Wins */}
                    <div className="p-4 bg-emerald-950/15 border border-emerald-500/20 rounded-2xl space-y-2">
                      <div className="flex items-center space-x-2 text-emerald-400 text-xs font-bold uppercase tracking-wider">
                        <CheckCircle className="w-4 h-4" />
                        <span>What Went Well</span>
                      </div>
                      <ul className="space-y-1.5 text-xs text-zinc-300">
                        {insights?.whatWentWell?.map(
                          (item: string, idx: number) => (
                            <li
                              key={idx}
                              className="flex items-start space-x-2"
                            >
                              <span className="text-emerald-400 font-bold">
                                •
                              </span>
                              <span>{item}</span>
                            </li>
                          ),
                        )}
                      </ul>
                    </div>

                    {/* Problems */}
                    <div className="p-4 bg-rose-950/15 border border-rose-500/20 rounded-2xl space-y-2">
                      <div className="flex items-center space-x-2 text-rose-400 text-xs font-bold uppercase tracking-wider">
                        <AlertCircle className="w-4 h-4" />
                        <span>Areas to Watch</span>
                      </div>
                      <ul className="space-y-1.5 text-xs text-zinc-300">
                        {insights?.problems?.map(
                          (item: string, idx: number) => (
                            <li
                              key={idx}
                              className="flex items-start space-x-2"
                            >
                              <span className="text-rose-400 font-bold">•</span>
                              <span>{item}</span>
                            </li>
                          ),
                        )}
                      </ul>
                    </div>

                    {/* Recommendations */}
                    <div className="p-4 bg-indigo-950/15 border border-indigo-500/20 rounded-2xl space-y-2">
                      <div className="flex items-center space-x-2 text-indigo-400 text-xs font-bold uppercase tracking-wider">
                        <Sparkles className="w-4 h-4" />
                        <span>Actionable Recommendations</span>
                      </div>
                      <ul className="space-y-1.5 text-xs text-zinc-300">
                        {insights?.recommendations?.map(
                          (item: string, idx: number) => (
                            <li
                              key={idx}
                              className="flex items-start space-x-2"
                            >
                              <span className="text-indigo-400 font-bold">
                                •
                              </span>
                              <span>{item}</span>
                            </li>
                          ),
                        )}
                      </ul>
                    </div>
                  </div>
                </div>
              </div>

              {/* Week-over-Week Comparison Table */}
              <div className="os-surface-card overflow-hidden shadow-2xl p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-lg font-bold text-white">
                      Week-over-Week Comparison
                    </h3>
                    <p className="text-xs text-zinc-400">
                      Performance changes compared directly with the previous
                      7-day period
                    </p>
                  </div>
                </div>

                <div
                  className="overflow-x-auto"
                  tabIndex={0}
                  role="region"
                  aria-label="Weekly comparison"
                >
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-zinc-800 text-xs font-semibold text-zinc-400 uppercase tracking-wider">
                        <th className="pb-3">Metric</th>
                        <th className="pb-3">Current Week</th>
                        <th className="pb-3">Previous Week</th>
                        <th className="pb-3">Change (Delta)</th>
                        <th className="pb-3">Trend</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-800/60">
                      {comparisons.map((c) => (
                        <tr
                          key={c.name}
                          className="hover:bg-zinc-800/30 transition"
                        >
                          <td className="py-3.5 font-medium text-white text-xs sm:text-sm">
                            {c.name}
                          </td>
                          <td className="py-3.5 text-zinc-200 font-semibold text-xs sm:text-sm">
                            {c.current !== null
                              ? `${c.current} ${c.unit}`
                              : "No data"}
                          </td>
                          <td className="py-3.5 text-zinc-400 text-xs sm:text-sm">
                            {c.previous !== null
                              ? `${c.previous} ${c.unit}`
                              : "No data"}
                          </td>
                          <td className="py-3.5 text-xs sm:text-sm">
                            {c.percentChange !== null ? (
                              <span
                                className={`font-semibold ${
                                  c.isBetter
                                    ? "text-emerald-400"
                                    : c.trend === "neutral"
                                      ? "text-zinc-400"
                                      : "text-rose-400"
                                }`}
                              >
                                {c.percentChange > 0
                                  ? `+${c.percentChange}%`
                                  : `${c.percentChange}%`}
                              </span>
                            ) : (
                              <span className="text-zinc-600">N/A</span>
                            )}
                          </td>
                          <td className="py-3.5 text-xs">
                            {c.trend === "up" ? (
                              <span className="inline-flex items-center space-x-1 text-emerald-400">
                                <TrendingUp className="w-3.5 h-3.5" />
                                <span>Up</span>
                              </span>
                            ) : c.trend === "down" ? (
                              <span className="inline-flex items-center space-x-1 text-rose-400">
                                <TrendingDown className="w-3.5 h-3.5" />
                                <span>Down</span>
                              </span>
                            ) : (
                              <span className="text-zinc-500">—</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Deep Metric Summaries (Study, Sleep, Running, Workout, Hobby) */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                {/* Study Deep Dive */}
                <div className="p-5 os-surface-card space-y-3">
                  <div className="flex items-center space-x-2 text-indigo-400 text-xs font-semibold uppercase">
                    <BookOpen className="w-4 h-4" />
                    <span>Study Performance</span>
                  </div>
                  <div className="space-y-1 text-xs">
                    <div className="flex justify-between py-1 border-b border-zinc-800">
                      <span className="text-zinc-400">Total Hours</span>
                      <span className="font-semibold text-white">
                        {observed(currentWeek, "Study")
                          ? currentWeek?.study.totalHours
                          : "—"}{" "}
                        hrs
                      </span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-zinc-800">
                      <span className="text-zinc-400">
                        Daily Average (Logged)
                      </span>
                      <span className="font-semibold text-white">
                        {observed(currentWeek, "Study")
                          ? currentWeek?.study.avgHoursPerLoggedDay
                          : "—"}{" "}
                        hrs/day
                      </span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-zinc-800">
                      <span className="text-zinc-400">Best Day</span>
                      <span className="font-semibold text-white">
                        {currentWeek?.study.bestDay
                          ? `${currentWeek?.study.bestDay.hours} hrs (${currentWeek?.study.bestDay.date})`
                          : "N/A"}
                      </span>
                    </div>
                    <div className="flex justify-between py-1">
                      <span className="text-zinc-400">Target Consistency</span>
                      <span className="font-semibold text-emerald-400">
                        {observed(currentWeek, "Study")
                          ? currentWeek?.study.consistencyScore
                          : "—"}
                        %
                      </span>
                    </div>
                  </div>
                </div>

                {/* Sleep Deep Dive */}
                <div className="p-5 os-surface-card space-y-3">
                  <div className="flex items-center space-x-2 text-purple-400 text-xs font-semibold uppercase">
                    <Moon className="w-4 h-4" />
                    <span>Sleep Metrics</span>
                  </div>
                  <div className="space-y-1 text-xs">
                    <div className="flex justify-between py-1 border-b border-zinc-800">
                      <span className="text-zinc-400">Average Sleep</span>
                      <span className="font-semibold text-white">
                        {currentWeek?.sleep.avgHours != null
                          ? `${currentWeek.sleep.avgHours} hrs`
                          : "No data"}
                      </span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-zinc-800">
                      <span className="text-zinc-400">Min Sleep</span>
                      <span className="font-semibold text-white">
                        {currentWeek?.sleep.minHours != null
                          ? `${currentWeek.sleep.minHours} hrs`
                          : "No data"}
                      </span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-zinc-800">
                      <span className="text-zinc-400">Max Sleep</span>
                      <span className="font-semibold text-white">
                        {currentWeek?.sleep.maxHours != null
                          ? `${currentWeek.sleep.maxHours} hrs`
                          : "No data"}
                      </span>
                    </div>
                    <div className="flex justify-between py-1">
                      <span className="text-zinc-400">Variation (Std Dev)</span>
                      <span className="font-semibold text-zinc-300">
                        {currentWeek?.sleep.variationHours != null
                          ? `±${currentWeek.sleep.variationHours} hrs`
                          : "N/A"}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Running Deep Dive */}
                <div className="p-5 os-surface-card space-y-3">
                  <div className="flex items-center space-x-2 text-emerald-400 text-xs font-semibold uppercase">
                    <Activity className="w-4 h-4" />
                    <span>Running Breakdown</span>
                  </div>
                  <div className="space-y-1 text-xs">
                    <div className="flex justify-between py-1 border-b border-zinc-800">
                      <span className="text-zinc-400">Total Distance</span>
                      <span className="font-semibold text-white">
                        {observed(currentWeek, "Running")
                          ? currentWeek?.running.totalKm
                          : "—"}{" "}
                        km
                      </span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-zinc-800">
                      <span className="text-zinc-400">Running Days</span>
                      <span className="font-semibold text-white">
                        {observed(currentWeek, "Running")
                          ? currentWeek?.running.runningDaysCount
                          : "—"}{" "}
                        days
                      </span>
                    </div>
                    <div className="flex justify-between py-1">
                      <span className="text-zinc-400">Average per Run</span>
                      <span className="font-semibold text-white">
                        {observed(currentWeek, "Running")
                          ? currentWeek?.running.avgKmPerRun
                          : "—"}{" "}
                        km
                      </span>
                    </div>
                  </div>
                </div>

                {/* Workout & Hobby */}
                <div className="p-5 os-surface-card space-y-3">
                  <div className="flex items-center space-x-2 text-amber-400 text-xs font-semibold uppercase">
                    <Heart className="w-4 h-4" />
                    <span>Workout & Hobby</span>
                  </div>
                  <div className="space-y-1 text-xs">
                    <div className="flex justify-between py-1 border-b border-zinc-800">
                      <span className="text-zinc-400">Workout Total</span>
                      <span className="font-semibold text-white">
                        {observed(currentWeek, "Workout")
                          ? currentWeek?.workout.totalMinutes
                          : "—"}{" "}
                        min
                      </span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-zinc-800">
                      <span className="text-zinc-400">Workout Sessions</span>
                      <span className="font-semibold text-white">
                        {observed(currentWeek, "Workout")
                          ? currentWeek?.workout.workoutDaysCount
                          : "—"}{" "}
                        days
                      </span>
                    </div>
                    <div className="flex justify-between py-1">
                      <span className="text-zinc-400">Hobby Days</span>
                      <span className="font-semibold text-white">
                        {observed(currentWeek, "Hobby")
                          ? currentWeek?.hobby.hobbyDaysCount
                          : "—"}{" "}
                        days
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </>
          )}
        </>
      )}{" "}
    </div>
  );
}
