import { z } from "zod";

const day = z.iso.date(),
  instant = z.iso.datetime({ offset: true });
const count = z.number().int().nonnegative().max(1100),
  minutes = z.number().min(0).max(1440),
  ratio = z.number().min(0).max(1);
const digest = z.string().regex(/^[0-9a-f]{64}$/);
const metric = z
  .strictObject({
    n: count.positive(),
    mae: z.number().nonnegative(),
    rmse: z.number().nonnegative(),
    median: z.number().nonnegative(),
  })
  .nullable();
const band = z.strictObject({
  lower: z.number().nonnegative(),
  upper: z.number().nonnegative(),
  coverage: ratio,
  n: count.min(20),
  width: z.number().nonnegative(),
});
const base = z.literal("weekday-28-v1");
const horizon = z.number().int().min(1).max(3);
const daily = z
  .strictObject({
    day,
    h: horizon,
    minutes,
    n: count.min(14),
    method: base,
    metrics: metric,
    band: band.nullable(),
    peers: count,
  })
  .refine(
    (p) =>
      p.peers <= p.n &&
      (!p.band ||
        (p.band.lower <= p.minutes &&
          p.minutes <= p.band.upper &&
          p.band.upper <= 1440 &&
          !!p.metrics &&
          p.metrics.n >= 40 + p.h - 1)),
  );
const weekly = z
  .strictObject({
    end: day,
    observed: z.number().min(0).max(8640),
    remaining: z.number().min(0).max(10080),
    total: z.number().min(0).max(10080),
    historical: z.number().min(0).max(10080),
    weeks: count.min(3).max(52),
    metrics: metric,
    band: band.nullable(),
  })
  .refine(
    (w) =>
      Math.abs(w.observed + w.remaining - w.total) < 0.001 &&
      (!w.band ||
        (w.band.lower >= w.observed &&
          w.band.lower <= w.total &&
          w.band.upper >= w.total &&
          w.band.upper <= 10080)),
  );
const model = z
  .strictObject({
    id: digest,
    status: z.enum([
      "RESEARCH_ONLY",
      "VALIDATION_FAILED",
      "BASELINE_AVAILABLE",
      "INSUFFICIENT_DATA",
      "NO_DATA",
    ]),
    trained: instant,
    active: z.literal(false),
    start: day.nullable(),
    cutoff: day.nullable(),
    baseline: z.enum(["mean", "median", "rolling", "weekday"]).nullable(),
    candidate: metric,
    reference: metric,
    coverage: ratio.nullable(),
    width: z.number().nonnegative().nullable(),
    bytes: z.number().int().min(0).max(5000),
    shadow: minutes.nullable(),
    comparing: z.boolean(),
  })
  .refine(
    (m) =>
      (!m.comparing || m.status === "RESEARCH_ONLY") &&
      (m.shadow === null || m.comparing) &&
      (m.status !== "RESEARCH_ONLY" ||
        (m.candidate &&
          m.reference &&
          m.candidate.n >= 20 &&
          m.candidate.mae < m.reference.mae &&
          m.coverage !== null &&
          m.coverage >= 0.8 &&
          m.start &&
          m.cutoff)),
  );
const alert = z.strictObject({
  code: z.enum(["stale", "sparse", "plan gap", "adherence drop", "pace gap"]),
  kind: z.enum(["forecast", "observed", "evidence"]),
  value: z.number().nonnegative(),
  reference: z.number().nonnegative(),
  n: count,
  issued: instant,
});
const dated = z.strictObject({
  day,
  actual: minutes.nullable(),
  replay: minutes.nullable(),
});
const past = z
  .strictObject({
    day,
    issued: instant,
    model: base,
    minutes,
    h: horizon,
    actual: minutes.nullable(),
    status: z.enum(["pending", "expired", "observed"]),
  })
  .refine((p) => (p.actual !== null) === (p.status === "observed"));
const goal = z
  .strictObject({
    status: z.enum([
      "insufficient",
      "reached",
      "possible shortfall",
      "feasible at past pace",
    ]),
    target: z.number().positive(),
    progress: z.number().nonnegative(),
    days: count.max(6),
    required: z.number().nonnegative().nullable(),
    gap: z.number().nonnegative(),
    rate: minutes.nullable(),
    n: count.max(28),
    measured: count.max(7),
    effective: day,
  })
  .refine(
    (g) =>
      Math.abs(g.gap - Math.max(0, g.target - g.progress)) < 0.01 &&
      (g.status === "reached") === (g.gap === 0),
  );
export const forecastSchema = z
  .strictObject({
    version: z.literal("5.0"),
    owner: digest,
    source: z.enum(["synthetic", "user-entered"]),
    asOf: instant,
    origin: day,
    generated: instant,
    model: model.nullable(),
    state: z.enum(["BASELINE_AVAILABLE", "NO_DATA", "INSUFFICIENT_DATA"]),
    first: day.nullable(),
    last: day.nullable(),
    n: count,
    matched: count,
    invalidated: z.boolean(),
    removed: count.max(30),
    sources: z.array(digest).max(6000),
    history: z.array(past).max(90),
    daily: z.array(daily).max(3),
    weekly: weekly.nullable(),
    chart: z.array(dated).length(28),
    goal: goal.nullable(),
    adherence: z
      .strictObject({
        ratio: ratio.nullable(),
        n: count.max(28),
        plan: minutes.nullable(),
      })
      .refine((a) => a.ratio === null || (a.n >= 7 && !!a.plan)),
    task: z
      .strictObject({
        method: z.enum(["entered estimate", "unavailable"]),
        minutes: minutes.nullable(),
        n: z.literal(0),
        mad: z.null(),
      })
      .refine((t) => (t.method === "unavailable") === (t.minutes === null)),
    alerts: z.array(alert).max(5),
  })
  .refine(
    (r) =>
      r.origin === r.asOf.slice(0, 10) &&
      (!r.model || r.source === "synthetic") &&
      r.daily.length === (r.state === "BASELINE_AVAILABLE" ? 3 : 0) &&
      (r.state === "NO_DATA") === (r.n === 0) &&
      r.matched <= r.n &&
      r.daily.every(
        (p, i) =>
          p.h === i + 1 && p.n === r.n && p.day === offset(r.origin, i + 1),
      ) &&
      r.chart.every((p, i) => p.day === offset(r.origin, i - 27)) &&
      r.history.every(
        (p) =>
          p.issued <= r.asOf &&
          p.day === offset(p.issued.slice(0, 10), p.h) &&
          (p.status === "pending") === p.day >= r.origin,
      ) &&
      (!r.weekly ||
        r.weekly.end ===
          offset(r.origin, 7 - new Date(r.origin).getUTCDay())) &&
      r.alerts.every((a) => a.issued === r.asOf) &&
      new Set(r.sources).size === r.sources.length,
  );
function offset(day: string, n: number) {
  return new Date(Date.parse(day) + 86400000 * n).toISOString().slice(0, 10);
}
export type Forecast = Omit<
  z.infer<typeof forecastSchema>,
  "sources" | "owner"
>;
export type ForecastAction =
  "forecast" | "issue" | "train" | "compare" | "rollback";
