import { z } from "zod";
const duration = z.number().int().min(0).max(1440).nullable();
export const daySchema = z
  .strictObject({
    date: z.iso.date().refine((d) => d >= "1901-01-01"),
    studyMinutes: duration,
    workoutDurationMinutes: duration,
    runDurationMinutes: duration,
    runDistanceKm: z.number().min(0).max(500).nullable(),
    nightSleepHours: z.number().min(0).max(24).nullable(),
    afternoonSleepHours: z.number().min(0).max(12).nullable(),
    totalSleepHours: z.number().min(0).max(24).nullable(),
    hobbyCompleted: z.boolean().nullable(),
    steps: z.number().int().min(0).max(200000).nullable(),
    status: z.enum([
      "COMPLETED",
      "PARTIALLY_COMPLETED",
      "MISSED",
      "PLANNED",
      "Leave",
    ]),
  })
  .refine(
    (r) =>
      r.status !== "COMPLETED" ||
      Object.entries(r).some(
        ([k, v]) => k !== "date" && k !== "status" && v !== null,
      ),
  )
  .refine(
    (r) =>
      (r.nightSleepHours === null && r.afternoonSleepHours === null) ||
      r.totalSleepHours ===
        Math.round(
          ((r.nightSleepHours ?? 0) + (r.afternoonSleepHours ?? 0)) * 100,
        ) /
          100,
  );
export type Day = z.infer<typeof daySchema>;
export type Entry = { sheet: string; line: number; day?: Day; issue?: string };
const keys: Record<string, string> = {
  date: "date",
  dates: "date",
  daydate: "date",
  running: "run",
  runkm: "km",
  rundistancekm: "km",
  rundurationminutes: "runmin",
  workout: "exercise",
  workoutminutes: "exercise",
  workoutdurationminutes: "exercise",
  study: "study",
  studyminutes: "study",
  studyhours: "hours",
  nightsleep: "night",
  nightsleephours: "night",
  afternoonsleep: "nap",
  afternoonsleephours: "nap",
  totalsleephours: "sleep",
  sleephours: "sleep",
  workonhobby: "hobby",
  hobbycompleted: "hobby",
  steps: "steps",
  status: "status",
};
function invalid(field: string): never {
  throw Error("Check " + field);
}
const str = (v: unknown) =>
  String(v ?? "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
export function parseSheet(
  sheet: string,
  rows: unknown[][],
  epoch = false,
  mdy = false,
) {
  const entries: Entry[] = [];
  const head = rows
    .slice(0, 25)
    .findIndex((row) => row.some((c) => /^dates?$/.test(str(c))));
  if (head < 0)
    return {
      columns: [],
      entries: [{ sheet, line: 0, issue: "Date column missing" } as Entry],
    };
  const cols = Array.from(rows[head], (v) =>
    Object.hasOwn(keys, str(v).replace(/[^a-z]/g, ""))
      ? keys[str(v).replace(/[^a-z]/g, "")]
      : "",
  );
  const columns = cols.filter(Boolean);
  if (columns.length < 2 || new Set(columns).size !== columns.length)
    return {
      columns,
      entries: [
        {
          sheet,
          line: head + 1,
          issue: "Missing or duplicate columns",
        } as Entry,
      ],
    };
  for (let i = head + 1; i < rows.length; i++) {
    const row = rows[i],
      v = (k: string) => str(row[cols.indexOf(k)]);
    if (!columns.some((k) => k !== "date" && v(k))) continue;
    const ref = { sheet, line: i + 1 };
    try {
      const raw = row[cols.indexOf("date")];
      let date = v("date");
      if (
        typeof raw === "number" &&
        Number.isInteger(raw) &&
        raw >= 0 &&
        raw < 2957000
      )
        date = new Date(
          Date.UTC(epoch ? 1904 : 1899, epoch ? 0 : 11, epoch ? 1 : 30) +
            raw * 86400000,
        )
          .toISOString()
          .slice(0, 10);
      const m = date.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{2}|\d{4})$/);
      if (m)
        date =
          (m[3].length === 2 ? "20" : "") +
          m[3] +
          "-" +
          m[mdy ? 1 : 2].padStart(2, "0") +
          "-" +
          m[mdy ? 2 : 1].padStart(2, "0");
      if (
        !z.iso.date().safeParse(date).success ||
        date > new Date().toISOString().slice(0, 10)
      )
        invalid("date");
      const leave = columns.some((k) => v(k) === "leave");
      const num = (s: string, k: string) =>
        /^\d+(?:\.\d+)?$/.test(s) ? Number(s) : invalid(k);
      function mins(k: string, h = false, s = v(k)) {
        if (!s || s === "leave") return null;
        const t = s.match(/^(\d+):([0-5]\d)$/);
        if (t) return +t[1] * 60 + +t[2];
        const a = s.match(
          /^(\d+(?:\.\d+)?)\s*(hours?|hrs?|h|minutes?|mins?|m)?(?:\s*(\d+)\s*min)?$/,
        );
        if (!a) return invalid(k);
        return Math.round(
          +a[1] * (a[2] ? (a[2][0] === "h" ? 60 : 1) : h ? 60 : 1) +
            Number(a[3] ?? 0),
        );
      }
      const sleep = (k: string) => {
        const n = mins(k, true);
        return n === null ? null : Math.round((n * 100) / 60) / 100;
      };
      const night = sleep("night"),
        nap = sleep("nap"),
        study = mins("study"),
        hours = mins("hours", true);
      if (study !== null && hours !== null && study !== hours)
        invalid("study totals");
      let km = v("km") ? num(v("km"), "distance") : null,
        run = mins("runmin");
      if (v("run") && v("run") !== "leave") {
        if (km !== null || run !== null) invalid("running columns");
        const r = v("run").match(/^(\d+(?:\.\d+)?)\s*km\s*(.*)$/);
        if (r) {
          km = +r[1];
          run = mins("run", false, r[2]);
        } else run = mins("run");
      }
      const hobby = v("hobby"),
        status = v("status");
      const day = daySchema.parse({
        date,
        status:
          status && status !== "leave"
            ? status.toUpperCase()
            : leave
              ? "Leave"
              : "PARTIALLY_COMPLETED",
        studyMinutes: study ?? hours,
        nightSleepHours: night,
        afternoonSleepHours: nap,
        totalSleepHours:
          sleep("sleep") ??
          (night === null && nap === null
            ? null
            : Math.round(((night ?? 0) + (nap ?? 0)) * 100) / 100),
        runDistanceKm: km,
        runDurationMinutes: run,
        workoutDurationMinutes: mins("exercise"),
        steps: v("steps") ? num(v("steps"), "steps") : null,
        hobbyCompleted:
          !hobby || hobby === "leave"
            ? null
            : /^(yes|true|1)$/.test(hobby)
              ? true
              : /^(no|false|0)$/.test(hobby)
                ? false
                : invalid("hobby"),
      });
      entries.push({ ...ref, day });
    } catch (e) {
      entries.push({
        ...ref,
        issue:
          e instanceof Error && e.message.startsWith("Check ")
            ? e.message
            : "Check range or totals",
      });
    }
  }
  return { columns, entries };
}
