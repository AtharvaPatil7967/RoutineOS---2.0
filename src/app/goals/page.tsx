"use client";
import LearningStudio from "./Studio";
import Image from "next/image";
import Dialog from "@/components/Dialog";
import Link from "next/link";
import { PageHeader, Progress } from "@/components/ui/Workspace";

import type { DashboardData } from "@/lib/contracts";
import { getLocalDateString } from "@/lib/dateUtils";
type GoalRow = DashboardData["goalsProgress"][number];
import React, { useState, useEffect, useCallback } from "react";
import {
  Target,
  Plus,
  CheckCircle2,
  Edit2,
  BookOpen,
  Moon,
  Activity,
  Heart,
  Save,
  X,
  AlertCircle,
} from "lucide-react";

export default function GoalsPage() {
  const [dashboardData, setDashboardData] = useState<DashboardData | null>(
    null,
  );
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);

  // Edit Goal Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [goalType, setGoalType] = useState("STUDY_HOURS");
  const [goalPeriod, setGoalPeriod] = useState("WEEKLY");
  const [targetValue, setTargetValue] = useState("28");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchGoalsAndDashboard = useCallback(async () => {
    try {
      setLoading(true);
      setLoadError(false);
      const dashRes = await fetch(
        "/api/dashboard?today=" + getLocalDateString(),
      );
      if (!dashRes.ok) throw new Error();
      setDashboardData(await dashRes.json());
    } catch {
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const initial = window.setTimeout(fetchGoalsAndDashboard, 0);
    return () => window.clearTimeout(initial);
  }, [fetchGoalsAndDashboard]);

  const handleOpenEdit = (goal?: GoalRow) => {
    if (goal) {
      setGoalType(goal.type);
      setGoalPeriod(goal.period);
      setTargetValue(String(goal.targetValue));
    } else {
      setGoalType("STUDY_HOURS");
      setGoalPeriod("WEEKLY");
      setTargetValue("28");
    }
    setError(null);
    setIsModalOpen(true);
  };

  const handleSaveGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setError(null);

    try {
      const val = parseFloat(targetValue);
      if (isNaN(val) || val < 0) {
        throw new Error("Target value must be a non-negative number.");
      }

      const res = await fetch("/api/goals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: goalType,
          period: goalPeriod,
          targetValue: val,
          today: getLocalDateString(),
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update goal");

      setIsModalOpen(false);
      fetchGoalsAndDashboard();
    } catch (err: unknown) {
      setError(
        (err instanceof Error ? err.message : "") || "Something went wrong.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const [filter, choose] = useState("All");
  const goalsProgress = dashboardData?.goalsProgress || [];

  return (
    <div className="work goals">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <PageHeader
            title="Goals and Growth"
            context={<span className="os-kicker">Targets</span>}
          />
        </div>

        <button
          onClick={() => handleOpenEdit()}
          className="flex items-center space-x-2 px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold rounded-xl shadow-lg shadow-indigo-600/20 transition cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Set / Edit Goal</span>
        </button>
      </div>

      <LearningStudio/>
      {loadError && (
        <div className="notice actions" role="alert">
          Could not load goals.{" "}
          <button className="button" onClick={fetchGoalsAndDashboard}>
            Retry
          </button>
        </div>
      )}
      <div className="report-nav">
        <div className="tabs">
          {["All", "Active", "Reached"].map((label) => (
            <button
              key={label}
              aria-pressed={filter === label}
              onClick={() => choose(label)}
            >
              {label} ·{" "}
              {
                goalsProgress.filter(
                  (g) =>
                    label === "All" || g.isAchieved === (label === "Reached"),
                ).length
              }
            </button>
          ))}
        </div>
        <div className="actions">
          <Link href="/weekly-analysis">Weekly history →</Link>
          <Link href="/monthly-review">Monthly history →</Link>
        </div>
      </div>
      {!loading &&
        goalsProgress.length > 0 &&
        !goalsProgress.some(
          (g) => filter === "All" || g.isAchieved === (filter === "Reached"),
        ) && <p role="status">No goals in this view.</p>}
      {loading ? (
        <div className="py-20 text-center text-zinc-500 text-sm animate-pulse">
          Loading goal benchmarks and weekly progress...
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {goalsProgress.length === 0 && !loadError ? (
            <div className="col-span-full py-16 text-center space-y-3 os-surface-card p-8">
              <Image
                className="mx-auto"
                unoptimized
                src="/aurora/achievement.webp"
                alt=""
                width={110}
                height={110}
              />
              <p className="text-zinc-300 text-sm font-medium">
                No routine goals set yet
              </p>
              <p className="text-xs text-zinc-500 max-w-sm mx-auto">
                Set targets for daily study, weekly running distance, workouts,
                and sleep to unlock real-time achievement tracking.
              </p>
              <button
                onClick={() => handleOpenEdit()}
                className="mt-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold rounded-xl"
              >
                Set First Goal
              </button>
            </div>
          ) : (
            goalsProgress
              .filter(
                (g) =>
                  filter === "All" || g.isAchieved === (filter === "Reached"),
              )
              .map((g) => {
                const getIcon = () => {
                  if (g.type === "STUDY_HOURS")
                    return <BookOpen className="w-5 h-5 text-indigo-400" />;
                  if (g.type === "SLEEP_HOURS")
                    return <Moon className="w-5 h-5 text-purple-400" />;
                  if (g.type === "RUN_KM")
                    return <Activity className="w-5 h-5 text-emerald-400" />;
                  if (g.type === "WORKOUT_MINUTES")
                    return <Activity className="w-5 h-5 text-teal-400" />;
                  return <Heart className="w-5 h-5 text-rose-400" />;
                };

                return (
                  <div
                    key={g.id}
                    className="os-surface-card p-6 flex flex-col justify-between space-y-5 hover:border-zinc-700 transition"
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-2.5">
                          <div className="p-2 bg-zinc-950 border border-zinc-800 rounded-xl">
                            {getIcon()}
                          </div>
                          <div>
                            <span className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                              {g.period} Target
                            </span>
                            <h3 className="text-sm font-bold text-white capitalize">
                              {g.type.toLowerCase().replace(/_/g, " ")}
                            </h3>
                          </div>
                        </div>

                        <button
                          onClick={() => handleOpenEdit(g)}
                          className="p-1.5 text-zinc-400 hover:text-white hover:bg-zinc-800 rounded-lg transition"
                          title="Edit Target"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="pt-2">
                        <div className="flex items-baseline justify-between">
                          <div className="flex items-baseline space-x-1.5">
                            <span className="text-3xl font-black text-white">
                              {g.currentValue}
                            </span>
                            <span className="text-sm text-zinc-400">
                              / {g.targetValue} {g.unit}
                            </span>
                          </div>
                          <span
                            className={`text-xs font-bold px-2 py-0.5 rounded-md ${
                              g.isAchieved
                                ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/30"
                                : "bg-zinc-800 text-zinc-300"
                            }`}
                          >
                            {g.percentage}% {g.isAchieved && "✓"}
                          </span>
                        </div>

                        {/* Progress Bar */}
                        <Progress
                          label={g.type + " " + g.period}
                          percent={g.percentage}
                        />
                      </div>
                    </div>

                    {g.projection && (
                      <p className="text-xs text-zinc-400">
                        At your average pace across {g.projection.observations}{" "}
                        recorded days, you would reach {g.projection.amount}{" "}
                        {g.unit} by {g.projection.end}.
                      </p>
                    )}
                    <div className="pt-3 border-t border-zinc-800/80 flex items-center justify-between text-xs text-zinc-400">
                      <span>Status</span>
                      {g.isAchieved ? (
                        <span className="text-emerald-400 font-semibold flex items-center space-x-1">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span className="au-award">Target Achieved!</span>
                        </span>
                      ) : (
                        <span className="text-zinc-400">
                          {Math.max(
                            0,
                            Math.round((g.targetValue - g.currentValue) * 10) /
                              10,
                          )}{" "}
                          {g.unit} remaining
                        </span>
                      )}
                    </div>
                  </div>
                );
              })
          )}
        </div>
      )}

      {/* Goal Edit / Create Modal */}
      {isModalOpen && (
        <Dialog
          title="Configure Goal"
          className="goal-editor"
          onClose={() => {
            if (!isSubmitting) setIsModalOpen(false);
          }}
        >
          <div className="relative w-full max-w-md bg-zinc-900 border border-zinc-800 rounded-3xl p-6 shadow-2xl animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between pb-4 border-b border-zinc-800">
              <div className="flex items-center space-x-2.5">
                <div className="p-2 bg-indigo-500/10 text-indigo-400 rounded-xl border border-indigo-500/20">
                  <Target className="w-5 h-5" />
                </div>
                <h3 className="text-lg font-bold text-white">Configure Goal</h3>
              </div>
              <button
                aria-label="Close goal editor"
                onClick={() => setIsModalOpen(false)}
                className="p-2 text-zinc-400 hover:text-white rounded-lg hover:bg-zinc-800"
              >
                <X className="w-5 h-5" aria-label="Close goal editor" />
              </button>
            </div>

            <form onSubmit={handleSaveGoal} className="space-y-4 pt-4">
              {error && (
                <div className="flex items-center space-x-2 p-3 bg-rose-500/10 border border-rose-500/25 rounded-xl text-rose-400 text-xs">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span role="alert">{error}</span>
                </div>
              )}

              <div>
                <label
                  htmlFor="goals-field-1"
                  className="block text-xs font-medium text-zinc-400 mb-1"
                >
                  Goal Metric
                </label>
                <select
                  id="goals-field-1"
                  value={goalType}
                  onChange={(e) => setGoalType(e.target.value)}
                  className="w-full px-3 py-2 bg-zinc-800 border border-zinc-700 rounded-xl text-white text-sm"
                >
                  <option value="STUDY_HOURS">Study Hours</option>
                  <option value="RUN_KM">Running Distance (km)</option>
                  <option value="WORKOUT_MINUTES">
                    Workout Duration (minutes)
                  </option>
                  <option value="SLEEP_HOURS">Sleep Hours</option>
                  <option value="HOBBY_DAYS">Hobby Days</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="goals-field-2"
                  className="block text-xs font-medium text-zinc-400 mb-1"
                >
                  Period
                </label>
                <select
                  id="goals-field-2"
                  value={goalPeriod}
                  onChange={(e) => setGoalPeriod(e.target.value)}
                  className="w-full px-3 py-2 bg-zinc-800 border border-zinc-700 rounded-xl text-white text-sm"
                >
                  <option value="WEEKLY">Weekly</option>
                  <option value="DAILY">Daily</option>
                  <option value="MONTHLY">Monthly</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="goals-field-3"
                  className="block text-xs font-medium text-zinc-400 mb-1"
                >
                  Target Value
                </label>
                <input
                  id="goals-field-3"
                  type="number"
                  step="any"
                  required
                  min="0"
                  value={targetValue}
                  onChange={(e) => setTargetValue(e.target.value)}
                  placeholder="e.g. 28"
                  className="w-full px-3 py-2 bg-zinc-800 border border-zinc-700 rounded-xl text-white text-sm"
                />
              </div>

              <div className="flex items-center justify-end space-x-3 pt-4 border-t border-zinc-800">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 text-xs text-zinc-400 hover:text-white rounded-xl hover:bg-zinc-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="flex items-center space-x-1.5 px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold rounded-xl transition"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{isSubmitting ? "Saving..." : "Save Goal"}</span>
                </button>
              </div>
            </form>
          </div>
        </Dialog>
      )}
    </div>
  );
}
