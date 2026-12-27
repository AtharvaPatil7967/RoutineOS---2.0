"use client";

import type { DailyRoutine } from "@prisma/client";
import Dialog from "@/components/Dialog";
import React, { useState } from "react";
import { X, BookOpen, Moon, Activity, Heart, Sparkles, ChevronDown, ChevronUp, Save, AlertCircle } from "lucide-react";
import { getLocalDateString } from "@/lib/dateUtils";
import { calculateSleepDuration, parseStudyDurationInput, formatDurationHoursMinutes, parseExistingStudy } from "@/lib/durationUtils";

interface RoutineModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaved: () => void;
  initialDate?: string;
  initialData?: Partial<DailyRoutine> | null;
}

export default function RoutineModal(props: RoutineModalProps) {
  return props.isOpen ? <Editor {...props}/> : null;
}
function Editor({
  isOpen,
  onClose,
  onSaved,
  initialDate,
  initialData,
}: RoutineModalProps) {
  const getTodayStr = () => getLocalDateString();

  const [date, setDate] = useState(initialData?.date || initialDate || getTodayStr());
  const [status, setStatus] = useState(initialData?.status ?? "COMPLETED");

  const initialCustom = (() => {
    try { return JSON.parse(initialData?.customFields || "{}") || {}; } catch { return {}; }
  })();
  // Study
  const [studyDuration, setStudyDuration] = useState(parseExistingStudy(initialData?.studyMinutes,initialData?.studyHours).durationInput);
  const [studySubject, setStudySubject] = useState(String(initialData?.studySubject ?? ""));
  const [studyNotes, setStudyNotes] = useState(String(initialData?.studyNotes ?? ""));

  // Sleep
  const [bedtime, setBedtime] = useState(String(initialData?.bedtime ?? ""));
  const [wakeTime, setWakeTime] = useState(String(initialData?.wakeTime ?? ""));
  const [nightSleepHours, setNightSleepHours] = useState(String(initialData?.nightSleepHours ?? ""));
  const [afternoonSleepHours, setAfternoonSleepHours] = useState(String(initialData?.afternoonSleepHours ?? ""));

  // Exercise
  const [runDistanceKm, setRunDistanceKm] = useState(String(initialData?.runDistanceKm ?? ""));
  const [runDurationMinutes, setRunDurationMinutes] = useState(String(initialData?.runDurationMinutes ?? ""));
  const [workoutDurationMinutes, setWorkoutDurationMinutes] = useState(String(initialData?.workoutDurationMinutes ?? ""));
  const [workoutType, setWorkoutType] = useState(String(initialData?.workoutType ?? ""));
  const [steps, setSteps] = useState(String(initialData?.steps ?? ""));

  // Hobby
  const [hobbyCompleted, setHobbyCompleted] = useState(initialData?.hobbyCompleted ?? false);
  const [hobbyType, setHobbyType] = useState(String(initialData?.hobbyType ?? ""));
  const [hobbyDurationMinutes, setHobbyDurationMinutes] = useState(String(initialData?.hobbyDurationMinutes ?? ""));
  const [hobbyNotes, setHobbyNotes] = useState(String(initialData?.hobbyNotes ?? ""));

  // Additional / Extensible fields
  const [showCustomFields, setShowCustomFields] = useState(Boolean(initialData?.customFields));
  const [readingPages, setReadingPages] = useState(String(initialCustom.readingPages ?? ""));
  const [meditationMinutes, setMeditationMinutes] = useState(String(initialCustom.meditationMinutes ?? ""));
  const [waterLiters, setWaterLiters] = useState(String(initialCustom.waterLiters ?? ""));
  const [screenTimeHours, setScreenTimeHours] = useState(String(initialCustom.screenTimeHours ?? ""));

  // General notes
  const [notes, setNotes] = useState(String(initialData?.notes ?? ""));

  // UI state
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Live Calculations
  const sleepCalc = bedtime && wakeTime ? calculateSleepDuration(bedtime, wakeTime) : null;
  const isAutoSleep = Boolean(bedtime && wakeTime && sleepCalc?.isValid);

  const studyCalc = parseStudyDurationInput(studyDuration);

  const effectiveNightSleep = isAutoSleep ? String(sleepCalc?.hours) : nightSleepHours;

  // Auto-calculated total sleep
  const calculatedTotalSleep = (
    (parseFloat(effectiveNightSleep) || 0) + (parseFloat(afternoonSleepHours) || 0)
  ).toFixed(2);


  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);

    try {
      // Validate study duration
      if (studyCalc && !studyCalc.isValid) {
        throw new Error(studyCalc.error || "Invalid study duration.");
      }
      // Validate sleep duration
      if (sleepCalc && !sleepCalc.isValid) {
        throw new Error(sleepCalc.error || "Invalid sleep duration.");
      }
      if (!isAutoSleep && nightSleepHours && (parseFloat(effectiveNightSleep) < 0 || parseFloat(effectiveNightSleep) > 24)) {
        throw new Error("Night sleep must be between 0 and 24.");
      }

      const customFieldsObj: Record<string, unknown> = { ...initialCustom };
      for (const key of ["readingPages","meditationMinutes","waterLiters","screenTimeHours"]) delete customFieldsObj[key];
      if (readingPages) customFieldsObj.readingPages = readingPages;
      if (meditationMinutes) customFieldsObj.meditationMinutes = meditationMinutes;
      if (waterLiters) customFieldsObj.waterLiters = waterLiters;
      if (screenTimeHours) customFieldsObj.screenTimeHours = screenTimeHours;

      const finalStudyMinutes = studyCalc && studyCalc.isValid ? studyCalc.totalMinutes : null;
      const finalStudyHours = studyCalc && studyCalc.isValid ? studyCalc.totalHours : null;
      const finalNightSleep = effectiveNightSleep ? parseFloat(effectiveNightSleep) : null;
      const finalTotalSleep = (initialData && finalNightSleep === initialData.nightSleepHours && (afternoonSleepHours === "" ? null : Number(afternoonSleepHours)) === initialData.afternoonSleepHours) ? initialData.totalSleepHours : (effectiveNightSleep !== "" || afternoonSleepHours !== "" ? Number(calculatedTotalSleep) : null);

      const payload = {
        expectedUpdatedAt: initialData?.updatedAt,
        date,
        status,
        studyHours: finalStudyHours,
        studyMinutes: finalStudyMinutes,
        studyDuration: studyDuration || null,
        studySubject: studySubject || null,
        studyNotes: studyNotes || null,
        bedtime: bedtime || null,
        wakeTime: wakeTime || null,
        nightSleepHours: finalNightSleep,
        afternoonSleepHours: afternoonSleepHours ? parseFloat(afternoonSleepHours) : null,
        totalSleepHours: finalTotalSleep,
        runDistanceKm: runDistanceKm ? parseFloat(runDistanceKm) : null,
        runDurationMinutes: runDurationMinutes ? parseInt(runDurationMinutes) : null,
        workoutDurationMinutes: workoutDurationMinutes ? parseInt(workoutDurationMinutes) : null,
        workoutType: workoutType || null,
        steps: steps ? parseInt(steps) : null,
        hobbyCompleted,
        hobbyType: hobbyType || null,
        hobbyDurationMinutes: hobbyDurationMinutes ? parseInt(hobbyDurationMinutes) : null,
        hobbyNotes: hobbyNotes || null,
        customFields: Object.keys(customFieldsObj).length > 0 ? customFieldsObj : null,
        notes: notes || null,
      };

      const res = await fetch("/api/routines", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to save daily routine.");
      }

      onSaved();
      onClose();
    } catch (err: unknown) {
      setError((err instanceof Error ? err.message : "") || "Something went wrong.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog title="Daily routine" onClose={onClose}>
      <div className="relative w-full max-w-2xl bg-zinc-900 border border-zinc-800 rounded-2xl shadow-2xl overflow-hidden my-8 animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-zinc-800 bg-zinc-950/60">
          <div className="flex items-center space-x-3">
            <div className="p-2 bg-indigo-500/10 border border-indigo-500/20 rounded-xl text-indigo-400">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-white">
                {initialData ? "Edit Daily Routine" : "Log Daily Routine"}
              </h2>
              <p className="text-xs text-zinc-400">Open an activity section to record its details.</p>
            </div>
          </div>
          <button
            onClick={onClose} aria-label="Close dialog"
            className="p-2 text-zinc-400 hover:text-white rounded-lg hover:bg-zinc-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-6 max-h-[75vh] overflow-y-auto">
          {error && (
            <div className="flex items-center space-x-2 p-3 bg-rose-500/10 border border-rose-500/30 rounded-xl text-rose-400 text-sm">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Date & Status */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="RoutineModal-date" className="block text-xs font-medium text-zinc-400 mb-1">Date</label>
              <input id="RoutineModal-date"
                type="date"
                disabled={Boolean(initialData?.id)}
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3 py-2 bg-zinc-800/80 border border-zinc-700 rounded-xl text-white text-sm focus:outline-hidden focus:border-indigo-500"
              />
            </div>
            <div>
              <label htmlFor="RoutineModal-status" className="block text-xs font-medium text-zinc-400 mb-1">Status</label>
              <select id="RoutineModal-status"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="w-full px-3 py-2 bg-zinc-800/80 border border-zinc-700 rounded-xl text-white text-sm focus:outline-hidden focus:border-indigo-500"
              >
                <option value="COMPLETED">Completed ✓</option>
                <option value="PARTIALLY_COMPLETED">Partially Completed ⚠</option>
                <option value="MISSED">Missed ✕</option>
              </select>
            </div>
          </div>

          {/* Study Section */}
          <details open className="entry-section p-4 bg-zinc-950/40 border border-zinc-800/80 rounded-xl space-y-3">
            <summary>Study</summary>
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2 text-indigo-400 text-sm font-semibold">
                <BookOpen className="w-4 h-4" />
                <span>Study</span>
              </div>
              {studyCalc && studyCalc.isValid && studyCalc.totalMinutes > 0 && (
                <span className="text-xs text-indigo-300 font-medium bg-indigo-500/10 border border-indigo-500/20 px-2.5 py-0.5 rounded-full">
                  ⚡ Total: {studyCalc.formatted}
                </span>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="RoutineModal-study-duration-e-g-1-30-90-min-3-" className="block text-xs text-zinc-400 mb-1">Study Duration (e.g. 1.30, 90 min, 3)</label>
                <input id="RoutineModal-study-duration-e-g-1-30-90-min-3-"
                  type="text"
                  placeholder="e.g. 1.30, 90 min, 3"
                  value={studyDuration}
                  onChange={(e) => setStudyDuration(e.target.value)}
                  className="w-full px-3 py-2 bg-zinc-800/60 border border-zinc-700 rounded-lg text-white text-sm focus:border-indigo-500"
                />
              </div>
              <div>
                <label htmlFor="RoutineModal-subject-category" className="block text-xs text-zinc-400 mb-1">Subject / Category</label>
                <input id="RoutineModal-subject-category"
                  type="text"
                  placeholder="e.g. DSA, Machine Learning"
                  value={studySubject}
                  onChange={(e) => setStudySubject(e.target.value)}
                  className="w-full px-3 py-2 bg-zinc-800/60 border border-zinc-700 rounded-lg text-white text-sm focus:border-indigo-500"
                />
              </div>
            </div>

            {/* Human-readable & numeric calculation feedback */}
            {studyCalc && studyCalc.isValid && studyCalc.totalMinutes > 0 && (
              <div className="flex items-center justify-between px-3 py-2 bg-indigo-950/30 border border-indigo-500/20 rounded-lg text-xs">
                <span className="text-zinc-400">Calculated Study Duration:</span>
                <span className="font-semibold text-indigo-300">
                  {studyCalc.displayDuration || (Math.floor(studyCalc.totalMinutes / 60) > 0 ? `${Math.floor(studyCalc.totalMinutes / 60)} hr ` : "") + (studyCalc.totalMinutes % 60 > 0 ? `${studyCalc.totalMinutes % 60} min` : "")}
                  <span className="text-zinc-400 font-normal ml-1.5">({studyCalc.totalMinutes} minutes)</span>
                </span>
              </div>
            )}
            {studyCalc && !studyCalc.isValid && (
              <div className="flex items-center space-x-1.5 px-3 py-1.5 bg-rose-950/30 border border-rose-500/30 rounded-lg text-xs text-rose-400">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span>{studyCalc.error}</span>
              </div>
            )}

            <div>
              <label htmlFor="RoutineModal-study-notes" className="block text-xs text-zinc-400 mb-1">Study Notes</label>
              <input id="RoutineModal-study-notes"
                type="text"
                placeholder="e.g. Solved 5 LeetCode DP problems, read paper"
                value={studyNotes}
                onChange={(e) => setStudyNotes(e.target.value)}
                className="w-full px-3 py-2 bg-zinc-800/60 border border-zinc-700 rounded-lg text-white text-sm focus:border-indigo-500"
              />
            </div>
          </details>

          {/* Sleep Section */}
          <details className="entry-section p-4 bg-zinc-950/40 border border-zinc-800/80 rounded-xl space-y-3">
            <summary>Sleep</summary>
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2 text-violet-400 text-sm font-semibold">
                <Moon className="w-4 h-4" />
                <span>Sleep</span>
              </div>
              <span className="text-xs text-zinc-400">
                Total: <strong className="text-white">{calculatedTotalSleep} hrs</strong>
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label htmlFor="RoutineModal-bedtime" className="block text-xs text-zinc-400 mb-1">Bedtime</label>
                <input id="RoutineModal-bedtime"
                  type="time"
                  value={bedtime}
                  onChange={(e) => setBedtime(e.target.value)}
                  className="w-full px-3 py-2 bg-zinc-800/60 border border-zinc-700 rounded-lg text-white text-sm focus:border-violet-500"
                />
              </div>
              <div>
                <label htmlFor="RoutineModal-wake-time" className="block text-xs text-zinc-400 mb-1">Wake Time</label>
                <input id="RoutineModal-wake-time"
                  type="time"
                  value={wakeTime}
                  onChange={(e) => setWakeTime(e.target.value)}
                  className="w-full px-3 py-2 bg-zinc-800/60 border border-zinc-700 rounded-lg text-white text-sm focus:border-violet-500"
                />
              </div>
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs text-zinc-400">Night Sleep (hrs)</label>
                  {isAutoSleep && (
                    <span className="text-[10px] text-violet-400 font-semibold bg-violet-500/20 border border-violet-500/30 px-1.5 py-0.2 rounded">
                      Auto
                    </span>
                  )}
                </div>
                <input
                  type="number"
                  step="0.25"
                  min="0"
                  max="24"
                  placeholder={isAutoSleep ? "" : "e.g. 7.5"}
                  value={effectiveNightSleep}
                  readOnly={isAutoSleep}
                  disabled={isAutoSleep}
                  onChange={(e) => setNightSleepHours(e.target.value)}
                  className={`w-full px-3 py-2 border rounded-lg text-sm transition ${
                    isAutoSleep
                      ? "bg-violet-950/30 border-violet-500/40 text-violet-200 cursor-not-allowed font-medium"
                      : "bg-zinc-800/60 border-zinc-700 text-white focus:border-violet-500"
                  }`}
                />
              </div>
              <div>
                <label htmlFor="RoutineModal-afternoon-hrs-" className="block text-xs text-zinc-400 mb-1">Afternoon (hrs)</label>
                <input id="RoutineModal-afternoon-hrs-"
                  type="number"
                  step="any"
                  min="0"
                  max="12"
                  placeholder="e.g. 1.0"
                  value={afternoonSleepHours}
                  onChange={(e) => setAfternoonSleepHours(e.target.value)}
                  className="w-full px-3 py-2 bg-zinc-800/60 border border-zinc-700 rounded-lg text-white text-sm focus:border-violet-500"
                />
              </div>
            </div>

            {/* Human-readable & numeric calculation feedback for sleep */}
            {sleepCalc && sleepCalc.isValid && (
              <div className="flex items-center justify-between px-3 py-2 bg-violet-950/30 border border-violet-500/20 rounded-lg text-xs">
                <span className="text-zinc-400">Calculated Night Sleep:</span>
                <span className="font-semibold text-violet-300">
                  {formatDurationHoursMinutes(sleepCalc.durationMinutes)}{" "}
                  <span className="text-zinc-400 font-normal">({sleepCalc.hours.toFixed(sleepCalc.hours % 1 === 0 ? 1 : 2)} hours)</span>
                </span>
              </div>
            )}
            {sleepCalc && !sleepCalc.isValid && (
              <div className="flex items-center space-x-1.5 px-3 py-1.5 bg-rose-950/30 border border-rose-500/30 rounded-lg text-xs text-rose-400">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span>{sleepCalc.error}</span>
              </div>
            )}
            {!isAutoSleep && !bedtime && !wakeTime && (
              <p className="text-[11px] text-zinc-500">
                Tip: Enter Bedtime and Wake Time to calculate night sleep duration automatically, or enter duration directly.
              </p>
            )}
          </details>

          {/* Exercise Section (Running & Workout) */}
          <details className="entry-section p-4 bg-zinc-950/40 border border-zinc-800/80 rounded-xl space-y-3">
            <summary>Exercise</summary>
            <div className="flex items-center space-x-2 text-emerald-400 text-sm font-semibold">
              <Activity className="w-4 h-4" />
              <span>Exercise & Physical Activity</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label htmlFor="RoutineModal-running-distance-km-" className="block text-xs text-zinc-400 mb-1">Running Distance (km)</label>
                <input id="RoutineModal-running-distance-km-"
                  type="number"
                  step="any"
                  min="0"
                  placeholder="e.g. 5.0"
                  value={runDistanceKm}
                  onChange={(e) => setRunDistanceKm(e.target.value)}
                  className="w-full px-3 py-2 bg-zinc-800/60 border border-zinc-700 rounded-lg text-white text-sm focus:border-emerald-500"
                />
              </div>
              <div>
                <label htmlFor="RoutineModal-running-duration-min-" className="block text-xs text-zinc-400 mb-1">Running Duration (min)</label>
                <input id="RoutineModal-running-duration-min-"
                  type="number"
                  min="0"
                  placeholder="e.g. 32"
                  value={runDurationMinutes}
                  onChange={(e) => setRunDurationMinutes(e.target.value)}
                  className="w-full px-3 py-2 bg-zinc-800/60 border border-zinc-700 rounded-lg text-white text-sm focus:border-emerald-500"
                />
              </div>
              <div>
                <label htmlFor="RoutineModal-steps-opt-" className="block text-xs text-zinc-400 mb-1">Steps (opt)</label>
                <input id="RoutineModal-steps-opt-"
                  type="number"
                  min="0"
                  placeholder="e.g. 8500"
                  value={steps}
                  onChange={(e) => setSteps(e.target.value)}
                  className="w-full px-3 py-2 bg-zinc-800/60 border border-zinc-700 rounded-lg text-white text-sm focus:border-emerald-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-zinc-800">
              <div>
                <label htmlFor="RoutineModal-workout-duration-min-" className="block text-xs text-zinc-400 mb-1">Workout Duration (min)</label>
                <input id="RoutineModal-workout-duration-min-"
                  type="number"
                  min="0"
                  placeholder="e.g. 40"
                  value={workoutDurationMinutes}
                  onChange={(e) => setWorkoutDurationMinutes(e.target.value)}
                  className="w-full px-3 py-2 bg-zinc-800/60 border border-zinc-700 rounded-lg text-white text-sm focus:border-emerald-500"
                />
              </div>
              <div>
                <label htmlFor="RoutineModal-workout-type" className="block text-xs text-zinc-400 mb-1">Workout Type</label>
                <input id="RoutineModal-workout-type"
                  type="text"
                  placeholder="e.g. Strength Training, Calisthenics"
                  value={workoutType}
                  onChange={(e) => setWorkoutType(e.target.value)}
                  className="w-full px-3 py-2 bg-zinc-800/60 border border-zinc-700 rounded-lg text-white text-sm focus:border-emerald-500"
                />
              </div>
            </div>
          </details>

          {/* Hobby Section */}
          <details className="entry-section p-4 bg-zinc-950/40 border border-zinc-800/80 rounded-xl space-y-3">
            <summary>Personal time</summary>
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2 text-amber-400 text-sm font-semibold">
                <Heart className="w-4 h-4" />
                <span>Hobby / Personal Time</span>
              </div>
              <label className="flex items-center space-x-2 text-xs text-zinc-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={hobbyCompleted}
                  onChange={(e) => setHobbyCompleted(e.target.checked)}
                  className="w-4 h-4 rounded-md accent-amber-500"
                />
                <span>Hobby Completed</span>
              </label>
            </div>

            {hobbyCompleted && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                <div>
                  <label htmlFor="RoutineModal-hobby-type" className="block text-xs text-zinc-400 mb-1">Hobby Type</label>
                  <input id="RoutineModal-hobby-type"
                    type="text"
                    placeholder="e.g. Acoustic Guitar, Reading, Painting"
                    value={hobbyType}
                    onChange={(e) => setHobbyType(e.target.value)}
                    className="w-full px-3 py-2 bg-zinc-800/60 border border-zinc-700 rounded-lg text-white text-sm focus:border-amber-500"
                  />
                </div>
                <div>
                  <label htmlFor="RoutineModal-duration-minutes-" className="block text-xs text-zinc-400 mb-1">Duration (minutes)</label>
                  <input id="RoutineModal-duration-minutes-"
                    type="number"
                    min="0"
                    placeholder="e.g. 45"
                    value={hobbyDurationMinutes}
                    onChange={(e) => setHobbyDurationMinutes(e.target.value)}
                    className="w-full px-3 py-2 bg-zinc-800/60 border border-zinc-700 rounded-lg text-white text-sm focus:border-amber-500"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="RoutineModal-hobby-notes" className="block text-xs text-zinc-400 mb-1">Hobby Notes</label>
                  <input id="RoutineModal-hobby-notes"
                    type="text"
                    placeholder="e.g. Practiced fingerpicking technique"
                    value={hobbyNotes}
                    onChange={(e) => setHobbyNotes(e.target.value)}
                    className="w-full px-3 py-2 bg-zinc-800/60 border border-zinc-700 rounded-lg text-white text-sm focus:border-amber-500"
                  />
                </div>
              </div>
            )}
          </details>

          {/* Extensible Additional Fields */}
          <div>
            <button
              type="button"
              onClick={() => setShowCustomFields(!showCustomFields)}
              className="flex items-center space-x-1 text-xs text-indigo-400 hover:text-indigo-300 font-medium"
            >
              {showCustomFields ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              <span>{showCustomFields ? "Hide additional routine fields" : "+ Add more fields (Reading, Meditation, Screen time, Water)"}</span>
            </button>

            {showCustomFields && (
              <div className="mt-3 p-4 bg-zinc-950/30 border border-zinc-800/60 rounded-xl grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label htmlFor="RoutineModal-reading-pages-" className="block text-xs text-zinc-400 mb-1">Reading (pages)</label>
                  <input id="RoutineModal-reading-pages-"
                    type="number"
                    placeholder="e.g. 25"
                    value={readingPages}
                    onChange={(e) => setReadingPages(e.target.value)}
                    className="w-full px-2.5 py-1.5 bg-zinc-800/60 border border-zinc-700 rounded-lg text-white text-xs"
                  />
                </div>
                <div>
                  <label htmlFor="RoutineModal-meditation-min-" className="block text-xs text-zinc-400 mb-1">Meditation (min)</label>
                  <input id="RoutineModal-meditation-min-"
                    type="number"
                    placeholder="e.g. 15"
                    value={meditationMinutes}
                    onChange={(e) => setMeditationMinutes(e.target.value)}
                    className="w-full px-2.5 py-1.5 bg-zinc-800/60 border border-zinc-700 rounded-lg text-white text-xs"
                  />
                </div>
                <div>
                  <label htmlFor="RoutineModal-water-liters-" className="block text-xs text-zinc-400 mb-1">Water (liters)</label>
                  <input id="RoutineModal-water-liters-"
                    type="number"
                    step="any"
                    placeholder="e.g. 3.0"
                    value={waterLiters}
                    onChange={(e) => setWaterLiters(e.target.value)}
                    className="w-full px-2.5 py-1.5 bg-zinc-800/60 border border-zinc-700 rounded-lg text-white text-xs"
                  />
                </div>
                <div>
                  <label htmlFor="RoutineModal-screen-time-hrs-" className="block text-xs text-zinc-400 mb-1">Screen Time (hrs)</label>
                  <input id="RoutineModal-screen-time-hrs-"
                    type="number"
                    step="any"
                    placeholder="e.g. 3.5"
                    value={screenTimeHours}
                    onChange={(e) => setScreenTimeHours(e.target.value)}
                    className="w-full px-2.5 py-1.5 bg-zinc-800/60 border border-zinc-700 rounded-lg text-white text-xs"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Notes */}
          <div>
            <label htmlFor="RoutineModal-day-reflections-general-notes" className="block text-xs font-medium text-zinc-400 mb-1">Day Reflections / General Notes</label>
            <textarea id="RoutineModal-day-reflections-general-notes"
              rows={2}
              placeholder="How was today? Any key accomplishments or blockers?"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-3 py-2 bg-zinc-800/80 border border-zinc-700 rounded-xl text-white text-sm focus:outline-hidden focus:border-indigo-500"
            />
          </div>

          {/* Actions */}
          <div className="flex items-center justify-end space-x-3 pt-4 border-t border-zinc-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm text-zinc-400 hover:text-white rounded-xl hover:bg-zinc-800 transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="flex items-center space-x-2 px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium rounded-xl shadow-lg shadow-indigo-600/20 transition disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              <span>{isSubmitting ? "Saving..." : "Save Routine"}</span>
            </button>
          </div>
        </form>
      </div>
    </Dialog>
  );
}
