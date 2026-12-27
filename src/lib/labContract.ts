import { z } from "zod";
import { shift } from "./behavior";
const integer = z.number().int().nonnegative(),
  minute = integer.max(1440),
  key = z.string().regex(/^[a-zA-Z0-9_-]{1,80}$/),
  day = z.iso.date();
export const metrics = {
  study: [
    "Study minutes",
    "Recorded study minutes per UTC date. Unlogged dates stay missing.",
  ],
  tasks: [
    "Task completion",
    "Checked non-break blocks divided by all non-break blocks on the dated plan.",
  ],
  execution: [
    "Study plan attainment",
    "Recorded study divided by positive planned study minutes, capped at 100%.",
  ],
  focus: [
    "Focus completion",
    "Completed focus sessions divided by completed and cancelled sessions.",
  ],
  habits: [
    "Habit completion",
    "Done checks divided by recorded done and missed checks.",
  ],
  goal: [
    "Daily study goal",
    "Study minutes divided by the applicable daily study goal, capped at 100%.",
  ],
  recovery: [
    "Recovery follow-through",
    "Checked assigned blocks divided by matched blocks from applied recovery plans.",
  ],
  count: [
    "Manual count",
    "Enter the daily number of completed items, including measured zero.",
  ],
  fraction: [
    "Manual completion",
    "Enter completed items and the positive number planned on each date.",
  ],
};
export const metric = z.enum([
  "study",
  "tasks",
  "execution",
  "focus",
  "habits",
  "goal",
  "recovery",
  "count",
  "fraction",
]);
export type Metric = z.infer<typeof metric>;
export const unit = (k: Metric) =>
  k === "study" ? "min" : k === "count" ? "items" : "%";
export const manual = (k: Metric) => k === "fraction" || k === "count";
export const templates: [string, string, string, Metric][] = [
  ["Study timing", "Morning study", "Evening study", "study"],
  ["Focus length", "Short focus sessions", "Long focus sessions", "focus"],
  [
    "Planning time",
    "Plan the previous evening",
    "Plan the same morning",
    "tasks",
  ],
  ["Subject mix", "One study subject", "Multiple subjects", "execution"],
  ["Task breakdown", "Smaller tasks", "Larger tasks", "tasks"],
  ["Schedule structure", "Fixed study slots", "Flexible study slots", "goal"],
  ["Revision method", "Active recall", "Reading-based revision", "fraction"],
  [
    "Recovery order",
    "Priority-first recovery",
    "Minimal-change recovery",
    "recovery",
  ],
  [
    "Custom productivity trial",
    "Study strategy A",
    "Study strategy B",
    "count",
  ],
];
const text = z.string().trim().min(1).max(180);
export const protocol = z
  .strictObject({
    template: integer.max(8),
    title: text.max(80),
    question: text,
    hypothesis: text,
    eligibility: text,
    a: text.max(70),
    b: text.max(70),
    primary: metric,
    quiz: z
      .string()
      .regex(/^[a-zA-Z0-9_-]{1,80}$/)
      .optional(),
    secondary: metric.nullable(),
    measure: text,
    start: day,
    pairs: integer.min(2).max(28),
    gap: integer.max(1),
    method: z.enum(["blocked", "crossover", "manual"]),
    manual: z
      .string()
      .max(56)
      .regex(/^[AB]*$/),
    minimum: integer.min(2).max(28),
    threshold: z.number().positive().max(10000),
    minutes: integer.min(1).max(480),
    available: minute,
    fixed: minute,
    rest: minute,
    personal: minute,
    analysis: z.literal("assigned-mean-difference-v1"),
  })
  .superRefine((p, ctx) => {
    const fail = (message: string) => ctx.addIssue({ code: "custom", message });
    if (p.quiz && p.primary !== "fraction")
      fail("Use correct-answer proportion with an assessment.");
    if (p.a.toLowerCase() === p.b.toLowerCase())
      fail("Choose two distinct study or productivity strategies.");
    if (p.minimum > p.pairs) fail("Plan at least the minimum number of pairs.");
    if (p.secondary && (manual(p.secondary) || p.primary === p.secondary))
      fail("Choose a different automatic secondary measurement.");
    if (
      p.method === "manual"
        ? p.manual.length !== 2 * p.pairs ||
          ["A", "B"].some((a) => p.manual.split(a).length - 1 < p.minimum)
        : !!p.manual
    )
      fail(
        "Provide one A or B per date, meeting both minimums, only for manual assignment.",
      );
    if (
      p.threshold >
      (p.primary === "study" ? 1440 : p.primary === "count" ? 10000 : 100)
    )
      fail("Use a practical difference within the metric scale.");
    if (
      /\b(medication|medicine|insulin|dosage|fasting|dieting|depriv\w*|sleep|calories|supplements?|pills?)\b/i.test(
        [p.a, p.b, p.question, p.hypothesis, p.title].join(" "),
      )
    )
      fail("Use only study, planning or productivity strategies.");
  });
export type Protocol = z.infer<typeof protocol>;
export function draft(i: number, start: string): Protocol {
  const [title, a, b, primary] = templates[i];
  return {
    template: i,
    title,
    a,
    b,
    primary,
    secondary: null,
    question:
      "How does " + a.toLowerCase() + " compare with " + b.toLowerCase() + "?",
    hypothesis:
      "Strategy A will produce a higher daily outcome than strategy B.",
    eligibility: "Ordinary study days with time for either strategy.",
    measure:
      primary === "fraction"
        ? "Revision items completed out of planned items"
        : "Practice items completed",
    start,
    pairs: 8,
    gap: 0,
    method: "blocked",
    manual: "",
    minimum: 6,
    threshold: primary === "count" ? 1 : 10,
    minutes: 25,
    available: 1440,
    fixed: 0,
    rest: 480,
    personal: 120,
    analysis: "assigned-mean-difference-v1",
  };
}
export const dates = (p: Protocol) =>
  Array.from({ length: p.pairs * 2 }, (_, i) =>
    shift(p.start, i * (p.gap + 1)),
  );
