import { z } from "zod";
import { blockKey } from "./dayView";
import { planFields, readBlocks } from "./planBlocks";

export type EventRow = {
  uid: string;
  date: string;
  title: string;
  start: number;
  end: number;
  allDay: boolean;
  description: string | null;
};
export type Choice = EventRow & { issue?: string };
const next = (d: string) =>
  new Date(+new Date(d) + 86400000).toISOString().slice(0, 10);
function check(ok: unknown, msg: string): asserts ok {
  if (!ok) throw new RangeError(msg);
}
const read = (s: string) =>
  s.replace(/\\([nN,;\\])/g, (_, c) => (/n/i.test(c) ? "\n" : c));
function point(param: string, v: string) {
  const day = param === ";VALUE=DATE";
  const utc = param === ";TZID=UTC" || param === ";TZID=Etc/UTC";
  check(
    day || utc || param === "",
    "Use UTC or all-day dates. Custom time zones are unsupported.",
  );
  const m = /^(\d{4})(\d\d)(\d\d)(?:T([01]\d|2[0-3])([0-5]\d)00(Z?))?$/.exec(v);
  check(
    m && (day ? !m[4] : m[4] && (utc ? !m[6] : m[6])),
    "Expected UTC minute boundaries or DATE values.",
  );
  const date = m[1] + "-" + m[2] + "-" + m[3];
  check(
    z.iso.date().safeParse(date).success && date < "9999-12-31",
    "Invalid date.",
  );
  return { date, day, min: day ? 0 : +m[4] * 60 + +m[5] };
}
export function parseCalendar(raw: string, include = false): EventRow[] {
  check(
    new TextEncoder().encode(raw).length <= 262144 &&
      !/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(raw),
    "Choose a text calendar up to 256 KiB.",
  );
  const lines = raw
    .replace(/^\uFEFF/, "")
    .trim()
    .replace(/\r?\n[ \t]/g, "")
    .split(/\r?\n/);
  check(
    lines.shift() === "BEGIN:VCALENDAR" && lines.pop() === "END:VCALENDAR",
    "Expected a local VCALENDAR file.",
  );
  const rows: EventRow[] = [];
  let fields: Map<string, [string, string]> | undefined;
  for (const l of lines) {
    if (l === "BEGIN:VEVENT" && !fields) {
      fields = new Map();
      continue;
    }
    if (l === "END:VEVENT" && fields) {
      const [uid, title, description] = ["UID", "SUMMARY", "DESCRIPTION"].map(
        (k) => read(fields!.get(k)?.[1] ?? "").trim(),
      );
      check(
        uid &&
          uid.length <= 255 &&
          !/[\r\n]/.test(uid) &&
          title &&
          title.length <= 150 &&
          (!include || description.length <= 1600),
        "Check UID, summary and description lengths.",
      );
      const a = point(...(fields.get("DTSTART") ?? ["", ""])),
        b = point(...(fields.get("DTEND") ?? ["", ""]));
      const end =
        b.date === next(a.date) && !b.min
          ? 1440
          : b.date === a.date
            ? b.min
            : -1;
      check(
        a.day === b.day && end > a.min,
        "Use a positive interval within one UTC day. All-day events end on the next date.",
      );
      rows.push({
        uid,
        title,
        description: include && description ? description : null,
        date: a.date,
        start: a.min,
        end,
        allDay: a.day,
      });
      check(rows.length <= 100, "Split files above 100 events.");
      fields = undefined;
      continue;
    }
    const i = l.indexOf(":");
    check(i > 0, "Malformed property.");
    const [k, ...params] = l.slice(0, i).split(";");
    check(
      ![
        "BEGIN",
        "END",
        "METHOD",
        "RRULE",
        "RDATE",
        "EXDATE",
        "EXRULE",
        "RECURRENCE-ID",
        "DURATION",
        "ATTACH",
        "ATTENDEE",
        "ORGANIZER",
        "STATUS",
      ].includes(k.toUpperCase()),
      "Nested components, invitations, status changes and recurrence are unsupported. Export individual UTC events.",
    );
    if (!fields) continue;
    if (["SUMMARY", "UID", "DESCRIPTION", "DTSTART", "DTEND"].includes(k)) {
      check(
        !fields.has(k) && (!params.length || k.startsWith("DT")),
        "Unsupported parameters or repeated field.",
      );
      fields.set(k, [
        params.length ? ";" + params.join(";") : "",
        l.slice(i + 1),
      ]);
    }
  }
  check(!fields && rows.length, "No complete events.");
  return rows;
}
export function timedPlans(
  plans: { date: string; id: string; customFields: string | null }[],
) {
  return plans.flatMap((p) => {
    const meta = planFields(p.customFields).scheduleV7 as
      | {
          tags?: { at?: number; key?: string }[];
          busy?: { start: number; end: number }[];
        }
      | undefined;
    const fixed = Array.isArray(meta?.busy)
      ? meta.busy
          .filter(
            (b) =>
              Number.isInteger(b?.start) &&
              Number.isInteger(b?.end) &&
              b.start >= 0 &&
              b.start < b.end &&
              b.end <= 1440,
          )
          .map((b, i) => ({
            ...b,
            title: "Fixed commitment",
            uid: "fixed-" + p.id + "-" + i + "@routineos",
            description: null,
            allDay: false,
            date: p.date,
          }))
      : [];
    return [
      ...fixed,
      ...readBlocks(p.customFields).flatMap((b, i) => {
        const start = meta?.tags?.[i]?.at;
        return meta?.tags?.[i]?.key === blockKey(b, i) &&
          typeof start === "number" &&
          Number.isInteger(start) &&
          start >= 0 &&
          start + b.minutes <= 1440
          ? [
              {
                date: p.date,
                title: b.label,
                uid: "plan-" + p.id + "-" + i + "@routineos",
                description: null,
                start,
                end: start + b.minutes,
                allDay: false,
              },
            ]
          : [];
      }),
    ];
  });
}
export function preview(rows: EventRow[], current: EventRow[]): Choice[] {
  const accepted = [...current];
  return rows.map((r) => {
    const same = accepted.some((e) => e.uid === r.uid);
    const day = accepted.filter((e) => e.date === r.date);
    const issue = same
      ? "Duplicate UID"
      : day.some((e) => e.end > r.start && e.start < r.end)
        ? "Fixed commitment overlap"
        : day.length >= 12
          ? "Daily limit reached"
          : undefined;
    if (!issue) accepted.push(r);
    return { ...r, issue };
  });
}
const escapeText = (s: string) =>
  s
    .replace(/\\/g, "\\\\")
    .replace(/[,;]/g, "\\$&")
    .replace(/\r\n?|\n/g, "\\n");
