"use client";
import { useState } from "react";
import { parseSheet, type Entry } from "@/lib/history";
type Batch = {
  userId: string;
  id: string;
  count: number;
  createdAt: string;
  rolledBackAt: string | null;
};
async function send(body: object) {
  const res = await fetch("/api/history", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  if (!res.ok) throw Error(data.error);
  return data;
}
export default function HistoryCenter({ owner }: { owner: string }) {
  const [rows, list] = useState<Entry[]>([]),
    [batches, history] = useState<Batch[]>([]),
    [sheets, describe] = useState<string[]>([]),
    [existing, block] = useState<string[]>([]),
    [selected, select] = useState<number[]>([]),
    [busy, setBusy] = useState(false),
    [message, say] = useState(""),
    [mdy, format] = useState(false),
    [filter, filterBy] = useState("All"),
    [offset, page] = useState(0);
  async function reload() {
    const r = await fetch("/api/history");
    if (!r.ok) throw Error("Could not load history.");
    history((await r.json()).filter((b: Batch) => b.userId === owner));
  }
  async function run(fn: () => Promise<void>) {
    setBusy(true);
    say("");
    try {
      await fn();
    } catch (e) {
      say(e instanceof Error ? e.message : "Operation failed");
    } finally {
      setBusy(false);
    }
  }
  function clear() {
    list([]);
    describe([]);
    select([]);
    page(0);
    filterBy("All");
  }
  async function preview(file: File) {
    clear();
    if (file.size > 4000000 || !/[.](xlsx|csv)$/i.test(file.name))
      throw Error("Choose .xlsx or UTF-8 .csv up to 4 MB.");
    const x = await import("xlsx");
    const csv = /\.csv$/i.test(file.name);
    const bytes = await file.arrayBuffer();
    const book = x.read(
      csv ? new TextDecoder("utf-8", { fatal: true }).decode(bytes) : bytes,
      {
        type: csv ? "string" : "array",
        raw: true,
        cellFormula: true,
        sheetRows: 5002,
      },
    );
    if (book.SheetNames.length > 20)
      throw Error("Split files with more than 20 sheets.");
    const entries: Entry[] = [],
      labels: string[] = [];
    for (const name of book.SheetNames) {
      const sheet = book.Sheets[name];
      if (!sheet["!ref"]) continue;
      const range = x.utils.decode_range(sheet["!fullref"] || sheet["!ref"]);
      if (range.e.r > 5000 || range.e.c > 63)
        throw Error("Use at most 5,000 rows and 64 columns per sheet.");
      if (Object.values(sheet).some((c) => c?.f))
        throw Error("Use a values-only copy without formulas.");
      const parsed = parseSheet(
        name,
        x.utils.sheet_to_json(sheet, {
          header: 1,
          raw: true,
          blankrows: true,
          range: 0,
        }),
        !!book.Workbook?.WBProps?.date1904,
        mdy,
      );
      labels.push(name + " · " + parsed.columns.join(", "));
      entries.push(...parsed.entries);
    }
    if (entries.length > 5000)
      throw Error("Split files above 5,000 populated rows.");
    const dates = entries.flatMap((r) => (r.day ? [r.day.date] : []));
    const result = await send({ action: "preview", owner, dates });
    block(result.existing);
    list(entries);
    describe(labels);
    const unique = new Set(dates);
    const choices = entries.flatMap((e, i) =>
      e.day &&
      !result.existing.includes(e.day.date) &&
      unique.delete(e.day.date)
        ? [i]
        : [],
    );
    select(choices.slice(0, 2000));
    say(
      choices.length +
        " new dates · " +
        result.existing.length +
        " already saved · " +
        (dates.length - new Set(dates).size) +
        " repeated · " +
        (entries.length - dates.length) +
        " need review",
    );
  }
  const counts = new Map<string, number>();
  for (const { day } of rows)
    if (day) counts.set(day.date, (counts.get(day.date) ?? 0) + 1);
  const visible = rows
    .map((r, i) => ({ ...r, i }))
    .filter(
      (r) =>
        filter === "All" ||
        (filter === "Review"
          ? r.issue
          : filter === "Repeated"
            ? r.day && (counts.get(r.day.date) ?? 0) > 1
            : r.sheet === filter.slice(2)),
    );
  return (
    <details
      id="history-center"
      className="panel transfer"
      onToggle={(e) => {
        if (e.currentTarget.open)
          void reload().catch((error) => say(error.message));
      }}
    >
      <summary>Historical Data Import Center</summary>
      <fieldset className="stack" disabled={busy}>
        <p>
          Preview a values-only workbook or CSV. Parsing happens in this
          browser. Only dates are checked against your account before
          confirmation. Existing days stay unchanged. For repeated dates, choose
          one row. The first valid row starts selected.
        </p>
        <label>
          Text dates
          <select
            value={mdy ? "mdy" : "dmy"}
            onChange={(e) => {
              clear();
              format(e.target.value === "mdy");
              say("Choose the file again.");
            }}
          >
            <option value="dmy">Day / month / year</option>
            <option value="mdy">Month / day / year</option>
          </select>
        </label>
        <label>
          Excel or CSV
          <input
            type="file"
            accept=".xlsx,.csv"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (file) void run(() => preview(file));
            }}
          />
        </label>
        <p>
          Use Date with StudyMinutes, WorkoutMinutes, RunKm, SleepHours, Steps
          or HobbyCompleted. Plain Study values use minutes, sleep uses hours.
          Use hr or min for other units. Running accepts minutes or km followed
          by optional minutes. Days without status default to partial. Leave is
          saved as partial with a workout leave marker. Import up to 2,000 dates
          at a time.
        </p>
        {sheets.map((s) => (
          <small key={s}>{s}</small>
        ))}
        <p role="status">{busy ? "Checking…" : message}</p>
        {!!rows.length && (
          <>
            <div className="actions">
              <label>
                Show
                <select
                  value={filter}
                  onChange={(e) => {
                    filterBy(e.target.value);
                    page(0);
                  }}
                >
                  {[
                    "All",
                    "Review",
                    "Repeated",
                    ...Array.from(new Set(rows.map((r) => "· " + r.sheet))),
                  ].map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </label>
              <button className="button" onClick={() => select([])}>
                Clear selection
              </button>
              <button
                className="button"
                onClick={() => {
                  clear();
                  say("");
                }}
              >
                Discard preview
              </button>
            </div>
            {visible
              .slice(offset, offset + 15)
              .map(({ i, day, sheet, line, issue }) => (
                <label className="draft" key={i}>
                  <input
                    type="checkbox"
                    disabled={!day || existing.includes(day.date)}
                    checked={selected.includes(i)}
                    onChange={(e) => {
                      const keep = selected.filter(
                        (j) => rows[j].day?.date !== day?.date,
                      );
                      select(e.target.checked ? [...keep, i] : keep);
                    }}
                  />{" "}
                  {sheet} · row {line} · {issue || day?.date}
                  {day && (
                    <p>
                      {existing.includes(day.date) ? "Already saved · " : ""}
                      {Object.entries(day)
                        .filter(([k, v]) => k !== "date" && v !== null)
                        .map(([k, v]) => k + " " + v)
                        .join(" · ")}
                    </p>
                  )}
                </label>
              ))}
            <div className="actions">
              <button
                className="button"
                disabled={!offset}
                onClick={() => page(offset - 15)}
              >
                Previous rows
              </button>
              <span>
                {Math.min(offset + 15, visible.length)} of {visible.length}
              </span>
              <button
                className="button"
                disabled={offset + 15 >= visible.length}
                onClick={() => page(offset + 15)}
              >
                Next rows
              </button>
            </div>
            <button
              className="button"
              disabled={!selected.length || selected.length > 2000}
              onClick={() =>
                run(async () => {
                  if (
                    !confirm(
                      "Add " +
                        selected.length +
                        " new routine days to this account?",
                    )
                  )
                    return;
                  const result = await send({
                    owner,
                    id: crypto.randomUUID(),
                    action: "import",
                    confirm: true,
                    rows: selected.map((i) => rows[i].day),
                  });
                  clear();
                  say(
                    "Imported " +
                      result.added +
                      " days. Refresh intelligence to rebuild evidence.",
                  );
                  await reload();
                })
              }
            >
              Import selected · {selected.length}
            </button>
          </>
        )}
        <h3>Import history</h3>
        {!batches.length && <p>No batches yet.</p>}
        {batches.map((b) => (
          <div key={b.id} className="actions">
            <span>
              {new Date(b.createdAt).toLocaleString()} · {b.count} days
            </span>
            {b.rolledBackAt ? (
              "Rolled back"
            ) : (
              <button
                className="button"
                onClick={() =>
                  run(async () => {
                    if (
                      !confirm(
                        "Remove only the unchanged days created by this batch? If any changed, the whole rollback stops.",
                      )
                    )
                      return;
                    await send({
                      owner,
                      id: b.id,
                      action: "rollback",
                      confirm: true,
                    });
                    clear();
                    say("Batch rolled back.");
                    await reload();
                  })
                }
              >
                Roll back batch
              </button>
            )}
          </div>
        ))}
      </fieldset>
    </details>
  );
}