export const arm = z.enum(["A", "B"]);
export const sequence = z
  .array(z.strictObject({ day, assigned: arm }))
  .min(4)
  .max(56);
export type Slot = z.infer<typeof sequence>[number];
const receipt = z.strictObject({
  version: z.literal("8.0"),
  owner: key,
  source: z.enum(["synthetic", "user-entered"]),
  revision: integer.positive(),
});
export const assignment = receipt.extend({ sequence });
const value = z.number().min(0).max(10000).nullable();
const group = z.strictObject({
  n: integer,
  missing: integer,
  assigned: integer,
  mean: value,
  median: value,
  adhered: integer,
  known: integer,
  exploratory: value,
  secondary: value,
  secondaryN: integer,
});
export const result = receipt.extend({
  a: group,
  b: group,
  effect: z.number().min(-10000).max(10000).nullable(),
  test: z
    .strictObject({
      p: z.number().min(0).max(1),
      draws: integer.min(1).max(16384),
      method: z.enum(["sampled", "exact"]),
    })
    .nullable(),
  status: z.enum([
    "NO_RESULTS",
    "INSUFFICIENT_OBSERVATIONS",
    "DESCRIPTIVE_RESULTS",
    "INCONCLUSIVE",
    "SUPPORTED_DIFFERENCE",
    "PROTOCOL_LIMITATIONS",
  ]),
  reasons: z.array(text).max(12),
  review: arm.nullable(),
});
export const observation = z.strictObject({
  followed: z.enum(["A", "B", "other"]).nullable(),
  missed: z.boolean(),
  deviation: z.boolean(),
  note: z.string().trim().max(160),
  amount: integer.max(10000).nullable(),
  total: integer.min(1).max(10000).nullable(),
});
export type Entry = z.infer<typeof observation>;
const ref = { id: key, version: integer.positive() };
export const actions = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("create"), protocol }),
  z.strictObject({ ...ref, action: z.literal("edit"), protocol }),
  z.strictObject({
    ...ref,
    action: z.literal("activate"),
    confirm: z.literal("START"),
  }),
  z.strictObject({
    ...ref,
    action: z.literal("record"),
    day,
    entry: observation,
    replace: z.boolean(),
  }),
  z.strictObject({ ...ref, action: z.literal("removeEntry"), day }),
  z.strictObject({
    ...ref,
    action: z.literal("propose"),
    confirm: z.literal("PREVIEW"),
  }),
  z.strictObject({
    ...ref,
    action: z.enum([
      "review",
      "pause",
      "resume",
      "cancel",
      "complete",
      "evaluate",
      "delete",
    ]),
  }),
]);
export type Action = z.infer<typeof actions>;
export const states = [
  "draft",
  "ready",
  "scheduled",
  "active",
  "paused",
  "completed",
  "cancelled",
  "insufficient",
  "evaluated",
] as const;
export type State = (typeof states)[number];
export const allowed: Record<State, string[]> = {
  draft: ["edit", "review", "cancel"],
  ready: ["edit", "activate", "cancel"],
  scheduled: ["pause", "cancel"],
  active: ["pause", "cancel", "record", "removeEntry", "complete"],
  paused: ["resume", "cancel", "complete"],
  completed: ["record", "removeEntry", "evaluate"],
  cancelled: [],
  insufficient: ["record", "removeEntry", "evaluate"],
  evaluated: ["record", "removeEntry", "propose"],
};
export function validEntry(p: Protocol, e: Entry) {
  if (e.missed) return !e.followed && e.amount === null && e.total === null;
  if (!e.followed) return false;
  if (p.quiz) return e.amount === null && e.total === null;
  if (p.primary === "fraction")
    return e.amount !== null && e.total !== null && e.amount <= e.total;
  if (p.primary === "count") return e.amount !== null && e.total === null;
  return e.amount === null && e.total === null;
}
export type Reading = Slot & {
  value: number | null;
  secondary: number | null;
  followed: Entry["followed"];
  deviation: boolean;
  entry?: Entry & { at: string };
  paused: boolean;
  refs: string[];
};
export type Report = Omit<z.infer<typeof result>, "owner"> & {
  asOf: string;
  digest: string;
};
export type LabItem = {
  id: string;
  version: number;
  revision: number;
  protocol: Protocol;
  state: State;
  source: string;
  seed: number;
  createdAt: string;
  approvedAt: string | null;
  rows: Reading[];
  report: Report | null;
  interruptions: number;
};
export function stateOn(state: State, start: string, today: string): State {
  return state === "scheduled" && start <= today ? "active" : state;
}
export function sequenceFits(p: Protocol, slots: Slot[]) {
  const expected = dates(p);
  return (
    expected.length === slots.length &&
    slots.every(
      (s, i) =>
        s.day === expected[i] &&
        (p.method === "manual"
          ? s.assigned === p.manual[i]
          : p.method === "crossover"
            ? s.assigned === "ABBA"[i % 4]
            : i % 2 === 0 || s.assigned !== slots[i - 1].assigned),
    )
  );
}
