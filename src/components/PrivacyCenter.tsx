"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ShieldCheck } from "lucide-react";
import { request, pendingKey, resetTab, announceChange } from "./dataControls";
import { getLocalDateString } from "@/lib/dateUtils";

type Habit = { name: string; id: string; version: string };
type Draft = {
  mutation: string;
  date: string;
  kind: string;
  minutes: number;
  attempts: number;
  version?: string;
};
export default function PrivacyCenter({
  owner,
  demo,
}: {
  owner: string;
  demo: boolean;
}) {
  const [online, connect] = useState(true),
    [busy, lock] = useState(false),
    [ready, loaded] = useState(false),
    [block, setBlock] = useState(false),
    [habits, setHabits] = useState<Habit[]>([]),
    [queue, set] = useState<Draft[] | null>(null),
    [message, say] = useState("");
  const [date, day] = useState(getLocalDateString()),
    [kind, choose] = useState("study"),
    [minutes, time] = useState(25);
  useEffect(() => {
    let current = true;
    const change = () => connect(navigator.onLine);
    window.addEventListener("online", change);
    window.addEventListener("offline", change);
    request({ owner, action: "controls" })
      .then((r) => {
        if (!current) return;
        change();
        setHabits(r.habits);
        setBlock(r.block);
        loaded(true);
        const saved = JSON.parse(sessionStorage.getItem(pendingKey) || "null");
        if (saved?.owner === owner && Array.isArray(saved.queue))
          set(saved.queue);
        else resetTab();
      })
      .catch(() => {
        if (current)
          say("Reconnect and reload to verify the account and tab storage.");
      });
    return () => {
      current = false;
      window.removeEventListener("online", change);
      window.removeEventListener("offline", change);
    };
  }, [owner]);
  function save(next: Draft[] | null) {
    try {
      if (next)
        sessionStorage.setItem(
          pendingKey,
          JSON.stringify({ owner, queue: next }),
        );
      else sessionStorage.removeItem(pendingKey);
      set(next);
      return true;
    } catch {
      say("Tab storage unavailable. Check browser settings.");
      return false;
    }
  }
  async function act(fn: () => Promise<void>) {
    lock(true);
    say("");
    try {
      await fn();
    } catch (e) {
      say(
        (e as Error).message + " Check the server before editing or retrying.",
      );
    } finally {
      lock(false);
    }
  }
  function sync(d: Draft) {
    const { mutation, date, kind, minutes, version } = d;
    if (
      !save(
        queue!.map((x) => (x === d ? { ...x, attempts: d.attempts + 1 } : x)),
      )
    )
      return;
    return act(async () => {
      const result = await request({
        owner,
        mutation,
        date,
        expected: "absent",
        ...(version
          ? { action: "habit", habitId: kind, version }
          : { action: "routine", kind, minutes }),
      });
      if (save(queue!.filter((x) => x !== d)))
        say(result.status + " · " + date);
    });
  }
  return (
    <section className="panel transfer stack" id="privacy">
      <div className="actions">
        <ShieldCheck size={22} />
        <h2>Privacy center</h2>
      </div>
      <p>
        <Link href="/memory">Memory and planning</Link> have independent
        controls. Manage optional{" "}
        <Link href="/assistant">in-app reminders</Link> in Copilot.{" "}
        <Link href="/calendar#calendar-files">Calendar files</Link> require a
        preview and confirmation.
      </p>
      <fieldset disabled={busy || !ready} className="stack">
        <label>
          <input
            type="checkbox"
            disabled={!online}
            checked={block}
            onChange={() =>
              act(async () => {
                setBlock(
                  (await request({ owner, action: "external", block: !block }))
                    .block,
                );
                say("External AI preference saved.");
              })
            }
          />{" "}
          Block external AI requests for this account
        </label>
        <p>
          When unblocked, each request still needs consent and a configured
          provider. Device speech has its own permission.
        </p>
        <div className="actions">
          <h3>Offline drafts</h3>
          <strong role="status">
            {online ? "Online" : "Offline"} · {queue?.length ?? 0} pending
          </strong>
        </div>
        <p>
          Keep Settings open while offline. This tab stores unencrypted dates,
          minutes and habit references until cleared or signed out. Avoid shared
          devices. Closing the tab may lose drafts. Sync creates new records
          only.
        </p>
        {queue === null ? (
          <button className="button" onClick={() => save([])}>
            Enable in this tab
          </button>
        ) : (
          <>
            <div className="actions">
              <label>
                Draft date
                <input
                  type="date"
                  value={date}
                  onChange={(e) => day(e.target.value)}
                />
              </label>
              <label>
                Activity
                <select value={kind} onChange={(e) => choose(e.target.value)}>
                  <option value="study">Study</option>
                  <option value="workout">Workout</option>
                  {habits.map((h) => (
                    <option value={h.id} key={h.id}>
                      Habit · {h.name}
                    </option>
                  ))}
                </select>
              </label>
              {["study", "workout"].includes(kind) && (
                <label>
                  Draft minutes
                  <input
                    type="number"
                    min="1"
                    max="1440"
                    value={minutes}
                    onChange={(e) => time(Number(e.target.value))}
                  />
                </label>
              )}
              <button
                className="button"
                disabled={
                  !date ||
                  !Number.isInteger(minutes) ||
                  minutes < 1 ||
                  minutes > 1440 ||
                  queue.length >= 30
                }
                onClick={() => {
                  if (
                    save([
                      ...queue,
                      {
                        date,
                        kind,
                        minutes,
                        version: habits.find((h) => h.id === kind)?.version,
                        mutation: crypto.randomUUID(),
                        attempts: 0,
                      },
                    ])
                  )
                    say("Draft saved in this tab.");
                }}
              >
                Save draft
              </button>
            </div>
            {queue.map((d, i) => (
              <div className="draft actions" key={d.mutation}>
                <span>
                  {d.version
                    ? (habits.find((h) => h.id === d.kind)?.name ??
                      "Habit unavailable")
                    : d.kind}{" "}
                  · {d.attempts}/3 attempts
                </span>
                <label>
                  Date
                  <input
                    aria-label={"Pending date " + (i + 1)}
                    type="date"
                    value={d.date}
                    disabled={d.attempts > 0}
                    onChange={(e) =>
                      save(
                        queue.map((x) =>
                          x === d ? { ...x, date: e.target.value } : x,
                        ),
                      )
                    }
                  />
                </label>
                {!d.version && (
                  <label>
                    Minutes
                    <input
                      aria-label={"Pending minutes " + (i + 1)}
                      type="number"
                      value={d.minutes}
                      disabled={d.attempts > 0}
                      onChange={(e) =>
                        save(
                          queue.map((x) =>
                            x === d
                              ? { ...x, minutes: Number(e.target.value) }
                              : x,
                          ),
                        )
                      }
                    />
                  </label>
                )}
                <button
                  className="button"
                  disabled={
                    !online ||
                    !d.date ||
                    d.attempts >= 3 ||
                    d.minutes < 1 ||
                    d.minutes > 1440
                  }
                  onClick={() => sync(d)}
                >
                  Sync draft
                </button>
                <button
                  className="button"
                  onClick={() =>
                    confirm("Discard this draft?") &&
                    save(queue.filter((x) => x !== d))
                  }
                >
                  Discard
                </button>
              </div>
            ))}
            <p>
              After a sync attempt, check your records before replacing a draft.
              Retries use the same submission ID.
            </p>
            <button
              className="button"
              onClick={() => {
                if (
                  confirm("Clear this tab’s drafts and turn off storage?") &&
                  save(null)
                )
                  say("Drafts cleared.");
              }}
            >
              Clear drafts and disable
            </button>
          </>
        )}
      </fieldset>
      <details>
        <summary>Delete account</summary>
        <p>
          This permanently deletes your account and linked records. Download
          your JSON first. Copies you downloaded stay on your device.
        </p>
        <form
          className="actions"
          onSubmit={(e) => {
            e.preventDefault();
            const data = new FormData(e.currentTarget);
            void act(async () => {
              await request({
                owner,
                action: "erase",
                password: data.get("password") ?? "",
                confirm: data.get("confirm"),
              });
              announceChange();
              location.replace("/login");
            });
          }}
        >
          {!demo && (
            <label>
              Current password
              <input
                type="password"
                required
                autoComplete="current-password"
                name="password"
              />
            </label>
          )}
          <label>
            Type DELETE
            <input name="confirm" pattern="DELETE" required />
          </label>
          <button className="button" disabled={busy || !online}>
            Permanently delete account
          </button>
        </form>
      </details>
      <p role="status">{busy ? "Working…" : message}</p>
    </section>
  );
}
