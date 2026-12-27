"use client";
import { ActivityReview } from "@/components/ui/ActivityReview";
import { ForecastPanel } from "@/components/ui/Forecast";
import { DataReadiness } from "@/components/ui/DataReadiness";
import { daysBetween } from "@/lib/dayView";
import { DataTable } from "@/components/ui/Series";
import { PageHeader } from "@/components/ui/Workspace";

import Link from "next/link";
import PatternReport from "@/components/PatternReport";
import type { AnalyticsData } from "@/lib/contracts";
import { getLocalDateString } from "@/lib/dateUtils";
import React, { useState, useEffect, useCallback } from "react";
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  AreaChart,
  Area,
} from "recharts";
import { BookOpen, Activity, Sparkles } from "lucide-react";

export default function AnalyticsPage() {
  const [range, setRange] = useState("30d");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [custom, setCustom] = useState<{ start: string; end: string } | null>(
    null,
  );
  const [retry, setRetry] = useState(0);
  const [chartType, setChartType] = useState<
    "study" | "sleep" | "exercise" | "score"
  >("study");

  const fetchAnalytics = useCallback(
    async (signal: AbortSignal) => {
      if (range === "custom" && !custom) {
        setLoading(false);
        return;
      }
      try {
        setLoading(true);
        setError("");
        const params = new URLSearchParams({
          today: getLocalDateString(),
          range,
        });
        if (range === "custom" && custom) {
          params.set("startDate", custom.start);
          params.set("endDate", custom.end);
        }
        const res = await fetch("/api/analytics/longterm?" + params, {
          signal,
        });
        const json = await res.json();
        if (!res.ok) throw new Error(json.error ?? "Could not load analytics.");
        if (!signal.aborted) setData(json);
      } catch (error) {
        if (!signal.aborted)
          setError(
            error instanceof Error
              ? error.message
              : "Could not load analytics.",
          );
      } finally {
        if (!signal.aborted) setLoading(false);
      }
    },
    [range, custom],
  );

  useEffect(() => {
    const controller = new AbortController();
    const initial = window.setTimeout(
      () => void fetchAnalytics(controller.signal),
      0,
    );
    return () => {
      window.clearTimeout(initial);
      controller.abort();
    };
  }, [fetchAnalytics, retry]);

  const totals = data?.totals;
  const chartData = React.useMemo(() => {
    if (!data) return [];
    const records = new Map(data.chartData.map((d) => [d.date, d]));
    return daysBetween(data.startDate, data.endDate).map(
      (date) =>
        records.get(date) ?? {
          date,
          studyHours: null,
          sleepHours: null,
          dailyScore: null,
          runDistanceKm: null,
          workoutMinutes: null,
        },
    );
  }, [data]);
  const monthlyTrends = data?.monthlyTrends || [];
  const chartHasData = chartData.some((point) => {
    if (chartType === "study") return point.studyHours !== null;
    if (chartType === "sleep") return point.sleepHours !== null;
    if (chartType === "score") return point.dailyScore !== null;
    return point.runDistanceKm !== null || point.workoutMinutes !== null;
  });

  return (
    <div className="work analytics">
      {/* Header & Range Filter Controls */}
      <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
        <div>
          <PageHeader
            title="Intelligence Hub"
            context={<span className="os-kicker">Activity and patterns</span>}
          />
        </div>

        {/* Range Buttons */}
        <div className="flex flex-wrap items-center gap-2 bg-zinc-900 border border-zinc-800 p-1 rounded-2xl">
          {[
            { label: "7 Days", val: "7d" },
            { label: "30 Days", val: "30d" },
            { label: "3 Months", val: "3m" },
            { label: "6 Months", val: "6m" },
            { label: "1 Year", val: "1y" },
            { label: "Custom", val: "custom" },
          ].map((item) => (
            <button
              key={item.val}
              aria-pressed={range === item.val}
              onClick={() => {
                setRange(item.val);
                setError("");
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-medium transition cursor-pointer ${
                range === item.val
                  ? "bg-indigo-600 text-white shadow-md shadow-indigo-600/20 font-semibold"
                  : "text-zinc-400 hover:text-white hover:bg-zinc-800"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Custom Date Pickers */}
      {range === "custom" && (
        <div className="p-4 os-surface-card flex flex-wrap items-center gap-4">
          <div className="flex items-center space-x-2">
            <label htmlFor="analytics-start" className="text-xs text-zinc-400">
              Start date
            </label>
            <input
              id="analytics-start"
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="px-3 py-1.5 bg-zinc-800 border border-zinc-700 rounded-xl text-white text-xs"
            />
          </div>
          <div className="flex items-center space-x-2">
            <label htmlFor="analytics-end" className="text-xs text-zinc-400">
              End date
            </label>
            <input
              id="analytics-end"
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="px-3 py-1.5 bg-zinc-800 border border-zinc-700 rounded-xl text-white text-xs"
            />
          </div>
          <button
            disabled={!startDate || !endDate}
            onClick={() => setCustom({ start: startDate, end: endDate })}
            className="px-4 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold rounded-xl"
          >
            Apply Range
          </button>
        </div>
      )}

      <DataReadiness />
      <ForecastPanel />
      {error ? (
        <p className="notice actions" role="alert">
          {error}
          <button
            className="button"
            onClick={() => setRetry((version) => version + 1)}
          >
            Retry
          </button>
        </p>
      ) : range === "custom" && !custom ? (
        <p className="notice">
          Choose the start and end dates to see this period.
        </p>
      ) : loading ||
        data?.range !== range ||
        (range === "custom" &&
          (data?.startDate !== custom?.start ||
            data?.endDate !== custom?.end)) ? (
        <div className="py-20 text-center text-zinc-500 text-sm animate-pulse">
          Aggregating long-term trend data and computing charts...
        </div>
      ) : (
        <>
          <div className="report-nav">
            <span>
              {data?.startDate} — {data?.endDate}
            </span>
            <span>
              {data?.patterns.summary.loggedDays === 1
                ? "1 day logged"
                : data?.patterns.summary.loggedDays + " days logged"}
            </span>
            <Link href="/habits">Habit history →</Link>
            <Link href="/goals">Goal progress →</Link>
            <Link href="/focus">Focus sessions →</Link>
          </div>
          <div className="analytics-metrics grid grid-cols-2 sm:grid-cols-4 gap-4">
            {/* Study Total & Growth */}
            <div className="p-5 os-surface-card space-y-1">
              <div className="flex items-center justify-between text-indigo-400 text-xs font-medium">
                <span>Total Study Hours</span>
                <BookOpen className="w-4 h-4" />
              </div>
              <p className="text-2xl font-bold text-white tracking-tight">
                {totals?.studyHours ?? "—"}{" "}
                <span className="text-xs font-normal text-zinc-400">hrs</span>
              </p>
              <div className="flex items-center space-x-1.5 pt-1 text-xs">
                {totals?.studyGrowthRate !== null &&
                totals?.studyGrowthRate !== undefined ? (
                  <span
                    className={`font-semibold ${
                      totals.studyGrowthRate >= 0
                        ? "text-emerald-400"
                        : "text-rose-400"
                    }`}
                  >
                    Daily average change:{" "}
                    {totals.studyGrowthRate > 0
                      ? `+${totals.studyGrowthRate}%`
                      : `${totals.studyGrowthRate}%`}
                  </span>
                ) : (
                  <span className="text-zinc-500">
                    {totals?.avgStudyHours != null
                      ? `Avg ${totals.avgStudyHours} h per observed day`
                      : "No study observations"}
                  </span>
                )}
              </div>
            </div>

            {/* Total Running */}
            <div className="p-5 os-surface-card space-y-1">
              <div className="flex items-center justify-between text-emerald-400 text-xs font-medium">
                <span>Total Running</span>
                <Activity className="w-4 h-4" />
              </div>
              <p className="text-2xl font-bold text-white tracking-tight">
                {totals?.runDistanceKm ?? "—"}{" "}
                <span className="text-xs font-normal text-zinc-400">km</span>
              </p>
              <p className="text-xs text-zinc-500 pt-1">
                {totals?.runDistanceKm == null
                  ? "No running records"
                  : totals.runDays === 1
                    ? "1 day with a run"
                    : (totals.runDays ?? 0) + " days with runs"}
              </p>
            </div>

            {/* Total Workout */}
            <div className="p-5 os-surface-card space-y-1">
              <div className="flex items-center justify-between text-teal-400 text-xs font-medium">
                <span>Total Workout</span>
                <Activity className="w-4 h-4" />
              </div>
              <p className="text-2xl font-bold text-white tracking-tight">
                {totals?.workoutMinutes ?? "—"}{" "}
                <span className="text-xs font-normal text-zinc-400">min</span>
              </p>
              <p className="text-xs text-zinc-500 pt-1">
                {totals?.workoutMinutes == null
                  ? "No workout records"
                  : totals.workoutDays === 1
                    ? "1 workout day"
                    : (totals.workoutDays ?? 0) + " workout days"}
              </p>
            </div>

            {/* Average Sleep & Routine Score */}
            <div className="p-5 os-surface-card space-y-1">
              <div className="flex items-center justify-between text-purple-400 text-xs font-medium">
                <span>Avg Sleep & Score</span>
                <Sparkles className="w-4 h-4" />
              </div>
              <p className="text-2xl font-bold text-white tracking-tight">
                {totals?.avgSleep != null
                  ? `${totals.avgSleep} hrs`
                  : "No data"}
              </p>
              <p className="text-xs text-indigo-400 font-semibold pt-1">
                Avg Score:{" "}
                {totals?.avgScore != null ? `${totals.avgScore}/100` : "—"}
              </p>
            </div>
          </div>

          {/* Interactive Trend Chart */}
          <div className="os-surface-card p-6 space-y-6 shadow-2xl">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h3 className="text-lg font-bold text-white">
                  Activity Time Series
                </h3>
                <p className="text-xs text-zinc-400">
                  {chartType === "exercise"
                    ? "Running (left, km) · Workout (right, min)"
                    : chartType === "score"
                      ? "Daily score · points"
                      : "Recorded " + chartType + " · hours"}
                </p>
              </div>

              {/* Chart Metric Selector */}
              <div className="flex flex-wrap items-center gap-1 bg-zinc-950 p-1 rounded-xl border border-zinc-800">
                <button
                  aria-pressed={chartType === "study"}
                  onClick={() => setChartType("study")}
                  className={`px-3 py-1 text-xs font-medium rounded-lg transition ${
                    chartType === "study"
                      ? "bg-indigo-600 text-white shadow-xs"
                      : "text-zinc-400 hover:text-white"
                  }`}
                >
                  Study (hrs)
                </button>
                <button
                  aria-pressed={chartType === "sleep"}
                  onClick={() => setChartType("sleep")}
                  className={`px-3 py-1 text-xs font-medium rounded-lg transition ${
                    chartType === "sleep"
                      ? "bg-purple-600 text-white shadow-xs"
                      : "text-zinc-400 hover:text-white"
                  }`}
                >
                  Sleep (hrs)
                </button>
                <button
                  aria-pressed={chartType === "exercise"}
                  onClick={() => setChartType("exercise")}
                  className={`px-3 py-1 text-xs font-medium rounded-lg transition ${
                    chartType === "exercise"
                      ? "bg-emerald-600 text-white shadow-xs"
                      : "text-zinc-400 hover:text-white"
                  }`}
                >
                  Exercise
                </button>
                <button
                  aria-pressed={chartType === "score"}
                  onClick={() => setChartType("score")}
                  className={`px-3 py-1 text-xs font-medium rounded-lg transition ${
                    chartType === "score"
                      ? "bg-amber-600 text-white shadow-xs"
                      : "text-zinc-400 hover:text-white"
                  }`}
                >
                  Score (/100)
                </button>
              </div>
            </div>

            {/* Chart Area */}
            <div
              className="h-72 w-full chart-view"
              role="group"
              aria-label={chartType + " history"}
            >
              {!chartHasData ? (
                <div className="h-full flex items-center justify-center text-xs text-zinc-500">
                  No measurements for this metric in the selected period.
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  {chartType === "study" ? (
                    <AreaChart data={chartData}>
                      <defs>
                        <linearGradient
                          id="studyGrad"
                          x1="0"
                          y1="0"
                          x2="0"
                          y2="1"
                        >
                          <stop
                            offset="5%"
                            stopColor="var(--os-primary)"
                            stopOpacity={0.4}
                          />
                          <stop
                            offset="95%"
                            stopColor="var(--os-primary)"
                            stopOpacity={0}
                          />
                        </linearGradient>
                      </defs>
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke="var(--line)"
                      />
                      <XAxis
                        dataKey="date"
                        stroke="var(--muted)"
                        fontSize={11}
                      />
                      <YAxis
                        width={44}
                        stroke="var(--muted)"
                        fontSize={11}
                        unit="h"
                      />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: "var(--surface)",
                          borderColor: "var(--line)",
                          color: "var(--ink)",
                          borderRadius: "12px",
                        }}
                        labelStyle={{ color: "var(--ink)", fontWeight: "bold" }}
                      />
                      <Area
                        type="monotone"
                        dataKey="studyHours"
                        isAnimationActive={false}
                        dot={{ r: 2, fill: "var(--os-primary)" }}
                        name="Study Hours"
                        stroke="var(--os-primary)"
                        strokeWidth={2}
                        fillOpacity={1}
                        fill="url(#studyGrad)"
                      />
                    </AreaChart>
                  ) : chartType === "sleep" ? (
                    <LineChart data={chartData}>
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke="var(--line)"
                      />
                      <XAxis
                        dataKey="date"
                        stroke="var(--muted)"
                        fontSize={11}
                      />
                      <YAxis
                        width={44}
                        stroke="var(--muted)"
                        fontSize={11}
                        domain={[0, 14]}
                        unit="h"
                      />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: "var(--surface)",
                          borderColor: "var(--line)",
                          color: "var(--ink)",
                          borderRadius: "12px",
                        }}
                      />
                      <Line
                        type="monotone"
                        dataKey="sleepHours"
                        isAnimationActive={false}
                        name="Sleep Duration"
                        stroke="var(--os-intel)"
                        strokeWidth={2.5}
                        dot={{ r: 3, fill: "var(--os-intel)" }}
                      />
                    </LineChart>
                  ) : chartType === "exercise" ? (
                    <BarChart data={chartData}>
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke="var(--line)"
                      />
                      <XAxis
                        dataKey="date"
                        stroke="var(--muted)"
                        fontSize={11}
                      />
                      <YAxis
                        width={44}
                        yAxisId="distance"
                        stroke="var(--muted)"
                        fontSize={11}
                        unit=" km"
                      />
                      <YAxis
                        width={44}
                        yAxisId="duration"
                        stroke="var(--muted)"
                        fontSize={11}
                        orientation="right"
                        unit=" min"
                      />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: "var(--surface)",
                          borderColor: "var(--line)",
                          color: "var(--ink)",
                          borderRadius: "12px",
                        }}
                      />
                      <Bar
                        yAxisId="distance"
                        isAnimationActive={false}
                        dataKey="runDistanceKm"
                        name="Run (km)"
                        fill="var(--os-primary)"
                        radius={[4, 4, 0, 0]}
                      />
                      <Bar
                        yAxisId="duration"
                        isAnimationActive={false}
                        dataKey="workoutMinutes"
                        name="Workout (min)"
                        fill="var(--os-intel)"
                        radius={[4, 4, 0, 0]}
                      />
                    </BarChart>
                  ) : (
                    <AreaChart data={chartData}>
                      <defs>
                        <linearGradient
                          id="scoreGrad"
                          x1="0"
                          y1="0"
                          x2="0"
                          y2="1"
                        >
                          <stop
                            offset="5%"
                            stopColor="var(--os-warning)"
                            stopOpacity={0.4}
                          />
                          <stop
                            offset="95%"
                            stopColor="var(--os-warning)"
                            stopOpacity={0}
                          />
                        </linearGradient>
                      </defs>
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke="var(--line)"
                      />
                      <XAxis
                        dataKey="date"
                        stroke="var(--muted)"
                        fontSize={11}
                      />
                      <YAxis
                        width={44}
                        stroke="var(--muted)"
                        fontSize={11}
                        domain={[0, 100]}
                      />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: "var(--surface)",
                          borderColor: "var(--line)",
                          color: "var(--ink)",
                          borderRadius: "12px",
                        }}
                      />
                      <Area
                        type="monotone"
                        isAnimationActive={false}
                        dataKey="dailyScore"
                        name="Daily Score"
                        stroke="var(--os-warning)"
                        strokeWidth={2}
                        fillOpacity={1}
                        fill="url(#scoreGrad)"
                      />
                    </AreaChart>
                  )}
                </ResponsiveContainer>
              )}
            </div>
            <details>
              <summary>Daily values and units</summary>
              <DataTable
                caption="Recorded values · gaps are unlogged"
                headers={[
                  "Date",
                  "Study (h)",
                  "Sleep (h)",
                  "Run (km)",
                  "Workout (min)",
                  "Score",
                ]}
                rows={chartData.map((d) => [
                  d.date,
                  d.studyHours ?? "—",
                  d.sleepHours ?? "—",
                  d.runDistanceKm ?? "—",
                  d.workoutMinutes ?? "—",
                  d.dailyScore ?? "—",
                ])}
              />
            </details>
          </div>

          {data && (
            <ActivityReview
              key={data.startDate + data.endDate}
              start={data.startDate}
              end={data.endDate}
            />
          )}
          {data && <PatternReport data={data.patterns} />}
          {monthlyTrends.length > 0 && (
            <div className="os-surface-card overflow-hidden shadow-2xl p-6 space-y-4">
              <div>
                <h3 className="text-lg font-bold text-white">
                  Monthly Habit Evolution
                </h3>
                <p className="text-xs text-zinc-400">
                  Month-by-month totals and averages to measure long-term
                  compound growth
                </p>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-zinc-800 text-xs font-semibold text-zinc-400 uppercase tracking-wider">
                      <th className="pb-3">Month</th>
                      <th className="pb-3">Logged Days</th>
                      <th className="pb-3">Study Total</th>
                      <th className="pb-3">Running Total</th>
                      <th className="pb-3">Workout Total</th>
                      <th className="pb-3">Avg Sleep</th>
                      <th className="pb-3">Avg Routine Score</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-800/60">
                    {monthlyTrends.map((m) => (
                      <tr
                        key={m.monthKey}
                        className="hover:bg-zinc-800/30 transition"
                      >
                        <td className="py-3 font-semibold text-white text-xs sm:text-sm">
                          {m.monthName}
                        </td>
                        <td className="py-3 text-zinc-300 text-xs">
                          {m.loggedDays} days
                        </td>
                        <td className="py-3 text-indigo-400 font-bold text-xs sm:text-sm">
                          {m.studyHours != null ? `${m.studyHours} hrs` : "—"}
                        </td>
                        <td className="py-3 text-emerald-400 font-bold text-xs sm:text-sm">
                          {m.runDistanceKm != null
                            ? `${m.runDistanceKm} km`
                            : "—"}
                        </td>
                        <td className="py-3 text-teal-400 font-bold text-xs sm:text-sm">
                          {m.workoutMinutes != null
                            ? `${m.workoutMinutes} min`
                            : "—"}
                        </td>
                        <td className="py-3 text-purple-400 text-xs sm:text-sm">
                          {m.avgSleep != null ? `${m.avgSleep} hrs` : "N/A"}
                        </td>
                        <td className="py-3 font-mono font-bold text-white text-xs sm:text-sm">
                          {m.avgScore != null ? `${m.avgScore}/100` : "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
