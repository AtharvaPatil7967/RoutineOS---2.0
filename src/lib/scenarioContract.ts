import { z } from "zod";
import { forecastSchema } from "./forecastContract";
const natural = z.number().int().nonnegative(),
  minutes = natural.max(1440),
  rate = z.number().min(0).max(100),
  day = z.iso.date(),
  money = z.number().nonnegative(),
  amount = money.nullable();
const axis = z.enum([
  "study",
  "available",
  "fixed",
  "task",
  "rate",
  "days",
  "target",
]);
const id = z.string().regex(/^[a-zA-Z0-9_-]{1,80}$/);
export const proposalSchema = z
  .strictObject({
    key: id,
    name: z.string().trim().min(1).max(60),
    start: day,
    length: natural.min(1).max(7),
    deadline: natural.max(7),
    target: natural.min(1).max(10080).nullable(),
    days: z.array(natural.max(6)).max(7),
    study: minutes,
    policy: z.enum(["add", "replace"]),
    rate: rate.nullable(),
    opening: minutes,
    closing: minutes,
    available: minutes,
    fixed: minutes,
    rest: minutes,
    personal: minutes,
    task: minutes,
    category: z.enum([
      "work",
      "college",
      "exercise",
      "travel",
      "projects",
      "personal",
      "rest",
    ]),
    spare: minutes,
    blocks: z
      .array(
        z
          .strictObject({
            offset: natural.max(6),
            kind: z.enum(["fixed", "task", "study"]),
            at: minutes.max(1439),
            minutes: minutes.positive(),
          })
          .refine(
            (b) => b.at + b.minutes <= 1440,
            "Split overnight blocks at midnight.",
          ),
      )
      .max(12),
    low: rate.nullable(),
    high: rate.nullable(),
    iterations: natural.max(5000),
    seed: natural.max(2147483647),
    axis,
    change: z.number().int().min(-1440).max(1440),
    shock: z.enum([
      "session",
      "loss",
      "commitment",
      "defer",
      "day",
      "deadline",
    ]),
    loss: minutes,
  })
  .refine((s) => s.opening < s.closing, "The window must end after it starts.")
  .refine(
    (s) =>
      s.deadline <= s.length &&
      s.days.every((i) => i < s.length) &&
      new Set(s.days).size === s.days.length &&
      s.blocks.every((b) => b.offset < s.length),
    "Choose days and a deadline inside this period.",
  )
  .refine(
    (s) => s.low === null || s.high === null || s.low < s.high,
    "Use a lower minimum than maximum.",
  );
export type Proposal = z.infer<typeof proposalSchema>;
export const draftSchema = z.strictObject({
  version: z.literal("6.0"),
  proposals: z
    .array(proposalSchema)
    .min(1)
    .max(3)
    .refine((v) => new Set(v.map((s) => s.key)).size === v.length),
});
export const scenarioID = id;
export const operations = z.discriminatedUnion("action", [
  draftSchema.extend({ action: z.literal("run") }),
  draftSchema
    .extend({ action: z.literal("save"), id: id.optional() })
    .refine((s) => s.proposals.length === 1),
  z.strictObject({ action: z.literal("delete"), id }),
]);
const totals = z.strictObject({
  capacity: natural,
  fixed: natural,
  protected: natural,
  kept: natural,
  other: natural,
  task: natural,
  study: natural,
  proposed: natural,
  flexible: natural,
  free: natural,
  over: natural,
});
const ledger = totals
  .extend({
    day,
    elapsed: minutes,
    window: minutes,
    existing: minutes,
    preferred: z.boolean(),
    baseline: z.number().min(0).max(1440).nullable(),
    beyond: z.boolean(),
    hard: z
      .array(
        z.enum([
          "overlap",
          "fixed conflict",
          "over budget",
          "outside window",
          "elapsed task",
          "after deadline",
        ]),
      )
      .max(6),
    progress: amount,
  })
  .refine(
    (d) =>
      d.capacity <= d.window &&
      d.elapsed + d.window <= 1440 &&
      d.kept <= d.existing &&
      d.study === d.proposed + d.kept &&
      d.capacity + d.over ===
        d.fixed + d.protected + d.other + d.task + d.study + d.free &&
      (!d.over || (!d.free && d.hard.includes("over budget"))),
  );
