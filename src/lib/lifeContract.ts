import { z } from "zod";
import { dayNumber, shift, round, type Period } from "./behavior";

export const version = "11.0";
export const categories = [
  "Routine",
  "Plan",
  "Activity",
  "Habit",
  "Focus",
  "Goal",
  "Learning",
  "Assessment",
  "Achievement",
  "Experiment",
  "Recovery",
  "Optimization",
  "Decision",
  "Milestone",
  "Simulation",
  "Memory",
] as const;
export type Category = (typeof categories)[number];
const date = z.iso.date().refine((d) => d >= "1900-01-01" && d <= "2200-12-31");
const id = z.string().regex(/^[\w-]{1,100}$/);
const text = z.string().trim().min(1).max(600);
const title = text.max(100);
const span = z.enum(["week", "month"]);
const range = { start: date, end: date };
const valid = (p: Period) =>
  p.start <= p.end && dayNumber(p.end) - dayNumber(p.start) < 1100;
export const querySchema = z.discriminatedUnion("view", [
  z
    .strictObject({
      view: z.literal("timeline"),
      ...range,
      direction:z.enum(["recent","oldest"]).optional(),
      category: z.enum(categories).optional(),
      search: z.string().trim().max(80).default(""),
      link: id.optional(),
      group: z.enum(["day", "week", "month"]).default("day"),
      page: z.coerce.number().int().min(1).max(2000).default(1),
    })
    .refine(valid),
  z
    .strictObject({
      view: z.literal("compare"),
      ...range,
      from: date,
      to: date,
    })
    .refine((x) => valid(x) && valid({ start: x.from, end: x.to })),
  z.strictObject({ view: z.literal("replay"), date }),
  z.strictObject({ view: z.literal("review"), date, span }),
  z.strictObject({ view: z.literal("archive"), id: id.optional() }),
  z.strictObject({ view: z.enum(["summary", "journal"]) }),
]);
export type Query = z.infer<typeof querySchema>;
export const draft = z
  .strictObject({
    title,
    category: title.max(40),
    date,
    context: text,
    alternatives: z.array(title).min(2).max(6),
    choice: title,
    reason: text,
    expectation: text,
    assumptions: z.string().trim().max(600),
    criteria: text,
    review: date,
    method: z.enum(["Manual", "Study minutes", "Assessment score"]),
    target: z.number().positive().max(525600).optional(),
    quiz: id.optional(),
    links: z.array(id).max(12),
  })
  .refine(
    (d) =>
      d.review >= d.date &&
      dayNumber(d.review) - dayNumber(d.date) < 366 &&
      new Set(d.links).size === d.links.length &&
      new Set(d.alternatives).size === d.alternatives.length &&
      d.alternatives.includes(d.choice) &&
      (d.method === "Manual"
        ? !d.target && !d.quiz
        : d.method === "Study minutes"
          ? !!d.target && !d.quiz
          : !!d.quiz && !!d.target && d.target <= 100),
  );
