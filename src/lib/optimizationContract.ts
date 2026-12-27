import { z } from "zod";
import { advance } from "./scenarioContract";
import { blockSchema } from "./planBlocks";
const int = z.number().int().nonnegative(),
  minute = int.max(1440),
  index = int.max(6),
  id = z.string().regex(/^[a-zA-Z0-9_-]{1,80}$/);
export const strategy = z.enum([
  "priority",
  "deadline",
  "stable",
  "balanced",
  "search",
]);
export const names = {
  priority: "Priority first",
  deadline: "Deadline first",
  stable: "Minimal change",
  balanced: "Balanced",
  search: "Bounded search",
};
export const reasons = {
  missed: "Missed task",
  cancelled: "Cancelled session",
  loss: "Less available time",
  commitment: "New commitment",
  overrun: "Extra task minutes",
  delay: "Delayed start",
  deadline: "Earlier or later due day",
  priority: "Priority change",
};
export const events = z.strictObject({
  kind: z.enum([
    "missed",
    "cancelled",
    "loss",
    "commitment",
    "overrun",
    "delay",
    "deadline",
    "priority",
  ]),
  origin: z.enum(["confirmed", "hypothetical", "incomplete"]),
  task: id.nullable(),
  value: minute,
});
export type Disruption = z.infer<typeof events>;
export const task = blockSchema.strict().extend({
  id,
  original: index.nullable(),
  priority: int.min(1).max(5),
  required: z.boolean(),
  due: index,
  after: id.nullable(),
  favorite: z.boolean(),
});
export type Entry = z.infer<typeof task>;
export const interval = z.strictObject({ start: minute, end: minute });
const range = z.strictObject({
  start: z.iso.date(),
  length: int.min(1).max(7),
  scenario: id.nullable(),
});
export type Range = z.infer<typeof range>;
export const settings = range.extend({
  revision: id,
  mode: z.enum(["duration", "clock"]),
  available: minute,
  rest: minute,
  personal: minute,
  fixed: minute,
  opening: minute,
  closing: minute,
  blocks: z.array(interval.extend({ day: index })).max(12),
  rate: z.number().min(0).max(100).nullable(),
  preference: z.enum(["early", "late", "either"]),
  tasks: z.array(task).max(50),
  event: events.nullable(),
});
export type Settings = z.infer<typeof settings>;
export const actions = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("inspect"), range }),
  z.strictObject({
    action: z.literal("generate"),
    version: z.literal("7.0"),
    settings,
  }),
  z.strictObject({ action: z.literal("check"), id }),
  z.strictObject({
    action: z.literal("approve"),
    id,
    strategy,
    confirm: z.literal("APPLY"),
  }),
  z.strictObject({ action: z.literal("reject"), id }),
  z.strictObject({
    action: z.literal("restore"),
    id,
    confirm: z.literal("RESTORE"),
  }),
]);
export type Action = z.infer<typeof actions>;
export type Day = {
  start: number;
  end: number;
  available: number;
  rest: number;
  personal: number;
  fixed: number;
  reserved: number;
  busy: z.infer<typeof interval>[];
  slots: number;
  room: number;
};
export type Context = {
  settings: Settings;
  days: Day[];
  completed: { day: number; label: string; minutes: number }[];
  observed: number;
  goal: number | null;
  period: number;
  source: "synthetic" | "user-entered";
  reference: string;
  rateSource: string;
  baseline: (number | null)[];
  retainedStudy: number;
  asOf: string;
};
export type Effective = Entry & { earliest: number };
export type Input = Context & { effective: Effective[] };
const score = z.strictObject({
  priority: int,
  covered: int,
  study: int,
  goal: int,
  assigned: int,
  changes: int,
  favorites: int,
  spread: int,
  unused: z.array(minute).min(1).max(7),
});
const row = z.strictObject({
  id,
  at: minute.nullable(),
  day: index,
  minutes: int.min(1).max(480),
});
const candidate = z.strictObject({
  strategy,
  rows: z.array(row).max(50),
  metrics: score,
  deferred: z.array(id).max(50),
});
export type Candidate = z.infer<typeof candidate>;
export const response = z.strictObject({
  owner: id,
  revision: id,
  source: z.enum(["synthetic", "user-entered"]),
  version: z.literal("7.0"),
  status: z.enum(["FEASIBLE", "UNKNOWN", "INFEASIBLE"]),
  issues: z.array(z.string().max(160)).max(100),
  attempts: z
    .array(
      z.strictObject({
        strategy,
        status: z.enum(["FEASIBLE", "OPTIMAL", "UNKNOWN", "INFEASIBLE"]),
        limited: z.boolean(),
      }),
    )
    .max(5),
  candidates: z.array(candidate).max(5),
});
export type Report = Omit<z.infer<typeof response>, "owner">;
export type Packet = { input: Input; report: Report };
export type Saved = {
  memory?: boolean;
  id: string;
  status: string;
  createdAt: string;
  payload: Packet;
  choice?: string;
  outcome?: {
    checked: number;
    tracked: number;
    minutes: number;
    observations: number;
  };
};
export const capacity = (d: Day) =>
  Math.min(d.end - d.start, d.available) -
  d.fixed -
  d.personal -
  d.rest -
  d.reserved -
  d.busy.reduce((s, b) => s + b.end - b.start, 0);
