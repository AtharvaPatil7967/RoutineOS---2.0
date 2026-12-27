"use client";

import type { DailyPlan } from "@prisma/client";
import { blockKey, completedBlocks } from "@/lib/dayView";
import PlanBlocks from "@/components/PlanBlocks";
import { readBlocks, planFields, blockList } from "@/lib/planBlocks";
import Dialog from "@/components/Dialog";
import React, { useState } from "react";
import { X, Target, Save, AlertCircle } from "lucide-react";
import { getTomorrowDateString } from "@/lib/dateUtils";

interface PlanModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaved: () => void;
  initialDate?: string;
  template?: { id: string; updatedAt: string; name: string } | true;
  initialData?: Partial<DailyPlan> | null;
}

export default function PlanModal(props: PlanModalProps) {
  return props.isOpen ? <Editor {...props} /> : null;
}
function Editor({
  isOpen,
  onClose,
  onSaved,
  initialDate,
  initialData,
  template,
}: PlanModalProps) {
  const [name, setName] = useState(
    typeof template === "object" ? template.name : "",
  );
  const getTomorrowStr = () => getTomorrowDateString();

  const [date, setDate] = useState(
    initialData?.date || initialDate || getTomorrowStr(),
  );
  const [plannedStudyHours, setPlannedStudyHours] = useState(
    String(initialData?.plannedStudyHours ?? ""),
  );
  const [plannedRunKm, setPlannedRunKm] = useState(
    String(initialData?.plannedRunKm ?? ""),
  );
  const [plannedWorkoutMinutes, setPlannedWorkoutMinutes] = useState(
    String(initialData?.plannedWorkoutMinutes ?? ""),
  );
  const [plannedSleepHours, setPlannedSleepHours] = useState(
    String(initialData?.plannedSleepHours ?? ""),
  );
  const [plannedHobby, setPlannedHobby] = useState(
    initialData?.plannedHobby ?? false,
  );
  const [checked, setChecked] = useState(() => {
    const b = readBlocks(initialData?.customFields);
    return b
      .map(blockKey)
      .filter((_, i) => completedBlocks(initialData?.customFields, b)[i]);
  });
  const [notes, setNotes] = useState(String(initialData?.notes ?? ""));

  const [blocks, setBlocks] = useState(() =>
    readBlocks(initialData?.customFields),
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);

    try {
      if (!blockList.safeParse(blocks).success)
        throw Error("Check time block names and durations.");
      const payload = {
        expectedUpdatedAt: initialData?.updatedAt,
        date,
        plannedStudyHours: plannedStudyHours
          ? parseFloat(plannedStudyHours)
          : null,
        plannedRunKm: plannedRunKm ? parseFloat(plannedRunKm) : null,
        plannedWorkoutMinutes: plannedWorkoutMinutes
          ? parseInt(plannedWorkoutMinutes)
          : null,
        plannedSleepHours: plannedSleepHours
          ? parseFloat(plannedSleepHours)
          : null,
        plannedHobby,
        notes: notes || null,
        customFields: {
          ...planFields(initialData?.customFields),
          timeBlocks: blocks,
          ...(!template
            ? {
                routineOsChecked: blocks
                  .map(blockKey)
                  .filter((k) => checked.includes(k)),
              }
            : {}),
        },
      };

      const res = await fetch(template ? "/api/templates" : "/api/plans", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          template
            ? {
                name,
                plan: payload,
                ...(typeof template === "object"
                  ? { id: template.id, revision: template.updatedAt }
                  : {}),
              }
            : payload,
        ),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to save daily plan.");
      }

      onSaved();
      onClose();
    } catch (err: unknown) {
      setError(
        (err instanceof Error ? err.message : "") || "Failed to save plan.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog
      title={template ? "Routine template" : "Daily plan"}
      onClose={onClose}
    >
      <div className="relative w-full max-w-lg bg-zinc-900 border border-zinc-800 rounded-2xl shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-zinc-800 bg-zinc-950/60">
          <div className="flex items-center space-x-3">
            <div className="p-2 bg-emerald-500/10 border border-emerald-500/20 rounded-xl text-emerald-400">
              <Target className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-white">
                {template ? "Routine template" : "Plan Upcoming Day"}
              </h2>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Close dialog"
            className="p-2 text-zinc-400 hover:text-white rounded-lg hover:bg-zinc-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="flex items-center space-x-2 p-3 bg-rose-500/10 border border-rose-500/30 rounded-xl text-rose-400 text-sm">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {template ? (
            <label className="stack">
              Template name
              <input
                required
                maxLength={80}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </label>
          ) : (
            <div>
              <label
                htmlFor="plan-date"
                className="block text-xs font-medium text-zinc-400 mb-1"
              >
                Target Date
              </label>
              <div className="relative">
                <input
                  id="plan-date"
                  type="date"
                  disabled={Boolean(initialData?.id)}
                  required
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full px-3 py-2 bg-zinc-800/80 border border-zinc-700 rounded-xl text-white text-sm focus:outline-hidden focus:border-emerald-500"
                />
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="PlanModal-planned-study-hrs-"
                className="block text-xs font-medium text-zinc-400 mb-1"
              >
                Planned Study (hrs)
              </label>
              <input
                id="PlanModal-planned-study-hrs-"
                type="number"
                step="any"
                min="0"
                max="24"
                value={plannedStudyHours}
                onChange={(e) => setPlannedStudyHours(e.target.value)}
                className="w-full px-3 py-2 bg-zinc-800/80 border border-zinc-700 rounded-xl text-white text-sm focus:border-emerald-500"
              />
            </div>
            <div>
              <label
                htmlFor="PlanModal-planned-sleep-hrs-"
                className="block text-xs font-medium text-zinc-400 mb-1"
              >
                Planned Sleep (hrs)
              </label>
              <input
                id="PlanModal-planned-sleep-hrs-"
                type="number"
                step="any"
                min="0"
                max="24"
                value={plannedSleepHours}
                onChange={(e) => setPlannedSleepHours(e.target.value)}
                className="w-full px-3 py-2 bg-zinc-800/80 border border-zinc-700 rounded-xl text-white text-sm focus:border-emerald-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="PlanModal-planned-running-km-"
                className="block text-xs font-medium text-zinc-400 mb-1"
              >
                Planned Running (km)
              </label>
              <input
                id="PlanModal-planned-running-km-"
                type="number"
                step="any"
                min="0"
                value={plannedRunKm}
                onChange={(e) => setPlannedRunKm(e.target.value)}
                className="w-full px-3 py-2 bg-zinc-800/80 border border-zinc-700 rounded-xl text-white text-sm focus:border-emerald-500"
              />
            </div>
            <div>
              <label
                htmlFor="PlanModal-planned-workout-min-"
                className="block text-xs font-medium text-zinc-400 mb-1"
              >
                Planned Workout (min)
              </label>
              <input
                id="PlanModal-planned-workout-min-"
                type="number"
                min="0"
                value={plannedWorkoutMinutes}
                onChange={(e) => setPlannedWorkoutMinutes(e.target.value)}
                className="w-full px-3 py-2 bg-zinc-800/80 border border-zinc-700 rounded-xl text-white text-sm focus:border-emerald-500"
              />
            </div>
          </div>

          <div>
            <label className="flex items-center space-x-2 text-sm text-zinc-300 cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={plannedHobby}
                onChange={(e) => setPlannedHobby(e.target.checked)}
                className="w-4 h-4 rounded-md accent-emerald-500"
              />
              <span>Include hobby / creative decompression session</span>
            </label>
          </div>

          <div>
            <label
              htmlFor="PlanModal-focus-goals-intention"
              className="block text-xs font-medium text-zinc-400 mb-1"
            >
              Focus Goals / Intention
            </label>
            <input
              id="PlanModal-focus-goals-intention"
              type="text"
              placeholder="e.g. Finish Chapter 4, complete interval run"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-3 py-2 bg-zinc-800/80 border border-zinc-700 rounded-xl text-white text-sm focus:border-emerald-500"
            />
          </div>

          <PlanBlocks blocks={blocks} change={setBlocks} />
          {!template && blocks.length > 0 && (
            <fieldset className="os-stack">
              <legend>Task completion</legend>
              <small>
                Checked blocks stay on the plan. Log actual time separately.
                Changing a block resets its check.
              </small>
              {blocks.map((b, i) => {
                const key = blockKey(b, i);
                return (
                  <label className="os-check" key={key}>
                    <input
                      type="checkbox"
                      checked={checked.includes(key)}
                      onChange={(e) =>
                        setChecked(
                          e.target.checked
                            ? [...checked, key]
                            : checked.filter((v) => v !== key),
                        )
                      }
                    />
                    {b.label || "Block " + (i + 1)} · {b.minutes} min
                  </label>
                );
              })}
            </fieldset>
          )}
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
              className="flex items-center space-x-2 px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-medium rounded-xl shadow-lg shadow-emerald-600/20 transition disabled:opacity-50"
            >
              <Save className="w-4 h-4" />
              <span>
                {isSubmitting
                  ? "Saving..."
                  : template
                    ? "Save template"
                    : "Save Daily Plan"}
              </span>
            </button>
          </div>
        </form>
      </div>
    </Dialog>
  );
}