export type Draft = z.infer<typeof draft>;
const change = { id, version: z.number().int().positive() };
const ratings = [
  "Met",
  "Not met",
  "Inconclusive",
  "Insufficient data",
] as const;
export type Rating = (typeof ratings)[number];
export const actionSchema = z.discriminatedUnion("action", [
  z.strictObject({
    action: z.literal("milestone"),
    date,
    title,
    description: text,
    link: id.optional(),
  }),
  z.strictObject({ action: z.literal("create"), draft }),
  z.strictObject({ action: z.literal("edit"), ...change, draft }),
  z.strictObject({
    action: z.literal("revise"),
    ...change,
    draft,
    reason: text,
  }),
  z.strictObject({
    action: z.enum(["decide", "archive", "cancel", "candidate"]),
    ...change,
  }),
  z.strictObject({
    action: z.literal("delete"),
    ...change,
    confirm: z.literal("DELETE"),
  }),
  z.strictObject({
    action: z.literal("outcome"),
    ...change,
    observation: text,
    execution: z.enum([
      "Followed",
      "Partly followed",
      "Not followed",
      "Unknown",
    ]),
    rating: z.enum(ratings).optional(),
  }),
  z.strictObject({
    action: z.literal("save"),
    date,
    span,
    revision: z.string().length(64),
  }),
]);
export type Action = z.infer<typeof actionSchema>;
export type Evaluation = {
  status: Rating;
  method: string;
  result: number | null;
  refs: string[];
  limit: string;
};
export type Outcome = Evaluation & {
  observation: string;
  execution: string;
  at: string;
};
export type Decision = {
  draft: Draft;
  outcome?: Outcome;
  history: { draft: Draft; outcome?: Outcome; reason: string; at: string }[];
};
export type Event = {
  id: string;
  owner: string;
  source: string;
  version: string;
  category: Category;
  entity: string;
  ref: string;
  date: string;
  at: string | null;
  created: string | null;
  duration: number | null;
  status:
    "Observed" | "Planned" | "Hypothetical" | "Recommendation" | "Recorded";
  description: string;
  links: string[];
  evidence: string[];
  value?: number;
  metric?: string;
};
export type Plan = {
  study: number | null;
  exercise: number | null;
  sleep: number | null;
  distance: number | null;
};
export type Day = {
  date: string;
  study: number | null;
  exercise: number | null;
  sleep: number | null;
  distance: number | null;
  planned: Plan | null;
  original: Plan | null;
  blocks: { label: string; kind: string; minutes: number; done: boolean }[];
  deferred: string[];
  focus: number | null;
  habits: number;
  done: number;
  logged: boolean;
  goalMet: number;
  goals: number;
  limit: string[];
};
export const blankDay = (date: string): Day => ({
  date,
  study: null,
  exercise: null,
  sleep: null,
  distance: null,
  planned: null,
  original: null,
  blocks: [],
  deferred: [],
  focus: null,
  habits: 0,
  done: 0,
  logged: false,
  goalMet: 0,
  goals: 0,
  limit: [],
});
export function period(date: string, span: "week" | "month"): Period {
  if (span === "week") {
    const start = shift(date, -((new Date(date).getUTCDay() + 6) % 7));
    return { start, end: shift(start, 6) };
  }
  const start = date.slice(0, 7) + "-01";
  return { start, end: shift(shift(start, 32).slice(0, 7) + "-01", -1) };
}
export const inPeriod = (date: string, p: Period) =>
  date >= p.start && date <= p.end;
