"use client";
import { useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { clock, calendarText, type Choice } from "@/lib/calendarFile";
import { CalendarRange } from "lucide-react";
import { request } from "./dataControls";
type Item = Choice & { version?: string };
export default function CalendarFiles({ date }: { date: string }) {
  const { user } = useAuth();
  const [start, setStart] = useState(date),
    [end, setEnd] = useState(date),
    [file, setFile] = useState(""),
    [describe, include] = useState(false),
    [items, list] = useState<Item[]>([]),
    [selected, select] = useState<number[]>([]),
    [message, say] = useState(""),
    [busy, lock] = useState(false);
  function clear() {
    list([]);
    select([]);
    say("");
    setFile("");
  }
  async function run(action: string, extras: object = {}) {
    if (!user) return;
    lock(true);
    try {
      const result = await request({ owner: user.id, action, ...extras });
      clear();
      if (action === "preview") {
        setFile((extras as { file: string }).file);
        list(result.choices);
        say("Select the commitments to add. Conflicts stay unchecked.");
      } else if (action === "events") {
        list(result.events);
        say(
          result.events.length
            ? "Choose entries to download."
            : "No timed commitments in this range.",
        );
      } else
        say(
          action === "import"
            ? `Imported ${result.imported}. Refresh any open planner previews.`
            : "Commitment removed.",
        );
    } catch (e) {
      say((e as Error).message);
    } finally {
      lock(false);
    }
  }
  return (
    <details className="panel transfer" id="calendar-files">
      <summary>
        <CalendarRange size={18} /> Calendar files
      </summary>
      <fieldset disabled={busy} className="stack">
        <p>
          Use a local .ics file with up to 100 individual events, 256 KiB. Times
          are UTC. Daily totals without start times stay out of the export.
        </p>
        <label>
          <input
            type="checkbox"
            checked={describe}
            onChange={(e) => {
              include(e.target.checked);
              clear();
            }}
          />{" "}
          Include descriptions in imports and downloads
        </label>
        <div className="actions">
          <label>
            From
            <input
              type="date"
              value={start}
              onChange={(e) => {
                clear();
                setStart(e.target.value);
              }}
            />
          </label>
          <label>
            Through
            <input
              type="date"
              value={end}
              onChange={(e) => {
                clear();
                setEnd(e.target.value);
              }}
            />
          </label>
          <button
            className="button"
            onClick={() => run("events", { start, end })}
          >
            Find events
          </button>
        </div>
        <label>
          Preview local calendar
          <input
            type="file"
            accept=".ics,text/calendar"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              clear();
              if (!f) return;
              if (f.size > 262144) return say("File exceeds 256 KiB.");
              try {
                await run("preview", {
                  file: new TextDecoder("utf-8", { fatal: true }).decode(
                    await f.arrayBuffer(),
                  ),
                  describe,
                });
              } catch {
                say("Choose a UTF-8 calendar.");
              }
            }}
          />
        </label>
        {items.map((r, i) => (
          <div className="actions" key={i}>
            <label>
              <input
                type="checkbox"
                disabled={!!r.issue}
                checked={selected.includes(i)}
                onChange={(e) =>
                  select(
                    e.target.checked
                      ? [...selected, i]
                      : selected.filter((j) => j !== i),
                  )
                }
              />{" "}
              {r.title} · {r.date} ·{" "}
              {r.allDay ? "All day" : clock(r.start) + " – " + clock(r.end)}{" "}
              {r.issue && <strong> · {r.issue}</strong>}
            </label>
            {describe && r.description && <p>{r.description}</p>}
            {r.version && (
              <button
                className="button"
                onClick={() =>
                  confirm("Remove this imported commitment?") &&
                  run("remove", { uid: r.uid, version: r.version })
                }
              >
                Remove
              </button>
            )}
          </div>
        ))}
        {!!items.length && (
          <button
            className="button"
            disabled={!selected.length}
            onClick={() => {
              if (file)
                return run("import", {
                  file,
                  selected,
                  describe,
                  confirm: true,
                });
              const a = document.createElement("a");
              a.href = URL.createObjectURL(
                new Blob(
                  [
                    calendarText(
                      selected.map((i) => items[i]),
                      describe,
                    ),
                  ],
                  { type: "text/calendar" },
                ),
              );
              a.download = "RoutineOS.ics";
              a.click();
              setTimeout(() => URL.revokeObjectURL(a.href), 3000);
            }}
          >
            {file ? "Confirm import" : "Download .ics"} · {selected.length}
          </button>
        )}
      </fieldset>
      <p role="status">{busy ? "Checking calendar…" : message}</p>
    </details>
  );
}
