"use client";

import Dialog from "@/components/Dialog";
import type { DailyRoutine, DailyPlan } from "@prisma/client";
import React from "react";
import { X, CheckCircle, ArrowRight, Sparkles, BookOpen, Moon, Activity } from "lucide-react";
import { formatDisplayDate } from "@/lib/dateUtils";
import { getActualStudyHours } from "@/lib/durationUtils";

interface PlanVsActualModalProps {
  isOpen: boolean;
  dateStr: string;
  plan: DailyPlan;
  routine: DailyRoutine | null;
  onClose: () => void;
  onConvertToActual?: (date: string) => void;
  onEditRoutine?: (routine: DailyRoutine) => void;
  onEditPlan?: (plan: DailyPlan) => void;
}

export default function PlanVsActualModal({
  isOpen,
  dateStr,
  plan,
  routine,
  onClose,
  onConvertToActual,
  onEditRoutine,
  onEditPlan,
}: PlanVsActualModalProps) {
  if (!isOpen) return null;

  const formattedDate = formatDisplayDate(dateStr);

  const actualStudy = routine && (routine.studyHours!==null || routine.studyMinutes!==null)
    ? getActualStudyHours(routine)
    : null;
  const plannedStudy = plan?.plannedStudyHours !== undefined && plan?.plannedStudyHours !== null ? Number(plan.plannedStudyHours) : null;

  const actualRun = routine?.runDistanceKm !== undefined && routine?.runDistanceKm !== null ? Number(routine.runDistanceKm) : null;
  const plannedRun = plan?.plannedRunKm !== undefined && plan?.plannedRunKm !== null ? Number(plan.plannedRunKm) : null;

  const actualWorkout = routine?.workoutDurationMinutes !== undefined && routine?.workoutDurationMinutes !== null ? Number(routine.workoutDurationMinutes) : null;
  const plannedWorkout = plan?.plannedWorkoutMinutes !== undefined && plan?.plannedWorkoutMinutes !== null ? Number(plan.plannedWorkoutMinutes) : null;

  const actualSleep = routine?.totalSleepHours !== undefined && routine?.totalSleepHours !== null
    ? Number(routine.totalSleepHours)
    : (routine?.nightSleepHours !== undefined && routine?.nightSleepHours !== null ? Number(routine.nightSleepHours) + (Number(routine.afternoonSleepHours) || 0) : null);
  const plannedSleep = plan?.plannedSleepHours !== undefined && plan?.plannedSleepHours !== null ? Number(plan.plannedSleepHours) : null;

  const calcRatio = (act: number | null, pln: number | null) => {
    if (act === null || pln === null || pln === 0) return null;
    return Math.round((act / pln) * 100);
  };

  const studyRatio = calcRatio(actualStudy, plannedStudy);
  const runRatio = calcRatio(actualRun, plannedRun);
  const workoutRatio = calcRatio(actualWorkout, plannedWorkout);
  const sleepRatio = calcRatio(actualSleep, plannedSleep);

  // Analysis of over/under planning
  const ratios = [studyRatio, runRatio, workoutRatio].filter((r): r is number => r !== null);
  let overUnderSummary = "No comparable targets are available.";
  let overUnderType = "balanced";

  if (ratios.length > 0) {
    const avgRatio = ratios.reduce((a, b) => a + b, 0) / ratios.length;
    if (avgRatio < 75) {
      overUnderSummary = `Over-planned day: You achieved ${Math.round(avgRatio)}% of planned targets. Consider setting slightly smaller, more attainable daily goals to maintain momentum.`;
      overUnderType = "overplanned";
    } else if (avgRatio > 115) {
      overUnderSummary = `Exceeded expectations! You achieved ${Math.round(avgRatio)}% of planned targets. You have high capacity for this day.`;
      overUnderType = "underplanned";
    } else {
      overUnderSummary = `Well calibrated! You achieved ${Math.round(avgRatio)}% of planned targets with realistic planning.`;
      overUnderType = "balanced";
    }
  }

  return (
    <Dialog title="Plan versus actual" onClose={onClose}>
      <div className="relative w-full max-w-xl bg-zinc-900 border border-zinc-800 rounded-3xl shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-zinc-800 bg-zinc-950/60">
          <div>
            <div className="flex items-center space-x-2">
              <span className="px-2 py-0.5 text-[11px] font-semibold bg-indigo-500/20 text-indigo-400 rounded-md border border-indigo-500/30">
                Plan vs Actual
              </span>
              <span className="text-xs text-zinc-400">{formattedDate}</span>
            </div>
            <h2 className="text-lg font-bold text-white mt-1">Daily Target Comparison</h2>
          </div>
          <button
            onClick={onClose} aria-label="Close dialog"
            className="p-2 text-zinc-400 hover:text-white rounded-lg hover:bg-zinc-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-5 max-h-[70vh] overflow-y-auto">
          {/* Over/Under Planning Alert */}
          {ratios.length > 0 && (
            <div
              className={`p-4 rounded-2xl border text-xs leading-relaxed flex items-start space-x-3 ${
                overUnderType === "overplanned"
                  ? "bg-amber-500/10 border-amber-500/30 text-amber-300"
                  : overUnderType === "underplanned"
                  ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-300"
                  : "bg-indigo-500/10 border-indigo-500/30 text-indigo-300"
              }`}
            >
              <Sparkles className="w-4 h-4 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">{overUnderSummary}</p>
              </div>
            </div>
          )}

          {/* Metric Comparison Cards */}
          <div className="space-y-3">
            {/* Study */}
            <div className="p-4 bg-zinc-950/40 border border-zinc-800 rounded-2xl">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center space-x-2 text-sm font-semibold text-indigo-400">
                  <BookOpen className="w-4 h-4" />
                  <span>Study</span>
                </div>
                {studyRatio !== null && (
                  <span
                    className={`text-xs font-bold px-2 py-0.5 rounded-md ${
                      studyRatio >= 100
                        ? "bg-emerald-500/20 text-emerald-400"
                        : studyRatio >= 70
                        ? "bg-amber-500/20 text-amber-400"
                        : "bg-rose-500/20 text-rose-400"
                    }`}
                  >
                    {studyRatio}%
                  </span>
                )}
              </div>
              <div className="flex items-center justify-between text-xs text-zinc-300">
                <div>
                  <span className="text-zinc-500">Planned: </span>
                  <span className="font-medium text-white">{plannedStudy !== null ? `${plannedStudy} hrs` : "None set"}</span>
                </div>
                <ArrowRight className="w-3.5 h-3.5 text-zinc-600" />
                <div>
                  <span className="text-zinc-500">Actual: </span>
                  <span className="font-medium text-white">{actualStudy !== null ? `${actualStudy.toFixed(1)} hrs` : "No data"}</span>
                </div>
              </div>
              {plannedStudy !== null && actualStudy !== null && (
                <div className="w-full bg-zinc-800 h-2 rounded-full mt-3 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${studyRatio && studyRatio >= 100 ? "bg-emerald-500" : "bg-indigo-500"}`}
                    style={{ width: `${Math.min(studyRatio || 0, 100)}%` }}
                  />
                </div>
              )}
            </div>

            {/* Running */}
            <div className="p-4 bg-zinc-950/40 border border-zinc-800 rounded-2xl">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center space-x-2 text-sm font-semibold text-emerald-400">
                  <Activity className="w-4 h-4" />
                  <span>Running Distance</span>
                </div>
                {runRatio !== null && (
                  <span
                    className={`text-xs font-bold px-2 py-0.5 rounded-md ${
                      runRatio >= 100
                        ? "bg-emerald-500/20 text-emerald-400"
                        : runRatio >= 70
                        ? "bg-amber-500/20 text-amber-400"
                        : "bg-rose-500/20 text-rose-400"
                    }`}
                  >
                    {runRatio}%
                  </span>
                )}
              </div>
              <div className="flex items-center justify-between text-xs text-zinc-300">
                <div>
                  <span className="text-zinc-500">Planned: </span>
                  <span className="font-medium text-white">{plannedRun !== null ? `${plannedRun} km` : "None set"}</span>
                </div>
                <ArrowRight className="w-3.5 h-3.5 text-zinc-600" />
                <div>
                  <span className="text-zinc-500">Actual: </span>
                  <span className="font-medium text-white">{actualRun !== null ? `${actualRun} km` : "No data"}</span>
                </div>
              </div>
              {plannedRun !== null && actualRun !== null && (
                <div className="w-full bg-zinc-800 h-2 rounded-full mt-3 overflow-hidden">
                  <div
                    className="h-full bg-emerald-500 rounded-full"
                    style={{ width: `${Math.min(runRatio || 0, 100)}%` }}
                  />
                </div>
              )}
            </div>

            {/* Workout */}
            <div className="p-4 bg-zinc-950/40 border border-zinc-800 rounded-2xl">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center space-x-2 text-sm font-semibold text-teal-400">
                  <Activity className="w-4 h-4" />
                  <span>Workout Duration</span>
                </div>
                {workoutRatio !== null && (
                  <span
                    className={`text-xs font-bold px-2 py-0.5 rounded-md ${
                      workoutRatio >= 100
                        ? "bg-emerald-500/20 text-emerald-400"
                        : workoutRatio >= 70
                        ? "bg-amber-500/20 text-amber-400"
                        : "bg-rose-500/20 text-rose-400"
                    }`}
                  >
                    {workoutRatio}%
                  </span>
                )}
              </div>
              <div className="flex items-center justify-between text-xs text-zinc-300">
                <div>
                  <span className="text-zinc-500">Planned: </span>
                  <span className="font-medium text-white">{plannedWorkout !== null ? `${plannedWorkout} min` : "None set"}</span>
                </div>
                <ArrowRight className="w-3.5 h-3.5 text-zinc-600" />
                <div>
                  <span className="text-zinc-500">Actual: </span>
                  <span className="font-medium text-white">{actualWorkout !== null ? `${actualWorkout} min` : "No data"}</span>
                </div>
              </div>
              {plannedWorkout !== null && actualWorkout !== null && (
                <div className="w-full bg-zinc-800 h-2 rounded-full mt-3 overflow-hidden">
                  <div
                    className="h-full bg-teal-500 rounded-full"
                    style={{ width: `${Math.min(workoutRatio || 0, 100)}%` }}
                  />
                </div>
              )}
            </div>

            {/* Sleep */}
            <div className="p-4 bg-zinc-950/40 border border-zinc-800 rounded-2xl">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center space-x-2 text-sm font-semibold text-purple-400">
                  <Moon className="w-4 h-4" />
                  <span>Sleep</span>
                </div>
                {sleepRatio !== null && (
                  <span
                    className={`text-xs font-bold px-2 py-0.5 rounded-md ${
                      sleepRatio >= 90 && sleepRatio <= 115
                        ? "bg-emerald-500/20 text-emerald-400"
                        : "bg-amber-500/20 text-amber-400"
                    }`}
                  >
                    {sleepRatio}%
                  </span>
                )}
              </div>
              <div className="flex items-center justify-between text-xs text-zinc-300">
                <div>
                  <span className="text-zinc-500">Target: </span>
                  <span className="font-medium text-white">{plannedSleep !== null ? `${plannedSleep} hrs` : "8.0 hrs"}</span>
                </div>
                <ArrowRight className="w-3.5 h-3.5 text-zinc-600" />
                <div>
                  <span className="text-zinc-500">Actual: </span>
                  <span className="font-medium text-white">{actualSleep !== null ? `${actualSleep.toFixed(1)} hrs` : "No data"}</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Footer actions */}
        <div className="flex items-center justify-between px-6 py-4 border-t border-zinc-800 bg-zinc-950/60">
          <div className="flex space-x-2">
            {plan && onEditPlan && (
              <button
                onClick={() => {
                  onClose();
                  onEditPlan(plan);
                }}
                className="px-3 py-1.5 text-xs text-zinc-300 bg-zinc-800 hover:bg-zinc-700 rounded-xl"
              >
                Edit Plan
              </button>
            )}
            {routine && onEditRoutine && (
              <button
                onClick={() => {
                  onClose();
                  onEditRoutine(routine);
                }}
                className="px-3 py-1.5 text-xs text-zinc-300 bg-zinc-800 hover:bg-zinc-700 rounded-xl"
              >
                Edit Routine
              </button>
            )}
          </div>

          <div className="flex items-center space-x-2">
            {plan && !routine && onConvertToActual && (
              <button
                onClick={() => {
                  onClose();
                  onConvertToActual(dateStr);
                }}
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold rounded-xl shadow-lg shadow-emerald-600/20 transition flex items-center space-x-1.5"
              >
                <CheckCircle className="w-3.5 h-3.5" />
                <span>Convert to Actual Routine</span>
              </button>
            )}
            <button
              onClick={onClose}
              className="px-4 py-2 text-xs text-zinc-400 hover:text-white rounded-xl hover:bg-zinc-800 transition"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </Dialog>
  );
}
