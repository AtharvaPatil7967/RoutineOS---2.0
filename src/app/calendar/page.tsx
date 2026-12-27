"use client";
import Link from "next/link";
import CalendarFiles from "@/components/CalendarFiles"
import Timeline from "@/components/life/Timeline";
import { PageHeader } from "@/components/ui/Workspace";

import type { DailyRoutine, DailyPlan, Habit } from "@prisma/client";
import Dialog from "@/components/Dialog";
import { useSearchParams } from "next/navigation";
import { dateKey, study } from "@/lib/behavior";
import { parseLocalDate } from "@/lib/dateUtils";
import React, { useState, useEffect, useCallback } from "react";
import RoutineModal from "@/components/modals/RoutineModal";
import PlanModal from "@/components/modals/PlanModal";
import DeleteConfirmDialog from "@/components/modals/DeleteConfirmDialog";
import PlanVsActualModal from "@/components/modals/PlanVsActualModal";
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  CalendarPlus,
  Trash2,
  Edit2,
  CheckCircle,
  Clock,
  Sparkles,
} from "lucide-react";
import { getLocalDateString } from "@/lib/dateUtils";

export default function CalendarPage() {
  const query=useSearchParams();
  const requested = dateKey.safeParse(query.get("date"));
  const linkedDate = requested.success ? requested.data : null;
  const [currentDate, setCurrentDate] = useState(() =>
    linkedDate ? parseLocalDate(linkedDate) : new Date(),
  );
  const [issue, setIssue] = useState("");
  const [week, setWeek] = useState(false);
  const [habits, setHabits] = useState<Habit[]>([]);
  const [routines, setRoutines] = useState<DailyRoutine[]>([]);
  const [plans, setPlans] = useState<DailyPlan[]>([]);
  const [loading, setLoading] = useState(true);

  // Selected Day Detail Drawer / Modal
  const [selectedDateStr, setSelectedDateStr] = useState<string | null>(
    query.get("life")==="replay"?null:linkedDate,
  );

  // Action Modals
  const [isRoutineModalOpen, setIsRoutineModalOpen] = useState(false);
  const [isPlanModalOpen, setIsPlanModalOpen] = useState(false);
  const [isPlanVsActualOpen, setIsPlanVsActualOpen] = useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [activeItemForEdit, setActiveItemForEdit] = useState<
    DailyRoutine | DailyPlan | null
  >(null);

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth(); // 0-indexed

  const formatYMD = (d: Date) => getLocalDateString(d);

  const fetchMonthData = useCallback(async () => {
    try {
      setLoading(true);
      const firstDay = new Date(year, month, 1);
      const lastDay = new Date(year, month + 1, 0);

      // Pad slightly to cover grid edge dates
      const startRange = new Date(firstDay);
      startRange.setDate(startRange.getDate() - 7);
      const endRange = new Date(lastDay);
      endRange.setDate(endRange.getDate() + 7);

      const [routinesRes, habitRes, plansRes] = await Promise.all([
        fetch(
          `/api/routines?startDate=${formatYMD(startRange)}&endDate=${formatYMD(endRange)}`,
        ),
        fetch(
          `/api/habits?start=${formatYMD(startRange)}&end=${formatYMD(endRange)}`,
        ),
        fetch(
          `/api/plans?startDate=${formatYMD(startRange)}&endDate=${formatYMD(endRange)}`,
        ),
      ]);

      if (!habitRes.ok || !plansRes.ok || !routinesRes.ok) throw Error();
      setIssue("");
      if (habitRes.ok) setHabits(await habitRes.json());
      if (routinesRes.ok) {
        const data = await routinesRes.json();
        setRoutines(data.routines || []);
      }
      if (plansRes.ok) {
        const data = await plansRes.json();
        setPlans(data.plans || []);
      }
    } catch {
      setIssue("Could not load the calendar. Retry to see this month.");
    } finally {
      setLoading(false);
    }
  }, [year, month]);

  useEffect(() => {
    const initial = window.setTimeout(fetchMonthData, 0);

    const handleUpdate = () => fetchMonthData();
    window.addEventListener("routine_updated", handleUpdate);
    window.addEventListener("plan_updated", handleUpdate);
    return () => {
      window.clearTimeout(initial);
      window.removeEventListener("routine_updated", handleUpdate);
      window.removeEventListener("plan_updated", handleUpdate);
    };
  }, [fetchMonthData]);

  // Build calendar grid days
  const firstDayOfMonth = new Date(year, month, 1);
  const lastDayOfMonth = new Date(year, month + 1, 0);

  // Sunday = 0, Monday = 1 ... Convert to Monday-first week (0 = Mon, 6 = Sun)
  const startDayOfWeek = (firstDayOfMonth.getDay() + 6) % 7;
  const totalDaysInMonth = lastDayOfMonth.getDate();

  const calendarCells = [];

  // Previous month padding days
  const prevMonthLastDay = new Date(year, month, 0).getDate();
  for (let i = startDayOfWeek - 1; i >= 0; i--) {
    const dayNum = prevMonthLastDay - i;
    const d = new Date(year, month - 1, dayNum);
    calendarCells.push({
      date: formatYMD(d),
      dayNumber: dayNum,
      isCurrentMonth: false,
    });
  }

  // Current month days
  for (let d = 1; d <= totalDaysInMonth; d++) {
    const dayDate = new Date(year, month, d);
    calendarCells.push({
      date: formatYMD(dayDate),
      dayNumber: d,
      isCurrentMonth: true,
    });
  }

  // Next month padding days to complete 35 or 42 grid cells
  const remainingCells = 42 - calendarCells.length;
  for (let d = 1; d <= remainingCells; d++) {
    const dayDate = new Date(year, month + 1, d);
    calendarCells.push({
      date: formatYMD(dayDate),
      dayNumber: d,
      isCurrentMonth: false,
    });
  }

  const routineMap = new Map<string, DailyRoutine>();
  routines.forEach((r) => routineMap.set(r.date, r));

  const planMap = new Map<string, DailyPlan>();
  plans.forEach((p) => planMap.set(p.date, p));

  const todayStr = formatYMD(new Date());

  // Currently selected date record
  const selectedRoutine = selectedDateStr
    ? routineMap.get(selectedDateStr)
    : null;
  const selectedPlan = selectedDateStr ? planMap.get(selectedDateStr) : null;

  const handleDeleteRoutine = async () => {
    if (!selectedRoutine) return;
    try {
      const res = await fetch(`/api/routines/${selectedRoutine.id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw Error();
      {
        fetchMonthData();
      }
    } catch {
      setIssue("Could not remove the activity.");
    }
  };

  const handleConvertToActual = async (date: string) => {
    if (
      !confirm("Use this plan’s targets as the actual values for " + date + "?")
    )
      return;
    try {
      const res = await fetch("/api/plans/convert", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ date }),
      });
      if (res.ok) {
        fetchMonthData();
        setSelectedDateStr(date);
      }
    } catch (err) {
      console.error("Convert error:", err);
    }
  };

  return (
    <div className="work calendar">
      {/* Calendar Header & Month Navigation */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <PageHeader
            title="Timeline"
            context={<span className="os-kicker">Plans and records</span>}
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button className="button" onClick={() => setWeek(!week)}>
            {week ? "Month view" : "Week view"}
          </button>
          <div className="flex items-center bg-zinc-900 border border-zinc-800 rounded-xl p-1">
            <button
              onClick={() =>
                setCurrentDate(
                  week
                    ? new Date(year, month, currentDate.getDate() - 7)
                    : new Date(year, month - 1, 1),
                )
              }
              className="p-2 text-zinc-400 hover:text-white hover:bg-zinc-800 rounded-lg transition"
              title={week ? "Previous week" : "Previous month"}
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-4 py-1 text-sm font-semibold text-white">
              {currentDate.toLocaleDateString("en-US", {
                month: "long",
                year: "numeric",
              })}
            </span>
            <button
              onClick={() =>
                setCurrentDate(
                  week
                    ? new Date(year, month, currentDate.getDate() + 7)
                    : new Date(year, month + 1, 1),
                )
              }
              className="p-2 text-zinc-400 hover:text-white hover:bg-zinc-800 rounded-lg transition"
              title={week ? "Next week" : "Next month"}
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <button
            onClick={() => setCurrentDate(new Date())}
            className="px-3 py-2 bg-zinc-900 hover:bg-zinc-800 text-xs font-medium text-zinc-300 rounded-xl border border-zinc-800 transition"
          >
            Today
          </button>
        </div>
      </div>

      <CalendarFiles date={selectedDateStr??formatYMD(currentDate)}/>
      <Timeline selected={selectedDateStr??formatYMD(currentDate)}/>
      <div className="report-nav">
        <label>
          Jump to date{" "}
          <input
            type="date"
            value={formatYMD(currentDate)}
            onChange={(e) => {
              if (e.target.value) {
                setCurrentDate(parseLocalDate(e.target.value));
                setSelectedDateStr(e.target.value);
              }
            }}
          />
        </label>
        <Link href={"/planner?date=" + formatYMD(currentDate)}>
          Open My Day →
        </Link>
      </div>
      {issue && (
        <p role="alert">
          {issue}{" "}
          <button className="button" onClick={fetchMonthData}>
            Retry
          </button>
        </p>
      )}

      {/* Status Legend */}
      <div className="flex flex-wrap items-center gap-3 p-3 os-surface-card text-xs text-zinc-400">
        <span className="font-medium text-zinc-300">Legend:</span>
        <div className="flex items-center space-x-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block" />
          <span>✓ Completed</span>
        </div>
        <div className="flex items-center space-x-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-amber-500 inline-block" />
          <span>⚠ Partial</span>
        </div>
        <div className="flex items-center space-x-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-rose-500 inline-block" />
          <span>✕ Missed</span>
        </div>
        <div className="flex items-center space-x-1.5">
          <span className="w-2.5 h-2.5 rounded-full border-2 border-indigo-400 inline-block" />
          <span>○ Planned / Upcoming</span>
        </div>
        <div className="flex items-center space-x-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-indigo-500 inline-block ring-2 ring-indigo-400/30" />
          <span>● Today</span>
        </div>
      </div>

      {/* Main Grid View */}
      <div className="relative bg-zinc-900 border border-zinc-800 rounded-3xl overflow-hidden shadow-2xl">
        {loading && <small className="au-calendar-loading" role="status">Loading calendar…</small>}
        {/* Days of Week Header */}
        <div className="grid grid-cols-7 border-b border-zinc-800 bg-zinc-950/60 text-center py-3 text-xs font-semibold text-zinc-400 uppercase tracking-wider">
          <span>Mon</span>
          <span>Tue</span>
          <span>Wed</span>
          <span>Thu</span>
          <span>Fri</span>
          <span>Sat</span>
          <span>Sun</span>
        </div>

        {/* Cells */}
        <div className="month-cells grid grid-cols-7 divide-x divide-y divide-zinc-800/80">
          {calendarCells
            .filter(
              (_, i) =>
                !week ||
                Math.floor(i / 7) ===
                  Math.floor((startDayOfWeek + currentDate.getDate() - 1) / 7),
            )
            .map((cell) => {
              const routine = routineMap.get(cell.date);
              const plan = planMap.get(cell.date);
              const isToday = cell.date === todayStr;
              const isSelected = cell.date === selectedDateStr;

              return (
                <button
                  type="button"
                  aria-label={
                    cell.date +
                    " · " +
                    ([
                      routine?.status,
                      plan && "Plan",
                      habits.some(
                        (h) =>
                          !h.paused &&
                          h.startDate <= cell.date &&
                          h.weekdays.includes(
                            parseLocalDate(cell.date).getDay(),
                          ),
                      ) && "Habit due",
                    ]
                      .filter(Boolean)
                      .join(", ") || "No entry")
                  }
                  aria-pressed={isSelected}
                  key={cell.date}
                  onClick={() => {
                    setCurrentDate(parseLocalDate(cell.date));
                    setSelectedDateStr(cell.date);
                  }}
                  className={`min-h-[90px] sm:min-h-[110px] p-2 transition cursor-pointer flex flex-col justify-between ${
                    !cell.isCurrentMonth
                      ? "bg-zinc-950/40 text-zinc-600"
                      : isSelected
                        ? "bg-indigo-950/30 border-2 border-indigo-500"
                        : "hover:bg-zinc-800/40 text-zinc-300"
                  } ${isToday ? "bg-indigo-950/15" : ""}`}
                >
                  {/* Date Number & Status Indicator */}
                  <div className="flex items-center justify-between">
                    <span
                      className={`text-xs font-semibold rounded-lg px-1.5 py-0.5 ${
                        isToday
                          ? "bg-indigo-600 text-white font-bold"
                          : cell.isCurrentMonth
                            ? "text-zinc-200"
                            : "text-zinc-600"
                      }`}
                    >
                      {cell.dayNumber}
                    </span>

                    {/* Status Badge Icon */}
                    {routine ? (
                      routine.status === "COMPLETED" ? (
                        <span
                          className="text-emerald-400 text-xs font-bold"
                          title="Completed"
                        >
                          ✓
                        </span>
                      ) : routine.status === "PARTIALLY_COMPLETED" ? (
                        <span
                          className="text-amber-400 text-xs font-bold"
                          title="Partially Completed"
                        >
                          ⚠
                        </span>
                      ) : (
                        <span
                          className="text-rose-400 text-xs font-bold"
                          title="Missed"
                        >
                          ✕
                        </span>
                      )
                    ) : plan ? (
                      <span
                        className="text-indigo-400 text-xs font-bold"
                        title="Planned"
                      >
                        ○
                      </span>
                    ) : null}
                  </div>

                  {/* Day Mini Metrics */}
                  <div className="space-y-1 mt-1 text-[11px]">
                    {routine ? (
                      <>
                        {study(routine) !== null && (
                          <div className="truncate text-indigo-400/90 font-medium">
                            Study {study(routine)}h
                          </div>
                        )}
                        {routine.runDistanceKm !== null &&
                          Number(routine.runDistanceKm) > 0 && (
                            <div className="truncate text-emerald-400/90 font-medium">
                              Run {routine.runDistanceKm}km
                            </div>
                          )}
                        {routine.dailyScore !== null && (
                          <div className="text-xs text-zinc-500 font-mono">
                            {routine.dailyScore} pts
                          </div>
                        )}
                      </>
                    ) : plan ? (
                      <div className="text-indigo-400/80 text-xs italic truncate">
                        Plan ·{" "}
                        {plan.plannedStudyHours != null
                          ? plan.plannedStudyHours + "h"
                          : "Saved"}
                      </div>
                    ) : null}
                  </div>

                  {habits.some(
                    (h) =>
                      !h.paused &&
                      h.startDate <= cell.date &&
                      h.weekdays.includes(parseLocalDate(cell.date).getDay()),
                  ) && <small>Habit due</small>}
                  {/* Bottom marker bar */}
                  <div className="w-full h-1 rounded-full mt-1 overflow-hidden">
                    {routine ? (
                      <div
                        className={`h-full ${
                          routine.status === "COMPLETED"
                            ? "bg-emerald-500"
                            : routine.status === "PARTIALLY_COMPLETED"
                              ? "bg-amber-500"
                              : "bg-rose-500"
                        }`}
                      />
                    ) : plan ? (
                      <div className="h-full bg-indigo-500/50" />
                    ) : null}
                  </div>
                </button>
              );
            })}
        </div>
      </div>

      {!loading && !issue && (
        <section className="panel stack">
          <h2>{week ? "Week" : "Month"} in order</h2>
          {calendarCells
            .filter((cell, i) =>
              week
                ? Math.floor(i / 7) ===
                  Math.floor((startDayOfWeek + currentDate.getDate() - 1) / 7)
                : cell.isCurrentMonth,
            )
            .filter((c) => planMap.has(c.date) || routineMap.has(c.date))
            .map((c) => (
              <button
                className="dated-row"
                key={c.date}
                onClick={() => {
                  setCurrentDate(parseLocalDate(c.date));
                  setSelectedDateStr(c.date);
                }}
              >
                <time>{c.date}</time>
                <span>{planMap.has(c.date) ? "Plan saved" : "No plan"}</span>
                <strong>
                  {routineMap
                    .get(c.date)
                    ?.status.toLowerCase()
                    .replaceAll("_", " ") ?? "No record"}
                </strong>
              </button>
            ))}
          <p className="no-days">
            No records or plans in this period. Choose a date to begin.
          </p>
        </section>
      )}
      {selectedDateStr && (
        <Dialog
          title="Selected day details"
          onClose={() => setSelectedDateStr(null)}
        >
          <div className="p-6 bg-zinc-900 border border-zinc-800 rounded-3xl space-y-4 animate-in slide-in-from-bottom duration-200 shadow-2xl">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-zinc-800">
              <div>
                <span className="text-xs text-indigo-400 font-semibold uppercase tracking-wider">
                  Selected Day Details
                </span>
                <h3 className="text-xl font-bold text-white mt-0.5">
                  {new Date(`${selectedDateStr}T00:00:00`).toLocaleDateString(
                    "en-US",
                    {
                      weekday: "long",
                      month: "long",
                      day: "numeric",
                      year: "numeric",
                    },
                  )}
                </h3>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  className="button day-close"
                  onClick={() => setSelectedDateStr(null)}
                >
                  Close
                </button>
                <Link
                  className="os-text-link"
                  href={"/planner?date=" + selectedDateStr}
                >
                  Open plan →
                </Link>
                {issue && <p role="alert">{issue}</p>}
                <button
                  onClick={() => {
                    setActiveItemForEdit(selectedRoutine || null);
                    setIsRoutineModalOpen(true);
                  }}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold rounded-xl flex items-center space-x-1.5 transition"
                >
                  {selectedRoutine ? (
                    <Edit2 className="w-3.5 h-3.5" />
                  ) : (
                    <Plus className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {selectedRoutine ? "Edit Routine" : "+ Add Routine"}
                  </span>
                </button>

                {/* Plan Day Button */}
                <button
                  onClick={() => {
                    setActiveItemForEdit(selectedPlan || null);
                    setIsPlanModalOpen(true);
                  }}
                  className="px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-semibold rounded-xl border border-zinc-700 flex items-center space-x-1.5 transition"
                >
                  <CalendarPlus className="w-3.5 h-3.5 text-emerald-400" />
                  <span>{selectedPlan ? "Edit Plan" : "Plan Day"}</span>
                </button>

                {/* Compare Plan vs Actual if both exist */}
                {selectedPlan && selectedRoutine && (
                  <button
                    onClick={() => setIsPlanVsActualOpen(true)}
                    className="px-3.5 py-2 bg-purple-500/10 hover:bg-purple-500/20 text-purple-400 text-xs font-semibold rounded-xl border border-purple-500/30 flex items-center space-x-1.5 transition"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Compare Plan</span>
                  </button>
                )}

                {/* Convert Plan if only plan exists */}
                {selectedPlan && !selectedRoutine && (
                  <button
                    onClick={() => handleConvertToActual(selectedDateStr)}
                    className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold rounded-xl flex items-center space-x-1.5 transition"
                  >
                    <CheckCircle className="w-3.5 h-3.5" />
                    <span>Convert Plan to Routine</span>
                  </button>
                )}

                {/* Delete Routine Button */}
                {selectedRoutine && (
                  <button
                    onClick={() => setIsDeleteDialogOpen(true)}
                    className="p-2 text-zinc-400 hover:text-rose-400 hover:bg-zinc-800 rounded-xl transition"
                    title="Delete Routine"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>

            {/* Details Content */}
            {selectedRoutine ? (
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                <div className="p-3 bg-zinc-950/50 border border-zinc-800/80 rounded-xl">
                  <span className="text-[11px] text-zinc-500">Study</span>
                  <p className="text-base font-bold text-white mt-0.5">
                    {study(selectedRoutine) ?? "—"} hrs
                  </p>
                  <p className="text-[11px] text-zinc-400 truncate">
                    {selectedRoutine.studySubject || "N/A"}
                  </p>
                </div>

                <div className="p-3 bg-zinc-950/50 border border-zinc-800/80 rounded-xl">
                  <span className="text-[11px] text-zinc-500">Sleep</span>
                  <p className="text-base font-bold text-white mt-0.5">
                    {selectedRoutine.totalSleepHours ?? "—"} hrs
                  </p>
                  <p className="text-[11px] text-zinc-400 truncate">
                    {selectedRoutine.bedtime
                      ? `${selectedRoutine.bedtime} - ${selectedRoutine.wakeTime}`
                      : "N/A"}
                  </p>
                </div>

                <div className="p-3 bg-zinc-950/50 border border-zinc-800/80 rounded-xl">
                  <span className="text-[11px] text-zinc-500">Running</span>
                  <p className="text-base font-bold text-white mt-0.5">
                    {selectedRoutine.runDistanceKm ?? "—"} km
                  </p>
                  <p className="text-[11px] text-zinc-400 truncate">
                    {selectedRoutine.runDurationMinutes ?? "—"} mins
                  </p>
                </div>

                <div className="p-3 bg-zinc-950/50 border border-zinc-800/80 rounded-xl">
                  <span className="text-[11px] text-zinc-500">Workout</span>
                  <p className="text-base font-bold text-white mt-0.5">
                    {selectedRoutine.workoutDurationMinutes ?? "—"} min
                  </p>
                  <p className="text-[11px] text-zinc-400 truncate">
                    {selectedRoutine.workoutType || "N/A"}
                  </p>
                </div>

                <div className="p-3 bg-zinc-950/50 border border-zinc-800/80 rounded-xl">
                  <span className="text-[11px] text-zinc-500">
                    Score & Status
                  </span>
                  <p className="text-base font-bold text-white mt-0.5">
                    {selectedRoutine.dailyScore ?? "—"}/100
                  </p>
                  <p className="text-[11px] text-zinc-400 truncate">
                    {selectedRoutine.status}
                  </p>
                </div>

                {selectedRoutine.notes && (
                  <div className="col-span-2 sm:col-span-5 p-3 bg-zinc-950/40 border border-zinc-800/60 rounded-xl text-xs text-zinc-300">
                    <span className="text-zinc-500 mr-2 font-medium">
                      Notes:
                    </span>
                    {selectedRoutine.notes}
                  </div>
                )}
              </div>
            ) : selectedPlan ? (
              <div className="p-4 bg-zinc-950/40 border border-zinc-800/80 rounded-2xl text-xs space-y-2">
                <div className="flex items-center space-x-2 text-indigo-400 font-semibold">
                  <Clock className="w-4 h-4" />
                  <span>Planned targets for this day</span>
                </div>
                <p className="text-zinc-300">
                  Planned Study:{" "}
                  <strong>{selectedPlan.plannedStudyHours ?? "—"} hrs</strong> |
                  Planned Running:{" "}
                  <strong>{selectedPlan.plannedRunKm ?? "—"} km</strong> |
                  Planned Workout:{" "}
                  <strong>
                    {selectedPlan.plannedWorkoutMinutes ?? "—"} min
                  </strong>{" "}
                  | Planned Sleep:{" "}
                  <strong>{selectedPlan.plannedSleepHours ?? "—"} hrs</strong>
                </p>
                {selectedPlan.notes && (
                  <p className="text-zinc-400 italic mt-1">
                    &quot;{selectedPlan.notes}&quot;
                  </p>
                )}
              </div>
            ) : (
              <div className="text-xs text-zinc-500 italic py-2">
                No routine or plan logged for this date. Click &quot;+ Add
                Routine&quot; or &quot;Plan Day&quot; above to record data.
              </div>
            )}
          </div>
        </Dialog>
      )}

      {/* Modals */}
      <RoutineModal
        isOpen={isRoutineModalOpen}
        onClose={() => {
          setIsRoutineModalOpen(false);
          setActiveItemForEdit(null);
        }}
        initialDate={selectedDateStr || undefined}
        initialData={
          activeItemForEdit && "studyHours" in activeItemForEdit
            ? activeItemForEdit
            : null
        }
        onSaved={fetchMonthData}
      />

      <PlanModal
        isOpen={isPlanModalOpen}
        onClose={() => {
          setIsPlanModalOpen(false);
          setActiveItemForEdit(null);
        }}
        initialDate={selectedDateStr || undefined}
        initialData={
          activeItemForEdit && "plannedStudyHours" in activeItemForEdit
            ? activeItemForEdit
            : null
        }
        onSaved={fetchMonthData}
      />

      {selectedPlan && selectedRoutine && selectedDateStr && (
        <PlanVsActualModal
          isOpen={isPlanVsActualOpen}
          dateStr={selectedDateStr}
          plan={selectedPlan}
          routine={selectedRoutine}
          onClose={() => setIsPlanVsActualOpen(false)}
        />
      )}

      {selectedDateStr && (
        <DeleteConfirmDialog
          isOpen={isDeleteDialogOpen}
          dateStr={selectedDateStr}
          onConfirm={handleDeleteRoutine}
          onClose={() => setIsDeleteDialogOpen(false)}
        />
      )}
    </div>
  );
}