const state = {
  completed: amount,
  shortfall: amount,
  deadline: natural.max(7),
  feasible: z.boolean(),
  violations: natural.max(43),
};
const base = z
  .strictObject({
    ...state,
    days: z.array(ledger).min(1).max(7),
    totals,
    rate: rate.nullable(),
    target: money.positive(),
    observed: money,
    due: natural,
    expired: z.boolean(),
    minutesLeft: natural.max(10080),
    aligned: natural.max(7),
  })
  .refine((b) => {
    const keys = Object.keys(b.totals) as (keyof typeof b.totals)[];
    return (
      keys.every((k) => b.totals[k] === b.days.reduce((n, d) => n + d[k], 0)) &&
      b.due === b.days.slice(0, b.deadline).reduce((n, d) => n + d.study, 0) &&
      b.violations ===
        b.days.reduce((n, d) => n + d.hard.length, Number(b.expired)) &&
      b.feasible === (b.violations === 0) &&
      (b.rate === null
        ? b.completed === null &&
          b.shortfall === (b.observed >= b.target ? 0 : null)
        : b.completed !== null &&
          Math.abs(b.completed - (b.due * b.rate) / 100) < 0.011 &&
          b.shortfall !== null &&
          Math.abs(
            b.shortfall - Math.max(0, b.target - b.observed - b.completed),
          ) < 0.011)
    );
  });
const overview = z.strictObject({
  ...state,
  planned: natural,
  free: natural,
  over: natural,
  capacity: natural,
  change: z.number().nullable(),
  gapChange: z.number().nullable(),
});
const summary = z
  .strictObject({ mean: money, median: money, p10: money, p90: money })
  .refine((s) => s.p10 <= s.median && s.median <= s.p90);
const uncertainty = z
  .strictObject({
    study: summary,
    shortfall: summary,
    hits: natural,
    seed: natural,
    iterations: natural.min(1).max(5000),
    method: z.literal("shared uniform rate"),
  })
  .refine((m) => m.hits <= m.iterations);
const result = z.strictObject({
  key: id,
  base,
  uncertainty: uncertainty.nullable(),
  sensitivity: z
    .strictObject({ axis, before: money, after: money, result: overview })
    .nullable(),
  disruption: overview,
  comparable: z.boolean(),
});
export const simulationReport = z.strictObject({
  version: z.literal("6.0"),
  feature: z.literal("1.0"),
  source: z.enum(["synthetic", "user-entered"]),
  asOf: z.iso.datetime(),
  baseline: z.literal("weekday-28-v1"),
  rate: rate.nullable(),
  matched: natural.max(28),
  maxStudy: minutes.nullable(),
  goal: forecastSchema.shape.goal,
  results: z.array(result).min(1).max(3),
});
export type SimulationReport = z.infer<typeof simulationReport>;
export const privateReport = simulationReport.extend({
  owner: z.string().regex(/^[a-f0-9]{64}$/),
});
export type Snapshot = {
  id: string;
  createdAt: string;
  asOf: string;
  stale: boolean;
  input: Proposal;
  report: SimulationReport | null;
  source: string;
};
export function advance(d: string, n: number) {
  return new Date(Date.parse(d) + 86400000 * n).toISOString().slice(0, 10);
}
export function matches(r: SimulationReport, inputs: Proposal[]) {
  const first = inputs[0];
  return (
    r.results.length === inputs.length &&
    r.results.every(
      ({ key, base: b, uncertainty: m, comparable, sensitivity }, i) => {
        const s = inputs[i];
        const equal =
          s.start === first.start &&
          s.length === first.length &&
          s.deadline === first.deadline &&
          s.target === first.target;
        return (
          comparable === equal &&
          key === s.key &&
          b.days.length === s.length &&
          s.deadline === b.deadline &&
          b.target === (s.target ?? r.goal?.target) &&
          b.observed === (s.target === null ? r.goal?.progress : 0) &&
          b.rate === (s.rate ?? r.rate) &&
          b.days.every(
            (d, j) =>
              d.day === advance(s.start, j) &&
              d.capacity <= s.available &&
              d.protected >= s.rest + s.personal &&
              (d.baseline === null ||
                (d.day > r.asOf.slice(0, 10) &&
                  d.day <= advance(r.asOf.slice(0, 10), 3))),
          ) &&
          (!sensitivity || sensitivity.axis === s.axis) &&
          (m
            ? b.feasible &&
              m.seed === s.seed &&
              m.iterations === s.iterations &&
              s.low !== null &&
              s.high !== null &&
              m.study.p90 <= b.due
            : !b.feasible || !s.iterations || s.low === null || s.high === null)
        );
      },
    )
  );
}
