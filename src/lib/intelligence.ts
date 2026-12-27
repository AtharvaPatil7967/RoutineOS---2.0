import "server-only";
import { forecastSchema, type ForecastAction } from "./forecastContract";
import { createHmac, createHash } from "node:crypto";
import { twinSchema } from "./twinContract";
import { z } from "zod";
import type { Prisma } from "@prisma/client";
import db from "./db";
import { shift } from "./behavior";
import { completedBlocks } from "./dayView";
import { blockList, planFields } from "./planBlocks";

const digest = z.string().regex(/^[a-f0-9]{64}$/);
const count = z.number().int().nonnegative().max(6000);
const sourceType = z.enum(["synthetic", "user-entered"]);
const readiness = z.enum([
  "NO DATA",
  "INSUFFICIENT DATA",
  "DESCRIPTIVE ANALYTICS AVAILABLE",
  "CANDIDATE FOR BASELINE EVALUATION",
  "BLOCKED",
]);
const quality = z.enum(["valid", "invalid", "review"]);
const tasks = z
  .array(
    z.strictObject({
      task: z.string().max(64),
      status: readiness,
      support: count,
      need: z.string().max(100),
    }),
  )
  .length(10);
const nullableDate = z.iso.date().nullable();
const amount = z.number().nullable();
const goal = z.strictObject({
  target: z.number().positive(),
  progress: amount,
  remaining: amount,
  daysLeft: count,
  observedDays: count,
  pace: amount,
  observedRate: amount,
});
const features = z.strictObject({
  weekday: count,
  weekend: z.boolean(),
  isoWeek: count,
  month: count,
  studyMinutes: amount,
  studyDays: count,
  studyStd: amount,
  subjects: z.record(digest, z.number()).nullable(),
  plannedMinutes: amount,
  actualMinutes: amount,
  planRatio: amount,
  planDelta: amount,
  incomplete: amount,
  checkedRate: amount,
  matchedPlans: count,
  planMAE: amount,
  habitRate: amount,
  habitChecks: count,
  habitMissing: amount,
  habitCheckDays: count,
  completedSessions: amount,
  focusMinutes: amount,
  focusMean: amount,
  cancelled: amount,
  sleepMinutes: amount,
  exerciseMinutes: amount,
  exerciseRate: amount,
  bedtimeShift: amount,
  wakeShift: amount,
  goals: z.record(z.string().regex(/^[A-Z_]+$/), goal).nullable(),
  observationCount: count,
  missingDays: count,
  coverage: z.number().min(0).max(1),
  freshness: count.nullable(),
  studyCoverage: amount,
  pairedDays: count,
  studyMean7: amount,
  studyMean14: amount,
  studyMean30: amount,
  studyCount7: count,
  studyCount14: count,
  studyCount30: count,
  availableFeatures: count,
});
const version = {
  schemaVersion: z.literal("1"),
  featureVersion: z.literal("1.0"),
};
const response = z.strictObject({
  ...version,
  owner: digest,
  source: sourceType,
  start: z.iso.date(),
  end: z.iso.date(),
  zone: z.literal("UTC"),
  asOf: z.iso.datetime(),
  computationId: digest,
  status: z.enum(["invalid", "ok"]),
  accepted: count,
  issues: z
    .array(
      z.strictObject({
        sourceId: z.string().regex(/^[a-f0-9]{16}$/),
        index: count,
        category: z.string().max(40),
        severity: z.enum(["warning", "error", "excluded"]),
        reason: z.string().max(110),
        remediation: z.string().max(110),
      }),
    )
    .max(18000),
  quality: z.strictObject({
    status: quality,
    categories: z.array(z.string().max(24)).max(15),
    first: nullableDate,
    last: nullableDate,
    labels: count,
    tasks,
    featureCount: count,
    accepted: count,
  }),
  evidence: z.strictObject({
    kind: z.literal("deterministic"),
    sources: z.array(digest).max(6000),
    observed: count,
    computedAt: z.iso.datetime({ offset: true }),
    missing: count,
    freshness: count.nullable(),
    quality,
  }),
  features,
});
type Result = z.infer<typeof response>;
export type Owner = { id: string; email: string };
export type Tx = Prisma.TransactionClient;
const token = () => process.env.ROUTINEOS_COMPUTE_TOKEN;
export function local() {
  const base = process.env.ROUTINEOS_COMPUTE_URL;
  const key = token();
  if (
    !base ||
    !/^http:\/\/127\.0\.0\.1:[1-9]\d{3,4}$/.test(base) ||
    !key ||
    !digest.safeParse(key).success ||
    process.env.VERCEL
  )
    throw Error("disabled");
  const dbUrl = new URL(process.env.DATABASE_URL ?? "");
  if (
    dbUrl.hostname !== "127.0.0.1" ||
    !["/routineos_test", "/postgres"].includes(dbUrl.pathname) ||
    dbUrl.search ||
    dbUrl.protocol !== "postgresql:"
  )
    throw Error("local only");
  return { base, key };
}
export async function request(path: string, body?: string, grant?: string) {
  const { base, key } = local();
  const result = await fetch(base + "/internal/v1/" + path, {
    headers: {
      Authorization: "Bearer " + key,
      ...(grant
        ? {
            "X-Model-Grant": createHmac("sha256", key)
              .update("forecast:" + grant)
              .digest("hex"),
          }
        : {}),
      "Content-Type": "application/json",
    },
    body,
    method: body ? "POST" : "GET",
    signal: AbortSignal.timeout(4000),
    cache: "no-store",
    redirect: "error",
  });
  const length = Number(result.headers.get("content-length"));
  if (!result.ok || !length || length > 4000000) throw Error("service");
  return result.json() as Promise<unknown>;
}
export async function healthy() {
  try {
    return z
      .strictObject({ ...version, status: z.literal("ready") })
      .safeParse(await request("readiness")).success;
  } catch {
    return false;
  }
}
export function identity(user: Owner) {
  const { key } = local();
  const id = (value: string) =>
    createHmac("sha256", key)
      .update(user.id + "|" + value)
      .digest("hex");
  const source =
    user.email.endsWith("@demo.routine.invalid") ||
    process.env.ROUTINEOS_SYNTHETIC_FIXTURE === "1"
      ? "synthetic"
      : "user-entered";
  return { id, owner: id("owner"), source } as const;
}
export class CapacityError extends Error {}
export async function collect(
  tx: Tx,
  user: Owner,
  asOf: string,
  twinDays?: number,
) {
  const { id, owner, source } = identity(user);
  const end = asOf.slice(0, 10),
    start = shift(end, 1 - (twinDays ?? 1100)),
    userId = user.id;
  const date = { gte: start, lte: end };
  const base = (kind: string, key: string, day: string, when?: Date) => ({
    kind,
    id: id(kind + ":" + key),
    day,
    owner,
    source,
    zone: "UTC",
    knownAt: when?.toISOString() ?? asOf,
  });
  const routines = await tx.dailyRoutine.findMany({
    where: { userId, date },
    orderBy: { date: "asc" },
    take: 1101,
    select: {
      id: true,
      date: true,
      status: true,
      updatedAt: true,
      studyMinutes: true,
      studyHours: true,
      studySubject: true,
      totalSleepHours: true,
      nightSleepHours: true,
      afternoonSleepHours: true,
      bedtime: true,
      wakeTime: true,
      runDistanceKm: true,
      runDurationMinutes: true,
      workoutDurationMinutes: true,
      hobbyCompleted: true,
    },
  });
  const plans = await tx.dailyPlan.findMany({
    where: { userId, date },
    orderBy: { date: "asc" },
    take: 1101,
    select: {
      date: true,
      id: true,
      updatedAt: true,
      plannedStudyHours: true,
      customFields: true,
    },
  });
  const habits = await tx.habit.findMany({
    where: { userId, startDate: { lte: end } },
    orderBy: { id: "asc" },
    take: 401,
    select: { id: true, weekdays: true, paused: true, startDate: true },
  });
  const checks = await tx.habitCheck.findMany({
    where: { habit: { userId }, date },
    orderBy: [{ date: "asc" }, { habitId: "asc" }],
    take: 6001,
  });
  const sessions = await tx.focusSession.findMany({
    where: { userId, date, mode: "focus" },
    take: 6001,
    orderBy: { id: "asc" },
    select: { date: true, id: true, state: true, minutes: true },
  });
  const goals = await tx.goal.findMany({
    where: { userId },
    take: 101,
    orderBy: { id: "asc" },
    select: {
      id: true,
      type: true,
      period: true,
      updatedAt: true,
      targetValue: true,
      revisions: {
        where: { effectiveDate: { lte: end } },
        orderBy: { effectiveDate: "desc" },
        take: twinDays ? 1102 : 1,
      },
      _count: { select: { revisions: true } },
    },
  });
  if (
    habits.length > 400 ||
    goals.length > 100 ||
    plans.length > 1100 ||
    routines.length > 1100
  )
    throw new CapacityError();
  const rows = [
    ...routines.map((r) => ({
      ...base("routine", r.id, r.date, r.updatedAt),
      status: r.status,
      studyMinutes: r.studyMinutes,
      studyHours: r.studyHours,
      subjectKey: r.studySubject?.trim()
        ? id("subject:" + r.studySubject.trim())
        : null,
      sleepHours: r.totalSleepHours,
      nightHours: r.nightSleepHours,
      napHours: r.afternoonSleepHours,
      bedtime: r.bedtime,
      wake: r.wakeTime,
      runKm: r.runDistanceKm,
      runMinutes: r.runDurationMinutes,
      workoutMinutes: r.workoutDurationMinutes,
      hobby: r.hobbyCompleted,
    })),
    ...plans.map((p) => {
      const raw = planFields(p.customFields);
      const b = blockList.safeParse(raw.timeBlocks ?? []);
      const done = completedBlocks(p.customFields, b.success ? b.data : []);
      return {
        ...base("plan", p.id, p.date, p.updatedAt),
        studyHours: p.plannedStudyHours,
        tasks: b.success
          ? b.data.map((task, i) => ({
              minutes: task.minutes,
              category: task.kind,
              done: done[i],
            }))
          : null,
      };
    }),
    ...habits.map((h) => ({
      ...base("habit", h.id, h.startDate),
      weekdays: h.weekdays,
      paused: h.paused,
    })),
    ...checks.map((c) => ({
      ...base("check", c.habitId + ":" + c.date, c.date),
      habit: id("habit:" + c.habitId),
      state: c.state,
    })),
    ...sessions.map((s) => ({
      ...base("focus", s.id, s.date),
      minutes: s.minutes,
      state: s.state,
    })),
    ...goals.flatMap((g) => {
      if (twinDays && g.revisions.length) {
        // Keep all in-window changes and one target in force at the left edge.
        const prior = g.revisions.findIndex((r) => r.effectiveDate <= start);
        return g.revisions
          .slice(0, prior < 0 ? undefined : prior + 1)
          .map((r) => ({
            ...base(
              "goal",
              g.id + ":" + r.effectiveDate,
              r.effectiveDate,
              g.updatedAt,
            ),
            period: g.period,
            metric: g.type,
            target: r.targetValue,
          }));
      }
      const revision = g.revisions[0];
      if (!revision && g._count.revisions) return [];
      const day =
        revision?.effectiveDate ?? g.updatedAt.toISOString().slice(0, 10);
      return [
        {
          ...base("goal", g.id, day, g.updatedAt),
          period: g.period,
          metric: g.type,
          target: revision?.targetValue ?? g.targetValue,
        },
      ];
    }),
  ];
  const body = JSON.stringify({
    owner,
    source,
    asOf,
    start,
    zone: "UTC",
    schemaVersion: "1",
    rows,
  });
  if (rows.length > 6000 || Buffer.byteLength(body) > 2000000)
    throw new CapacityError();
  return {
    body,
    ids: new Set(rows.map((r) => r.id)),
    owner,
    source,
    start,
    end,
  };
}
function view(r: Result) {
  const f = r.features,
    q = r.quality;
  return {
    source: r.source,
    asOf: r.asOf,
    start: r.start,
    end: r.end,
    version: r.featureVersion,
    quality: q.status,
    first: q.first,
    last: q.last,
    categories: q.categories,
    observed: f.observationCount,
    missing: f.missingDays,
    coverage: f.coverage,
    freshness: f.freshness,
    available: f.availableFeatures,
    total: q.featureCount,
    accepted: q.accepted,
    tasks: q.tasks,
    issues: [...new Set(r.issues.map((i) => i.remediation))],
  };
}
export async function scope(tx: Tx, user: Owner) {
  await tx.$queryRaw`SELECT set_config('routineos.owner_id',${user.id},true)`;
}
export async function saved(user: Owner) {
  if (!(await healthy())) return { online: false, report: null };
  const { owner, source } = identity(user);
  return db.$transaction(async (tx) => {
    await scope(tx, user);
    const row = await tx.intelligenceSnapshot.findUnique({
      where: { userId: user.id },
    });
    const parsed = response.safeParse(row?.result);
    return {
      online: true,
      report:
        parsed.success &&
        parsed.data.owner === owner &&
        parsed.data.source === source
          ? view(parsed.data)
          : null,
    };
  });
}
export async function build(user: Owner) {
  const asOf = new Date().toISOString();
  const data = await db.$transaction((tx) => collect(tx, user, asOf), {
    isolationLevel: "RepeatableRead",
  });
  const started = performance.now();
  const payload = await request("features/build", data.body);
  const computeMs = performance.now() - started;
  const result = response.parse(payload);
  if (
    result.owner !== data.owner ||
    result.source !== data.source ||
    result.start !== data.start ||
    result.end !== data.end ||
    result.asOf !== asOf ||
    result.evidence.sources.length !== result.accepted ||
    result.evidence.sources.some((s) => !data.ids.has(s)) ||
    result.quality.status !== result.evidence.quality
  )
    throw Error("mismatch");
  if (result.status === "ok") {
    await db.$transaction(async (tx) => {
      await scope(tx, user);
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtextextended(${user.id},311))::text`;
      if ((await collect(tx, user, asOf)).body !== data.body)
        throw Error("changed");
      const value = {
        featureVersion: result.featureVersion,
        asOf: new Date(asOf),
        source: result.source,
        computationId: result.computationId,
        result,
      };
      await tx.intelligenceSnapshot.upsert({
        where: { userId: user.id },
        create: { userId: user.id, ...value },
        update: value,
      });
    });
  }
  return { online: true, report: view(result), computeMs };
}
const profileResponse = response.extend({ twin: twinSchema });
export function profileFingerprint(body: string) {
  const rows = JSON.parse(body).rows;
  return createHash("sha256")
    .update(JSON.stringify(rows, (k, v) => (k === "knownAt" ? undefined : v)))
    .digest("hex");
}
export async function behavioralProfile(user: Owner, days: number) {
  const asOf = new Date().toISOString();
  const read = () =>
    db.$transaction((tx) => collect(tx, user, asOf, days), {
      isolationLevel: "RepeatableRead",
    });
  const data = await read();
  const result = profileResponse.parse(
    await request("behavioral/profile", data.body),
  );
  const { twin, evidence } = result;
  const projection = new Map<string, { day: string; kind: string }>(
    JSON.parse(data.body).rows.map(
      (r: { id: string; day: string; kind: string }) => [r.id, r],
    ),
  );
  if (
    result.owner !== data.owner ||
    result.source !== data.source ||
    result.start !== data.start ||
    result.end !== data.end ||
    result.asOf !== asOf ||
    result.quality.status !== evidence.quality ||
    result.quality.accepted !== result.accepted ||
    result.accepted !== twin.sources.length ||
    evidence.sources.length !== result.accepted ||
    new Set(evidence.sources).size !== result.accepted ||
    evidence.sources.some((id, i) => {
      const r = projection.get(id);
      return (
        !r || r.kind !== twin.sources[i].kind || r.day !== twin.sources[i].day
      );
    }) ||
    twin.findings.some(
      (f) =>
        f.source !== result.source ||
        f.asOf !== asOf ||
        f.createdAt !== evidence.computedAt ||
        f.start < data.start ||
        f.end > data.end,
    ) ||
    twin.trend.some((d) => d.day < data.start || d.day > data.end) ||
    (result.status === "invalid") !== (twin.state === "invalid")
  )
    throw Error("mismatch");
  if ((await read()).body !== data.body) throw Error("changed");
  return {
    ...view(result),
    computedAt: evidence.computedAt,
    revision: result.computationId,
    inputFingerprint: profileFingerprint(data.body),
    twin: result.status === "invalid" ? null : twin,
  };
}
export type ProfileView = Awaited<ReturnType<typeof behavioralProfile>>;
export type ReadinessView = ReturnType<typeof view>;

export class ForecastInputError extends Error {}
export async function forecastReport(user: Owner, action: ForecastAction) {
  const asOf = new Date().toISOString();
  const read = () =>
    db.$transaction(
      async (tx) => {
        const data = await collect(tx, user, asOf, 1100);
        const tomorrow = await tx.dailyPlan.findFirst({
          where: {
            userId: user.id,
            date: shift(data.end, 1),
            updatedAt: { lte: new Date(asOf) },
          },
          select: { plannedStudyHours: true, customFields: true },
        });
        const raw = planFields(tomorrow?.customFields ?? null);
        const blocks = blockList.safeParse(raw.timeBlocks ?? []);
        const tasks = blocks.success ? blocks.data : [];
        const study = tasks
          .filter((t) => t.kind === "study")
          .reduce((n, t) => n + t.minutes, 0);
        const minutes =
          tomorrow?.plannedStudyHours == null
            ? study || null
            : Math.round(tomorrow.plannedStudyHours * 60);
        const nextPlan =
          !blocks.success || (tasks.length && minutes !== study)
            ? null
            : minutes;
        const estimate = tasks.find((t) => t.kind !== "break")?.minutes ?? null;
        const body = JSON.stringify({
          ...JSON.parse(data.body),
          nextPlan,
          estimate,
        });
        if (Buffer.byteLength(body) > 2000000) throw new CapacityError();
        return { ...data, body, nextPlan, estimate };
      },
      { isolationLevel: "RepeatableRead" },
    );
  const controlled = ["train", "compare", "rollback"].includes(action);
  const data = await read();
  if (controlled && data.source !== "synthetic") throw new ForecastInputError();
  const result = forecastSchema.parse(
    await request(
      (controlled ? "models/" : "predict/") + action,
      data.body,
      controlled ? action : undefined,
    ),
  );
  const { owner, sources, ...report } = result;
  if (
    owner !== data.owner ||
    report.source !== data.source ||
    report.asOf !== asOf ||
    report.origin !== data.end ||
    report.adherence.plan !== data.nextPlan ||
    report.task.minutes !== data.estimate ||
    sources.some((id) => !data.ids.has(id)) ||
    report.n > sources.length ||
    (await read()).body !== data.body
  )
    throw Error("inconsistent projection");
  return report;
}