function fold(s: string) {
  let line = "",
    out = "",
    bytes = 0;
  const enc = new TextEncoder();
  for (const c of s) {
    const n = enc.encode(c).length;
    if (bytes + n > 75) {
      out += line + "\r\n";
      line = " ";
      bytes = 1;
    }
    line += c;
    bytes += n;
  }
  return out + line;
}
export const clock = (n: number) =>
  String(Math.floor(n / 60)).padStart(2, "0") +
  ":" +
  String(n % 60).padStart(2, "0");
export function calendarText(rows: EventRow[], describe = false) {
  const stamp =
    new Date().toISOString().slice(0, 19).replace(/[-:]/g, "") + "Z";
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//RoutineOS//Calendar 1//EN",
    ...rows.flatMap((r) => {
      const time = (n: number) =>
        (r.allDay ? ";VALUE=DATE:" : ":") +
        (n === 1440 ? next(r.date) : r.date).replaceAll("-", "") +
        (r.allDay ? "" : "T" + clock(n % 1440).replace(":", "") + "00Z");
      return [
        "BEGIN:VEVENT",
        "UID:" + escapeText(r.uid),
        "DTSTAMP:" + stamp,
        "SUMMARY:" + escapeText(r.title),
        "DTSTART" + time(r.start),
        "DTEND" + time(r.end),
        ...(describe && r.description
          ? ["DESCRIPTION:" + escapeText(r.description)]
          : []),
        "END:VEVENT",
      ];
    }),
    "END:VCALENDAR",
    "",
  ]
    .map(fold)
    .join("\r\n");
}
