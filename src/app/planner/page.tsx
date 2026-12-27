"use client";
import { MemoryTools } from "@/components/ui/Memory";
import { LabSummary } from "@/components/ui/Aurora";
import Optimizer from "./Optimizer";
import { useState } from "react";
import type { DailyPlan, DailyRoutine } from "@prisma/client";
import { readBlocks, planFields, type PlanBlock } from "@/lib/planBlocks";
import { calculateSleepDuration } from "@/lib/durationUtils";
import { DayNav, DayOverview, useDay } from "@/components/ui/Day";
import type { Draft } from "@/lib/entryDraft";
import RoutineModal from "@/components/modals/RoutineModal";
import RoutineTemplates from "@/components/RoutineTemplates";
import { templateFromPlan, type SavedTemplate } from "@/lib/templates";
import PlanModal from "@/components/modals/PlanModal";
import { getLocalDateString, getTomorrowDateString } from "@/lib/dateUtils";

import { CalendarPlus, NotebookPen } from "lucide-react";
export default function Planner() {
  const [text, setText] = useState(""),
    [date, setDate] = useDay(getTomorrowDateString),
    [draft, setDraft] = useState<Draft | null>(null),
    [old, setOld] = useState<DailyPlan | DailyRoutine | null>(null),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false),
    [edit, setEdit] = useState(false);
  const [template, setTemplate] = useState<SavedTemplate | null>(null);

  async function previewTemplate(selected: SavedTemplate) {
    if (!date) throw Error("Choose a planning date.");
    await preview(
      { kind: "plan", date, fields: {} },
      "Review the proposed targets and time blocks from " + selected.name + ".",
    );
    setTemplate(selected);
    setBlocks(selected.plan.customFields?.timeBlocks ?? []);
  }
  const [blocks, setBlocks] = useState<PlanBlock[] | null>(null),
    [templateDate, setTemplateDate] = useState(getLocalDateString);
  async function reuse() {
    setBusy(true);
    try {
      const r = await fetch(
        "/api/plans?startDate=" + templateDate + "&endDate=" + templateDate,
      );
      if (!r.ok) throw Error("Could not read the template.");
      const plan = (await r.json()).plans[0];
      if (!plan) throw Error("No saved plan for that date.");
      setBlocks(readBlocks(plan.customFields));
      const fields: Draft["fields"] = {};
      if (plan.plannedStudyHours != null)
        fields.studyMinutes = Math.round(plan.plannedStudyHours * 60);
      if (plan.plannedRunKm != null) fields.runDistanceKm = plan.plannedRunKm;
      if (plan.plannedWorkoutMinutes != null)
        fields.workoutDurationMinutes = plan.plannedWorkoutMinutes;
      if (plan.plannedSleepHours != null)
        fields.nightSleepHours = plan.plannedSleepHours;
      if (plan.plannedHobby) fields.hobbyType = "Personal time";
      if (plan.notes) fields.notes = plan.notes;
      await preview(
        { kind: "plan", date, fields },
        "Copied the plan from " +
          templateDate +
          ". Review the new date before saving.",
      );
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Unable to reuse plan.");
    } finally {
      setBusy(false);
    }
  }
  async function preview(d: Draft, reason: string) {
    const key = d.kind === "plan" ? "plans" : "routines";
    const response = await fetch(
      "/api/" + key + "?startDate=" + d.date + "&endDate=" + d.date,
    );
    if (!response.ok) throw Error("Unable to check the selected date.");
    const existing = (await response.json())[key][0] ?? null;
    setTemplate(null);
    setOld(existing);
    setDraft(d);
    setMessage(reason);
  }
  async function generate(smart: boolean) {
    setBusy(true);
    setDraft(null);
    setMessage("");
    try {
      const today = getLocalDateString();
      setBlocks(null);
      if (smart) {
        const r = await fetch("/api/planner", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ date, today }),
        });
        if (!r.ok) throw Error("Unable to prepare a plan.");
        const plan = await r.json();
        setBlocks(plan.blocks);
        await preview(
          {
            kind: "plan",
            date,
            fields: {
              ...(plan.minutes === null ? {} : { studyMinutes: plan.minutes }),
              ...(plan.workoutMinutes === null
                ? {}
                : { workoutDurationMinutes: plan.workoutMinutes }),
            },
          },
          plan.method + " · " + plan.reason,
        );
      } else {
        const r = await fetch("/api/draft", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text, today }),
        });
        const d = await r.json();
        if (!r.ok) throw Error(d.error);
        await preview(
          d.draft,
          d.method + " · Review the interpreted fields below.",
        );
      }
    } catch (e) {
      setMessage(
        e instanceof Error ? e.message : "Unable to prepare a preview.",
      );
    } finally {
      setBusy(false);
    }
  }
  const f = draft?.fields ?? {};
  const logged =
    draft?.kind === "routine" ? (old as DailyRoutine | null) : null;
  const clockSleep =
    f.bedtime && f.wakeTime
      ? calculateSleepDuration(f.bedtime, f.wakeTime)?.hours
      : undefined;
  const draftSleep = clockSleep ?? f.nightSleepHours;
  const sleepChanges =
    draftSleep === undefined
      ? {}
      : {
          ...(clockSleep === undefined
            ? { bedtime: null, wakeTime: null }
            : {}),
          nightSleepHours: draftSleep,
          totalSleepHours: draftSleep + (logged?.afternoonSleepHours ?? 0),
        };
  const proposed = template ? templateFromPlan(template.plan) : null;
  const changes: Record<string, unknown> = proposed
    ? Object.fromEntries(
        Object.entries(proposed).filter(
          ([key, value]) => key !== "customFields" && value !== undefined,
        ),
      )
    : draft?.kind === "plan"
      ? Object.fromEntries(
          Object.entries({
            plannedStudyHours:
              f.studyMinutes === undefined ? undefined : f.studyMinutes / 60,
            plannedWorkoutMinutes: f.workoutDurationMinutes,
            plannedRunKm: f.runDistanceKm,
            plannedSleepHours: f.nightSleepHours,
            plannedHobby: f.hobbyType ? true : undefined,
            notes: f.notes ?? f.studySubject,
          }).filter(([, v]) => v !== undefined),
        )
      : {
          ...f,
          ...sleepChanges,
          ...(f.studyMinutes === undefined
            ? {}
            : { studyHours: f.studyMinutes / 60 }),
          ...(f.hobbyType ? { hobbyCompleted: true } : {}),
        };
  const merged = {
    ...old,
    ...changes,
    date: draft?.date,
    ...(blocks
      ? {
          customFields: JSON.stringify({
            ...planFields(old?.customFields),
            timeBlocks: blocks,
            routineOsChecked: [],
          }),
        }
      : {}),
  };
  function saved() {
    setEdit(false);
    setDraft(null);
    setMessage("Saved. Your calendar and reports will include this entry.");
    window.dispatchEvent(
      new Event(draft?.kind === "plan" ? "plan_updated" : "routine_updated"),
    );
  }
  return (
    <div className="page work planner">
      <header>
        <span className="eyebrow">
          <CalendarPlus size={15} /> Planning
        </span>
        <h1>Shape your day</h1>
      </header>
      <DayNav date={date} change={setDate} label="Planning date" />
      <LabSummary compact />
      <MemoryTools key={"memory" + date} day={date} />
      <Optimizer key={"opt" + date} date={date} />
      <DayOverview key={date} date={date} />
      <div className="grid-two">
        <section className="panel stack">
          <h2>Quick entry</h2>
          <label>
            Describe your activity
            <textarea
              rows={4}
              value={text}
              maxLength={1500}
              placeholder="I studied DSA for 90 minutes and ran 4 km today."
              onChange={(e) => setText(e.target.value)}
            />
          </label>
          <button
            className="button"
            disabled={busy || !text.trim()}
            onClick={() => generate(false)}
          >
            <NotebookPen size={15} /> Preview entry
          </button>
        </section>
        <section className="panel stack">
          <h2>Smart daily plan</h2>
          <p>
            Build a starting point from your recent study time, completed plans
            and goals.
          </p>

          <button
            className="button"
            disabled={busy || !date}
            onClick={() => generate(true)}
          >
            Suggest a plan
          </button>
        </section>
      </div>
      <section className="panel stack">
        <h2>Reuse a saved plan</h2>
        <p>Copy activities and time blocks to the planning date above.</p>
        <div className="actions">
          <label>
            Template date
            <input
              type="date"
              value={templateDate}
              onChange={(e) => setTemplateDate(e.target.value)}
            />
          </label>
          <button
            className="button"
            disabled={busy || !date || !templateDate}
            onClick={reuse}
          >
            Preview copy
          </button>
        </div>
      </section>
      <RoutineTemplates date={date} onPreview={previewTemplate} />
      {message && (
        <p role="status" className="notice">
          {message}
        </p>
      )}
      {draft && (
        <section className="panel stack">
          <h2>
            {draft.date} ·{" "}
            {draft.kind === "plan" ? "Daily plan" : "Routine entry"}
          </h2>
          <p>
            {old
              ? "An entry exists. Review each proposed change before opening the editor."
              : "A new entry will be created after you review and save."}
          </p>
          {Object.entries(changes).map(([k, v]) => (
            <div key={k}>
              <b>{k.replace(/([A-Z])/g, " $1")}</b> ·{" "}
              {old ? String(Reflect.get(old, k) ?? "Missing") + " → " : ""}
              {String(v ?? "Missing")}
            </div>
          ))}
          {!!blocks?.length && (
            <ul>
              {blocks.map((block, i) => (
                <li key={i}>
                  {block.label} · {block.minutes} min
                </li>
              ))}
            </ul>
          )}
          <button className="cta" onClick={() => setEdit(true)}>
            Review and edit
          </button>
        </section>
      )}
      {draft &&
        edit &&
        (draft.kind === "routine" ? (
          <RoutineModal
            isOpen
            initialDate={draft.date}
            initialData={merged}
            onClose={() => setEdit(false)}
            onSaved={saved}
          />
        ) : (
          <PlanModal
            isOpen
            initialDate={draft.date}
            initialData={merged}
            onClose={() => setEdit(false)}
            onSaved={saved}
          />
        ))}
    </div>
  );
}