export function order(events: Event[]) {
  return [...new Map(events.map((e) => [e.id, e])).values()].sort(
    (a, b) =>
      a.date.localeCompare(b.date) ||
      Number(a.at === null) - Number(b.at === null) ||
      (a.at ?? "").localeCompare(b.at ?? "") ||
      a.category.localeCompare(b.category) ||
      a.id.localeCompare(b.id),
  );
}
export function page(events: Event[], q: Extract<Query, { view: "timeline" }>) {
  const matches = order(
    events.filter(
      (e) =>
        inPeriod(e.date, q) &&
        (!q.category || e.category === q.category) &&
        (!q.link || e.links.includes(q.link)) &&
        e.description.toLowerCase().includes(q.search.toLowerCase()),
    ),
  );
  if(q.direction==="recent")matches.sort((a,b)=>b.date.localeCompare(a.date))
  const groups: Record<
    string,
    { events: number; dates: number; study: number | null; measured: number }
  > = {};
  const seen = new Set<string>();
  for (const e of matches) {
    const key = q.group === "day" ? e.date : period(e.date, q.group).start;
    const g = (groups[key] ??= {
      events: 0,
      dates: 0,
      study: null,
      measured: 0,
    });
    g.events++;
    if (!seen.has(e.date)) {
      g.dates++;
      seen.add(e.date);
    }
    if (e.metric === "study" && e.duration !== null) {
      g.study = (g.study ?? 0) + e.duration;
      g.measured++;
    }
  }
  return {
    events: matches.slice(12 * (q.page - 1), 12 * q.page),
    groups,
    total: matches.length,
    page: q.page,
  };
}
export const measures = [
  "study",
  "exercise",
  "sleep",
  "distance",
  "focus",
] as const;
export function totals(rows: Day[], p: Period) {
  const days = rows.filter((r) => inPeriod(r.date, p));
  const blocks = days
    .flatMap((r) => r.blocks)
    .filter((x) => x.kind !== "break");
  const stats = measures.map((k) => {
    const values = days.flatMap((x) => (x[k] === null ? [] : [x[k]]));
    return {
      k,
      n: values.length,
      sum: values.length ? round(values.reduce((a, b) => a + b, 0)) : null,
    };
  });
  const paired = days.filter(
    (x) => x.study !== null && x.planned?.study != null,
  );
  return {
    start: p.start,
    end: p.end,
    days: dayNumber(p.end) - dayNumber(p.start) + 1,
    logged: days.filter((x) => x.logged).length,
    stats,
    tasks: blocks.length,
    checked: blocks.filter((x) => x.done).length,
    habits: days.reduce((s, x) => s + x.habits, 0),
    done: days.reduce((s, x) => s + x.done, 0),
    goals: days.reduce((s, x) => s + x.goals, 0),
    met: days.reduce((s, x) => s + x.goalMet, 0),
    paired: paired.length,
    difference: paired.length
      ? paired.reduce((s, x) => s + x.study! - x.planned!.study!, 0)
      : null,
  };
}
export function compare(
  first: ReturnType<typeof totals>,
  second: ReturnType<typeof totals>,
  today: string,
) {
  const complete =
    first.end < today &&
    second.end < today &&
    (first.end < second.start || second.end < first.start);
  const changes = first.stats.map((a, i) => {
    const b = second.stats[i];
    return complete && a.n === first.days && b.n === second.days
      ? round(b.sum! / b.n - a.sum! / a.n)
      : null;
  });
  return { first, second, changes };
}
export function evaluate(
  d: Draft,
  values: { date: string; value: number; ref: string }[],
  today: string,
  manual?: Rating,
): Evaluation {
  if (d.method === "Manual")
    return {
      status: manual ?? "Insufficient data",
      method: d.method,
      refs: [],
      result: null,
      limit:
        "User assessment against the written criterion. No independent verification.",
    };
  const rows = values.filter(
    (x) => x.date >= d.date && x.date <= d.review && x.date <= today,
  );
  const study = d.method === "Study minutes";
  const result = rows.length
    ? study
      ? rows.reduce((s, x) => s + x.value, 0)
      : Math.max(...rows.map((x) => x.value))
    : null;
  const complete =
    today > d.review &&
    (!study ||
      new Set(rows.map((x) => x.date)).size ===
        dayNumber(d.review) - dayNumber(d.date) + 1);
  return {
    method: d.method,
    result,
    refs: rows.map((x) => x.ref),
    status:
      result === null
        ? "Insufficient data"
        : result >= d.target!
          ? "Met"
          : complete
            ? "Not met"
            : "Inconclusive",
    limit:
      (study
        ? "Sum of recorded study minutes. Missing dates can hide progress."
        : "Best scored attempt on the specified version.") +
      " Same-day ordering is unknown. This does not measure decision quality or causation.",
  };
}
export const transitions: Record<string, string[]> = {
  DRAFT: ["edit", "decide", "cancel"],
  DECIDED: ["outcome", "revise", "cancel"],
  REVISED: ["outcome", "revise", "cancel"],
  REVIEWED: ["revise", "archive", "candidate"],
  CANCELLED: ["archive"],
};
export function stage(state: string, review: string, day: string) {
  return ["DECIDED", "REVISED"].includes(state) && review <= day
    ? "AWAITING_REVIEW"
    : state;
}