export const dateAt = (s: Range, i: number) => advance(s.start, i);
export function goalLeft(input: Context) {
  return Math.max(
    0,
    Math.min(10080, (input.goal ?? 0) - input.observed - input.retainedStudy),
  );
}
export function verify(input: Input, c: Candidate, live = false) {
  const { effective, days, settings: s } = input;
  const used = days.map(() => 0),
    count = days.map(() => 0),
    occupied = days.map((d) => [...d.busy]);
  const seen = new Map<string, Candidate["rows"][number]>();
  let priority = 0,
    study = 0,
    favorites = 0;
  const errors = new Set<string>();
  for (const r of c.rows) {
    const t = effective.find((x) => x.id === r.id),
      d = days[r.day];
    if (
      !t ||
      seen.has(r.id) ||
      !d ||
      t.minutes !== r.minutes ||
      r.minutes <= 0 ||
      r.day < t.earliest ||
      r.day > t.due
    ) {
      errors.add("Task identity, duration or due date");
      continue;
    }
    if (t.after) {
      const a = seen.get(t.after);
      if (
        !a ||
        a.day > r.day ||
        (a.day === r.day &&
          r.at !== null &&
          a.at !== null &&
          a.at + a.minutes > r.at)
      )
        errors.add("Task dependency");
    }
    seen.set(r.id, r);
    if ((s.mode === "clock") !== (r.at !== null)) errors.add("Time mode");
    if (r.at !== null)
      occupied[r.day].push({ start: r.at, end: r.at + r.minutes });
    count[r.day]++;
    used[r.day] += r.minutes;
    priority += t.priority;
    favorites += Number(t.favorite);
    if (t.kind === "study" && r.day < input.period) study += r.minutes;
  }
  const missing = effective.filter((t) => !seen.has(t.id));
  if (
    missing.some((t) => t.required) ||
    missing.map((t) => t.id).join(",") !== c.deferred.join(",")
  )
    errors.add("Missing or required work");
  days.forEach((d, i) => {
    if (
      d.start > d.end ||
      count[i] > d.slots ||
      used[i] > Math.min(d.room, capacity(d))
    )
      errors.add("Capacity or protected time");
    let end = d.start;
    for (const a of occupied[i].sort((a, b) => a.start - b.start)) {
      if (a.start < end || a.end <= a.start || a.end > d.end)
        errors.add("Conflicting or out-of-window blocks");
      end = a.end;
    }
  });
  const m = c.metrics;
  if (
    m.priority !== priority ||
    m.study !== study ||
    m.goal !== Math.min(study, goalLeft(input)) ||
    m.covered !== seen.size ||
    m.favorites !== favorites ||
    m.assigned !== used.reduce((a, b) => a + b, 0) ||
    m.spread !== Math.max(...used) - Math.min(...used) ||
    m.changes !==
      effective.filter(
        (t) => t.original !== null && seen.get(t.id)?.day !== t.original,
      ).length ||
    (!live &&
      m.unused.join(",") !==
        days.map((d, i) => capacity(d) - used[i]).join(","))
  )
    errors.add("Inconsistent totals");
  return [...errors];
}
