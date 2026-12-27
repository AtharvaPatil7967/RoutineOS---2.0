"use client";
import { Orbit } from "@/components/ui/Aurora";
import { useState, useEffect, useCallback, useRef } from "react";
import { Timer, Play, Pause } from "lucide-react";
import { getLocalDateString } from "@/lib/dateUtils";
import { DayNav, useDay } from "@/components/ui/Day";
import { Progress } from "@/components/ui/Workspace";
import Dialog from "@/components/Dialog";
import { study } from "@/lib/behavior";
type Session = {
  id: string;
  date: string;
  subject: string;
  task: string;
  notes: string | null;
  minutes: number;
  mode: string;
  endsAt: string | null;
  remainingMs: number;
  state: string;
  logged: boolean;
};
export default function Focus() {
  const [items, setItems] = useState<Session[]>([]),
    [minutes, setMinutes] = useState(25),
    [mode, setMode] = useState("focus"),
    [subject, setSubject] = useState(""),
    [task, setTask] = useState(""),
    [notes, setNotes] = useState(""),
    [stats, setStats] = useState<{
      todayMinutes: number;
      weekMinutes: number;
      focusDays: number;
    } | null>(null),
    [merge, setMerge] = useState<{
      session: Session;
      before: number;
      revision: string | null;
    } | null>(null),
    [now, setNow] = useState(Date.now),
    [msg, setMsg] = useState(""),
    [busy, setBusy] = useState(false);
  const [date, change, hasDate] = useDay(),
    [filter, select] = useState(hasDate);
  const completing = useRef("");
  const read = useCallback(async () => {
    const r = await fetch("/api/focus?today=" + getLocalDateString());
    if (!r.ok) throw Error("Unable to load focus history.");
    const result = await r.json();
    setItems(result.sessions);
    setStats(result.stats);
    setNow(Date.now());
  }, []);
  useEffect(() => {
    const initial = setTimeout(() => read().catch((e) => setMsg(e.message)), 0);
    return () => clearTimeout(initial);
  }, [read]);
  const active = items.find(
    (s) => s.state === "running" || s.state === "paused",
  );
  useEffect(() => {
    if (active?.state !== "running") return;
    const tick = setInterval(() => setNow(Date.now()), 1000);
    const visible = () => {
      if (!document.hidden) setNow(Date.now());
    };
    document.addEventListener("visibilitychange", visible);
    return () => {
      clearInterval(tick);
      document.removeEventListener("visibilitychange", visible);
    };
  }, [active?.state]);
  const ms = active
    ? active.endsAt
      ? Math.max(0, Date.parse(active.endsAt) - now)
      : active.remainingMs
    : minutes * 60000;
  const write = useCallback(
    async (method: string, body: object) => {
      setBusy(true);
      setMsg("");
      try {
        const r = await fetch("/api/focus", {
          method,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
        if (!r.ok) {
          setMsg((await r.json()).error);
          await read();
          return false;
        }
        await read();
        return true;
      } catch {
        setMsg("Unable to update the timer.");
        return false;
      } finally {
        setBusy(false);
      }
    },
    [read],
  );
  useEffect(() => {
    if (
      active?.state === "running" &&
      ms === 0 &&
      completing.current !== active.id
    ) {
      completing.current = active.id;
      void write("PATCH", { id: active.id, action: "complete" });
    }
  }, [active, ms, write]);
  async function log(s: Session) {
    setBusy(true);
    setMsg("");
    try {
      const r = await fetch(
        "/api/routines?startDate=" + s.date + "&endDate=" + s.date,
      );
      if (!r.ok) throw Error();
      const row = (await r.json()).routines[0];
      setMerge({
        session: s,
        before: row ? Math.round((study(row) ?? 0) * 60) : 0,
        revision: row?.updatedAt ?? null,
      });
    } catch {
      setMsg("Unable to verify the existing entry.");
    } finally {
      setBusy(false);
    }
  }
  const seconds = Math.ceil(ms / 1000);
  return (
    <div className="page work focus-work">
      <header>
        <span className="eyebrow">
          <Timer size={14} /> Focus mode
        </span>
        <h1>Time to focus</h1>
      </header>
      <DayNav
        date={date}
        label="Session history date"
        change={(d) => {
          change(d);
          select(true);
        }}
      />
      <div className="focus-grid">
        <section className="panel stack" style={{ textAlign: "center" }}>
          <div className="tabs" style={{ justifyContent: "center" }}>
            {["focus", "short break", "long break"].map((m) => (
              <button
                key={m}
                disabled={!!active}
                aria-pressed={(active?.mode ?? mode) === m}
                onClick={() => {
                  setMode(m);
                  setMinutes(m === "focus" ? 25 : m === "short break" ? 5 : 15);
                }}
              >
                {m}
              </button>
            ))}
          </div>
          <Orbit value={active ? 100 * (1 - ms / (60000 * active.minutes)) : 0}>
            <div className="digits" role="timer" aria-label="Time remaining">
              {String(Math.floor(seconds / 60)).padStart(2, "0")}:
              {String(seconds % 60).padStart(2, "0")}
            </div>
          </Orbit>
          <Progress
            label="Session elapsed"
            percent={active ? 100 * (1 - ms / (60000 * active.minutes)) : 0}
          />
          <p role="status">
            {active
              ? active.mode + " · " + active.state
              : "Ready · New sessions start today"}
          </p>
          {active ? (
            <>
              <p>
                {active.subject} {active.task} · {active.state}
              </p>
              <div className="actions" style={{ justifyContent: "center" }}>
                <button
                  className="cta"
                  disabled={busy}
                  onClick={() =>
                    write("PATCH", {
                      id: active.id,
                      action:
                        active.state === "paused"
                          ? "resume"
                          : ms === 0
                            ? "complete"
                            : "pause",
                    })
                  }
                >
                  <Pause size={16} />
                  {active.state === "paused"
                    ? "Resume"
                    : ms === 0
                      ? "Finish session"
                      : "Pause"}
                </button>
                <button
                  className="button"
                  disabled={busy}
                  onClick={() =>
                    write("PATCH", { id: active.id, action: "cancel" })
                  }
                >
                  Discard session
                </button>
              </div>
            </>
          ) : (
            <form
              className="stack"
              onSubmit={(e) => {
                e.preventDefault();
                write("POST", {
                  minutes,
                  mode,
                  subject,
                  task,
                  notes,
                  date: getLocalDateString(),
                });
              }}
            >
              <div className="actions" style={{ justifyContent: "center" }}>
                {(mode === "focus"
                  ? [25, 45, 60]
                  : mode === "short break"
                    ? [3, 5, 10]
                    : [10, 15, 20]
                ).map((n) => (
                  <button
                    className="button"
                    type="button"
                    key={n}
                    onClick={() => setMinutes(n)}
                  >
                    {n} min
                  </button>
                ))}
                <label>
                  Custom minutes
                  <input
                    type="number"
                    required
                    min={1}
                    max={180}
                    value={minutes || ""}
                    onChange={(e) => setMinutes(Number(e.target.value))}
                  />
                </label>
              </div>
              <div className="grid-two">
                <label>
                  Subject
                  <input
                    maxLength={120}
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                  />
                </label>
                <label>
                  Task
                  <input
                    maxLength={200}
                    value={task}
                    onChange={(e) => setTask(e.target.value)}
                  />
                </label>
              </div>
              <label className="stack">
                Session notes
                <textarea
                  rows={2}
                  maxLength={1000}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </label>
              <button className="cta" disabled={busy || stats === null}>
                <Play size={15} />
                Start session
              </button>
            </form>
          )}
        </section>

        <section className="panel stack">
          <h2>Session history</h2>
          <div className="tabs">
            <button aria-pressed={!filter} onClick={() => select(false)}>
              Latest 40
            </button>
            <button aria-pressed={filter} onClick={() => select(true)}>
              {date}
            </button>
          </div>
          {filter && !items.some((s) => s.date === date) && (
            <p>No sessions for this date in recent history.</p>
          )}
          {stats && (
            <div className="grid-two">
              <div className="notice">
                <b>{stats.todayMinutes} min</b>
                <p>Completed focus today</p>
              </div>
              <div className="notice">
                <b>{stats.weekMinutes} min</b>
                <p>This week · {stats.focusDays} focus days</p>
              </div>
            </div>
          )}
          {stats && !items.length && (
            <p>Your first focus session will appear here.</p>
          )}
          {items
            .filter((s) => s.id !== active?.id && (!filter || s.date === date))
            .map((s) => (
              <div className="notice" key={s.id}>
                <b>{s.subject || s.mode}</b> · {s.minutes} min · {s.date} ·{" "}
                {s.state}{" "}
                {s.logged
                  ? "· Logged"
                  : s.state === "complete" &&
                    s.mode === "focus" && (
                      <button
                        className="button"
                        disabled={busy}
                        onClick={() => log(s)}
                      >
                        Review study entry
                      </button>
                    )}
                {s.task && <p>{s.task}</p>}
                {s.notes && <p className="session-notes">{s.notes}</p>}
              </div>
            ))}
        </section>
      </div>
      {msg && <p role="alert">{msg}</p>}
      {merge && (
        <Dialog
          title="Review study merge"
          onClose={() => {
            if (!busy) setMerge(null);
          }}
        >
          <section className="panel stack">
            <h2>Add this focus session?</h2>
            <p>
              {merge.session.date} · {merge.before} min recorded +{" "}
              {merge.session.minutes} min focus ={" "}
              {merge.before + merge.session.minutes} min.
            </p>
            <p>
              Review your existing entry for any time already logged for this
              session.
            </p>
            <div className="actions">
              <button
                type="button"
                className="button"
                disabled={busy}
                onClick={() => setMerge(null)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="cta"
                disabled={busy}
                onClick={async () => {
                  await write("PATCH", {
                    id: merge.session.id,
                    action: "log",
                    expectedUpdatedAt: merge.revision,
                  });
                  setMerge(null);
                }}
              >
                Add study time
              </button>
            </div>
          </section>
        </Dialog>
      )}
    </div>
  );
}
