"use client";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { DailyPlan, DailyRoutine } from "@prisma/client";
import { getLocalDateString } from "@/lib/dateUtils";
import { dateKey, study } from "@/lib/behavior";
import { planFields, readBlocks } from "@/lib/planBlocks";
import { moveDay, blockKey, completedBlocks } from "@/lib/dayView";
import PlanModal from "../modals/PlanModal";
import RoutineModal from "../modals/RoutineModal";

import { Button, Confirmation } from "./Controls";
import { Panel, Feedback } from "./Workspace";

export function useDay(fallback = getLocalDateString) {
  const requested = dateKey.safeParse(useSearchParams().get("date"));
  const date = requested.success ? requested.data : fallback();
  function change(value: string) {
    if (!dateKey.safeParse(value).success) return;
    const url = new URL(location.href);
    url.searchParams.set("date", value);
    window.history.replaceState(null, "", url);
  }
  return [date, change, requested.success] as const;
}
export function DayNav({
  date,
  change,
  label,
}: {
  date: string;
  change: (date: string) => void;
  label: string;
}) {
  const current = usePathname();
  return (
    <div className="day-nav">
      <nav aria-label="My Day sections">
        {[
          ["/planner", "Planner"],
          ["/daily-log", "Activity log"],
          ["/habits", "Habits"],
          ["/focus", "Focus"],
        ].map(([href, name]) => (
          <Link
            key={href}
            aria-current={current === href ? "page" : undefined}
            href={href + "?date=" + date}
          >
            {name}
          </Link>
        ))}
      </nav>
      <div className="day-switch">
        <button
          aria-label="Previous day"
          onClick={() => change(moveDay(date, -1))}
        >
          <ChevronLeft size={17} />
        </button>
        <input
          type="date"
          aria-label={label}
          value={date}
          onChange={(e) => change(e.target.value)}
        />
        <button aria-label="Next day" onClick={() => change(moveDay(date, 1))}>
          <ChevronRight size={17} />
        </button>
        <button onClick={() => change(getLocalDateString())}>Today</button>
      </div>
    </div>
  );
}
type Snapshot = {
  date: string;
  plan?: DailyPlan;
  entry?: DailyRoutine;
  error?: boolean;
};
export function DayOverview({ date }: { date: string }) {
  const [day, setDay] = useState<Snapshot>();
  const [open, setOpen] = useState<"plan" | "log" | "remove" | null>(null);
  const [revision, refresh] = useState(0);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const abort = new AbortController();
    const read = async (key: string) => {
      const res = await fetch(
        "/api/" + key + "?startDate=" + date + "&endDate=" + date,
        { signal: abort.signal },
      );
      if (!res.ok) throw Error();
      return (await res.json())[key][0];
    };
    Promise.all([read("plans"), read("routines")])
      .then(([plan, entry]) => {
        if (!abort.signal.aborted) setDay({ date, plan, entry });
      })
      .catch(() => {
        if (!abort.signal.aborted) setDay({ date, error: true });
      });
    const reload = () => refresh((n) => n + 1);
    window.addEventListener("routine_updated", reload);
    window.addEventListener("plan_updated", reload);
    return () => {
      abort.abort();
      window.removeEventListener("routine_updated", reload);
      window.removeEventListener("plan_updated", reload);
    };
  }, [date, revision]);
  if (day?.date !== date)
    return (
      <div className="au-loading-day">
        <Feedback kind="loading">Checking this day…</Feedback>
      </div>
    );
  if (day.error)
    return (
      <Feedback kind="error">
        Could not load this day.{" "}
        <Button onClick={() => refresh((n) => n + 1)}>Retry</Button>
      </Feedback>
    );
  const { plan, entry } = day,
    blocks = readBlocks(plan?.customFields),
    done = completedBlocks(plan?.customFields, blocks);
  const schedule = planFields(plan?.customFields).scheduleV7 as
    { tags?: { at: number | null; key: string }[] } | undefined;
  const starts =
    Array.isArray(schedule?.tags) &&
    blocks.every((b, i) => schedule.tags?.[i]?.key === blockKey(b, i))
      ? schedule.tags.map((t) => t.at)
      : [];
  function startTime(i: number) {
    const at = starts[i];
    if (at == null || !Number.isInteger(at) || at < 0 || at >= 1440) return "";
    return (
      String(Math.floor(at / 60)).padStart(2, "0") +
      ":" +
      String(at % 60).padStart(2, "0") +
      " UTC · "
    );
  }
  const stop = () => {
    if (!busy) setOpen(null);
  };
  function saved() {
    setOpen(null);
    setNote("Saved. Review this day in Timeline.");
    refresh((n) => n + 1);
  }
  async function remove() {
    if (!plan || busy) return;
    setBusy(true);
    try {
      const res = await fetch("/api/plans/" + plan.id, { method: "DELETE" });
      if (!res.ok) throw Error();
      setNote("Plan removed.");
      refresh((n) => n + 1);
    } catch {
      setNote("Could not remove the plan. Refresh and try again.");
    } finally {
      setOpen(null);
      setBusy(false);
    }
  }
  return (
    <Panel className="day-summary">
      <div>
        <h2>Planned</h2>
        {plan ? (
          <>
            <p>
              {plan.plannedStudyHours != null
                ? plan.plannedStudyHours + " h study · "
                : ""}
              {blocks.length
                ? done.filter(Boolean).length +
                  " of " +
                  blocks.length +
                  " blocks checked"
                : "Targets only"}
            </p>
            {plan.notes && <p>{plan.notes}</p>}
            <ol>
              {blocks.map((b, i) => (
                <li key={i}>
                  {done[i] ? "✓ Done" : "○ Open"} · {startTime(i)}
                  {b.label} · {b.minutes} min
                </li>
              ))}
            </ol>
          </>
        ) : (
          <p>No saved plan. Add a target or a time block.</p>
        )}
        <div className="actions">
          <Button onClick={() => setOpen("plan")}>
            {plan ? "Edit plan & tasks" : "Create plan"}
          </Button>
          {plan && (
            <Button tone="secondary" onClick={() => setOpen("remove")}>
              Delete plan
            </Button>
          )}
        </div>
      </div>
      <div>
        <h2>Recorded</h2>
        {entry ? (
          <>
            <p>{entry.status.replaceAll("_", " ").toLowerCase()}</p>
            <p>
              Study {study(entry) ?? "—"} h · Sleep{" "}
              {entry.totalSleepHours ?? "—"} h · Workout{" "}
              {entry.workoutDurationMinutes ?? "—"} min
            </p>
          </>
        ) : (
          <p>No activity recorded for this date.</p>
        )}
        <div className="actions">
          <Button tone="secondary" onClick={() => setOpen("log")}>
            {entry ? "Edit activity" : "Log activity for date"}
          </Button>
          <Link className="os-text-link" href={"/calendar?date=" + date}>
            Review in Timeline →
          </Link>
        </div>
      </div>
      {note && <p role="status">{note}</p>}
      {open === "plan" && (
        <PlanModal
          isOpen
          initialDate={date}
          initialData={plan}
          onClose={stop}
          onSaved={saved}
        />
      )}
      {open === "log" && (
        <RoutineModal
          isOpen
          initialDate={date}
          initialData={entry}
          onClose={stop}
          onSaved={saved}
        />
      )}
      {open === "remove" && (
        <Confirmation
          title="Delete this plan?"
          onClose={stop}
          onConfirm={remove}
        >
          Remove the plan and its blocks for {date}? Your recorded routine will
          remain.
        </Confirmation>
      )}
    </Panel>
  );
}
