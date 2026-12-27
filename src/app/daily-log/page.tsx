"use client";
import { PageHeader } from "@/components/ui/Workspace";

import { DayNav, useDay } from "@/components/ui/Day";
import Link from "next/link";
import type { DailyRoutine } from "@prisma/client";
import React, { useState, useEffect, useCallback } from "react";
import RoutineModal from "@/components/modals/RoutineModal";
import DeleteConfirmDialog from "@/components/modals/DeleteConfirmDialog";
import { getActualStudyHours } from "@/lib/durationUtils";
import {
  ClipboardList,
  Search,
  Plus,
  Trash2,
  Edit2,
  BookOpen,
  Moon,
  Activity,
  Heart,
} from "lucide-react";

export default function DailyLogPage() {
  const [date, change, hasDate] = useDay(),
    [oneDay, select] = useState(hasDate),
    [message, announce] = useState("");
  const [routines, setRoutines] = useState<DailyRoutine[]>([]);
  const [loading, setLoading] = useState(true);
  const [offset, setOffset] = useState(0),
    [hasMore, setHasMore] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");

  // Modals
  const [isRoutineModalOpen, setIsRoutineModalOpen] = useState(false);
  const [activeRoutineForEdit, setActiveRoutineForEdit] =
    useState<DailyRoutine | null>(null);
  const [activeRoutineForDelete, setActiveRoutineForDelete] =
    useState<DailyRoutine | null>(null);

  const fetchRoutines = useCallback(async () => {
    try {
      setLoading(true);
      const url =
        "/api/routines?" +
        new URLSearchParams({
          status: statusFilter,
          limit: "40",
          offset: String(offset),
          q: searchQuery,
          ...(oneDay ? { startDate: date, endDate: date } : {}),
        });
      const res = await fetch(url);
      if (!res.ok) throw Error();
      {
        const data = await res.json();
        setRoutines(data.routines || []);
        setHasMore(data.hasMore);
      }
    } catch {
      announce("Could not load history. Try again.");
      setRoutines([]);
    } finally {
      setLoading(false);
    }
  }, [statusFilter, offset, searchQuery, date, oneDay]);

  useEffect(() => {
    const initial = window.setTimeout(fetchRoutines, 120);

    const handleUpdate = () => fetchRoutines();
    window.addEventListener("routine_updated", handleUpdate);
    return () => {
      window.clearTimeout(initial);
      window.removeEventListener("routine_updated", handleUpdate);
    };
  }, [fetchRoutines]);

  const handleDelete = async () => {
    if (!activeRoutineForDelete) return;
    try {
      const res = await fetch(`/api/routines/${activeRoutineForDelete.id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw Error();
      {
        announce("Routine removed.");
        fetchRoutines();
      }
    } catch {
      announce("Could not delete this record.");
    }
  };

  // Filter routines by search query
  const filteredRoutines = routines.filter((r) => {
    if (!searchQuery) return true;
    const query = searchQuery.toLowerCase();
    const subject = (r.studySubject || "").toLowerCase();
    const notes = (r.notes || "").toLowerCase();
    const hobby = (r.hobbyType || "").toLowerCase();
    const workout = (r.workoutType || "").toLowerCase();
    const date = r.date.toLowerCase();
    return (
      subject.includes(query) ||
      notes.includes(query) ||
      hobby.includes(query) ||
      workout.includes(query) ||
      date.includes(query)
    );
  });

  return (
    <div className="work daily-log">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <PageHeader
            title="Activity log"
            context={<span className="os-kicker">My Day</span>}
          />
        </div>

        <button
          onClick={() => {
            setActiveRoutineForEdit(null);
            setIsRoutineModalOpen(true);
          }}
          className="flex items-center space-x-2 px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold rounded-xl shadow-lg shadow-indigo-600/20 transition cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Add daily routine</span>
        </button>
      </div>

      <DayNav
        date={date}
        label="Log date"
        change={(d) => {
          change(d);
          select(true);
          setOffset(0);
        }}
      />
      <div className="actions">
        <div className="tabs">
          <button
            aria-pressed={!oneDay}
            onClick={() => {
              select(false);
              setOffset(0);
            }}
          >
            All records
          </button>
          <button
            aria-pressed={oneDay}
            onClick={() => {
              select(true);
              setOffset(0);
            }}
          >
            {date}
          </button>
        </div>
        <Link className="os-text-link" href={"/calendar?date=" + date}>
          Review day →
        </Link>
      </div>
      {message && <p role="status">{message}</p>}
      <div className="p-4 os-surface-card flex flex-col sm:flex-row gap-3 items-center justify-between">
        {/* Search */}
        <div className="relative w-full sm:w-80">
          <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-zinc-500">
            <Search className="w-4 h-4" />
          </div>
          <input
            type="text"
            aria-label="Search activity history"
            placeholder="Search activities…"
            value={searchQuery}
            onChange={(e) => {
              setOffset(0);
              setSearchQuery(e.target.value);
            }}
            className="w-full pl-10 pr-4 py-2 bg-zinc-800/80 border border-zinc-700/80 rounded-xl text-white text-xs sm:text-sm focus:outline-hidden focus:border-indigo-500"
          />
        </div>

        {/* Status Pills */}
        <div className="status-options actions">
          {["ALL", "COMPLETED", "PARTIALLY_COMPLETED", "MISSED"].map((st) => (
            <button
              key={st}
              aria-pressed={statusFilter === st}
              onClick={() => {
                setOffset(0);
                setStatusFilter(st);
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-medium transition cursor-pointer shrink-0 ${
                statusFilter === st
                  ? "bg-indigo-600 text-white shadow-md shadow-indigo-600/20"
                  : "bg-zinc-800/60 text-zinc-400 hover:text-white hover:bg-zinc-800"
              }`}
            >
              {st === "ALL"
                ? "Any status"
                : st === "PARTIALLY_COMPLETED"
                  ? "Partial"
                  : st === "MISSED"
                    ? "Missed"
                    : "Completed"}
            </button>
          ))}
        </div>
      </div>

      {/* Routine Log Table / Cards */}
      <div className="os-surface-card overflow-hidden shadow-2xl">
        {loading ? (
          <div className="py-16 text-center text-zinc-500 text-sm animate-pulse">
            Loading routine records...
          </div>
        ) : filteredRoutines.length === 0 ? (
          <div className="py-16 text-center space-y-3">
            <ClipboardList className="w-10 h-10 text-zinc-600 mx-auto" />
            <p className="text-zinc-300 text-sm font-medium">
              No routine records found
            </p>
            <p className="text-xs text-zinc-500 max-w-sm mx-auto">
              {searchQuery
                ? "No entries match your search criteria."
                : "Start logging your daily routines to see your permanent history here."}
            </p>
            <button
              onClick={() => setIsRoutineModalOpen(true)}
              className="mt-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold rounded-xl"
            >
              Log First Routine
            </button>
          </div>
        ) : (
          <div className="divide-y divide-zinc-800/80">
            {filteredRoutines.map((r) => {
              const actualStudy = getActualStudyHours(r);
              const actualSleep =
                r.totalSleepHours ??
                (r.nightSleepHours || 0) + (r.afternoonSleepHours || 0);

              return (
                <div
                  key={r.id}
                  className="p-4 sm:p-5 hover:bg-zinc-800/30 transition flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4"
                >
                  {/* Left info */}
                  <div className="flex items-start space-x-4">
                    <div className="p-3 bg-zinc-950 border border-zinc-800 rounded-2xl text-center shrink-0 min-w-[70px]">
                      <span className="block text-xs font-medium text-zinc-500 uppercase">
                        {r.dayOfWeek ? r.dayOfWeek.slice(0, 3) : "Day"}
                      </span>
                      <span className="block text-lg font-bold text-white tracking-tight">
                        {r.date.split("-")[2]}
                      </span>
                      <span className="block text-xs text-zinc-400">
                        {new Date(`${r.date}T00:00:00`).toLocaleDateString(
                          "en-US",
                          { month: "short" },
                        )}
                      </span>
                    </div>

                    <div className="space-y-1.5">
                      <div className="actions">
                        <span className="text-sm font-bold text-white">
                          {r.date}
                        </span>
                        <span
                          className={`text-xs font-bold px-2 py-0.5 rounded-md ${
                            r.status === "COMPLETED"
                              ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"
                              : r.status === "PARTIALLY_COMPLETED"
                                ? "bg-amber-500/10 text-amber-400 border border-amber-500/20"
                                : "bg-rose-500/10 text-rose-400 border border-rose-500/20"
                          }`}
                        >
                          {r.status.toLowerCase().replaceAll("_", " ")}
                        </span>
                        {r.dailyScore !== null && (
                          <span className="text-xs font-mono font-semibold text-indigo-400">
                            Score: {r.dailyScore}/100
                          </span>
                        )}
                      </div>

                      {/* Badges / Metrics */}
                      <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-300">
                        {(r.studyHours != null || r.studyMinutes != null) && (
                          <span className="flex items-center space-x-1 px-2 py-0.5 rounded-md bg-indigo-950/40 text-indigo-300 border border-indigo-800/40">
                            <BookOpen className="w-3 h-3" />
                            <span>{actualStudy.toFixed(1)}h study</span>
                            {r.studySubject && (
                              <span className="text-zinc-500">
                                ({r.studySubject})
                              </span>
                            )}
                          </span>
                        )}

                        {(r.totalSleepHours != null ||
                          r.nightSleepHours != null ||
                          r.afternoonSleepHours != null) && (
                          <span className="flex items-center space-x-1 px-2 py-0.5 rounded-md bg-purple-950/40 text-purple-300 border border-purple-800/40">
                            <Moon className="w-3 h-3" />
                            <span>{actualSleep.toFixed(1)}h sleep</span>
                          </span>
                        )}

                        {r.runDistanceKm != null && (
                          <span className="flex items-center space-x-1 px-2 py-0.5 rounded-md bg-emerald-950/40 text-emerald-300 border border-emerald-800/40">
                            <Activity className="w-3 h-3" />
                            <span>{r.runDistanceKm} km run</span>
                          </span>
                        )}

                        {r.workoutDurationMinutes != null && (
                          <span className="flex items-center space-x-1 px-2 py-0.5 rounded-md bg-teal-950/40 text-teal-300 border border-teal-800/40">
                            <Activity className="w-3 h-3" />
                            <span>
                              {r.workoutDurationMinutes} min{" "}
                              {r.workoutType || "workout"}
                            </span>
                          </span>
                        )}

                        {r.hobbyCompleted && (
                          <span className="flex items-center space-x-1 px-2 py-0.5 rounded-md bg-amber-950/40 text-amber-300 border border-amber-800/40">
                            <Heart className="w-3 h-3" />
                            <span>
                              Hobby {r.hobbyType ? `(${r.hobbyType})` : "✓"}
                            </span>
                          </span>
                        )}
                      </div>

                      {r.notes && (
                        <details>
                          <summary>Notes</summary>
                          <p>{r.notes}</p>
                        </details>
                      )}
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center space-x-2 self-end lg:self-center">
                    <button
                      onClick={() => {
                        setActiveRoutineForEdit(r);
                        setIsRoutineModalOpen(true);
                      }}
                      className="p-2 text-zinc-400 hover:text-white hover:bg-zinc-800 rounded-xl transition"
                      title="Edit routine"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => setActiveRoutineForDelete(r)}
                      className="p-2 text-zinc-400 hover:text-rose-400 hover:bg-zinc-800 rounded-xl transition"
                      title="Delete routine"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Edit Routine Modal */}
      {(hasMore || offset > 0) && (
        <nav aria-label="History pages" className="actions">
          <button
            className="button"
            disabled={!offset || loading}
            onClick={() => setOffset((n) => Math.max(0, n - 40))}
          >
            Previous
          </button>
          <span>Page {offset / 40 + 1}</span>
          <button
            className="button"
            disabled={!hasMore || loading}
            onClick={() => setOffset((n) => n + 40)}
          >
            Next
          </button>
        </nav>
      )}
      <RoutineModal
        isOpen={isRoutineModalOpen}
        onClose={() => {
          setIsRoutineModalOpen(false);
          setActiveRoutineForEdit(null);
        }}
        initialData={activeRoutineForEdit}
        initialDate={activeRoutineForEdit?.date ?? date}
        onSaved={() => {
          announce("Routine saved.");
          void fetchRoutines();
        }}
      />

      {/* Delete Confirmation Dialog */}
      {activeRoutineForDelete && (
        <DeleteConfirmDialog
          isOpen={Boolean(activeRoutineForDelete)}
          dateStr={activeRoutineForDelete.date}
          itemType="routine"
          onConfirm={handleDelete}
          onClose={() => setActiveRoutineForDelete(null)}
        />
      )}
    </div>
  );
}
