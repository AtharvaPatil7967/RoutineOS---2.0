import "server-only";
import { createHash } from "node:crypto";
import type { PersonalExperiment } from "@prisma/client";
import { study } from "./behavior";
import { unpack, PlanError } from "./optimization";
import { capacity, type Packet } from "./optimizationContract";
import {
  dates,
  type Entry,
  type LabItem,
  type Metric,
  type Protocol,
  type Reading,
  type Slot,
  type State,
  protocol,
  stateOn,
  sequence,
  sequenceFits,
} from "./labContract";
import type { Tx } from "./intelligence";

type Stored = PersonalExperiment;
export const hash = (data: unknown) =>
  createHash("sha256").update(JSON.stringify(data)).digest("hex");
const hours = (v: number | null | undefined) => Math.round((v ?? 0) * 60);
const pct = (n: number, d: number) =>
  d ? Math.min(100, Math.round((1000000 * n) / d) / 10000) : null;
export const today = () => new Date().toISOString().slice(0, 10);
export function requireLab(ok: unknown, msg: string, status = 409): asserts ok {
  if (!ok) throw new PlanError(status, msg);
}
export function unpackLab(r: Stored) {
  const { seed, ...draft } = r.protocol as unknown as Protocol & {
    seed: number;
  };
  const p = protocol.parse(draft),
    state = stateOn(r.state as State, p.start, today());
  const history = r.history as unknown as { protocol: Protocol; at: string }[],
    pauses = r.pauses as unknown as { from: string; to: string | null }[];
  const entries = r.entries as unknown as Record<
    string,
    Entry & { at: string }
  >;
  const slots: Slot[] =
    state === "draft" || !(r.sequence as unknown[]).length
      ? []
      : sequence.parse(r.sequence);
  requireLab(
    !slots.length || sequenceFits(p, slots),
    "Assignment integrity check failed.",
  );
  return {
    seed,
    p,
    state,
    entries,
    slots,
    pauses,
    revision: history.length + 1,
    history,
  };
}
export async function constraints(tx: Tx, r: Stored, p: Protocol) {
  const all = dates(p),
    now = new Date(),
    current = today();
  requireLab(
    p.start >= current &&
      Date.parse(p.start) - Date.parse(current) <= 90 * 86400000,
    "Choose a start within the next 90 UTC days.",
    400,
  );
  const others = await tx.personalExperiment.findMany({
    where: {
      userId: r.userId,
      id: { not: r.id },
      state: { in: ["active", "scheduled", "paused"] },
    },
    select: { sequence: true },
  });
  const taken = new Set(
    others.flatMap((x) => sequence.parse(x.sequence).map((s) => s.day)),
  );
  const plans = await tx.dailyPlan.findMany({
    where: { userId: r.userId, date: { in: all } },
  });
  for (const day of all) {
    requireLab(
      !taken.has(day),
      "Another approved experiment already uses " + day + ".",
    );
    const plan = plans.find((x) => x.date === day);
    const { blocks, checked, meta } = unpack(plan);
    const spent = (kind: string) =>
      blocks.reduce(
        (v, b, i) => v + (!checked[i] && b.kind === kind ? b.minutes : 0),
        0,
      );
    const start = Math.max(
      day === current ? Math.ceil((+now - Date.parse(day)) / 60000) : 0,
      meta?.opening ?? 0,
    );
    const busy = (meta?.busy ?? [])
      .filter((b) => b.end > start)
      .map((b) => ({ ...b, start: Math.max(start, b.start) }))
      .sort((a, b) => a.start - b.start);
    const end = meta?.closing ?? 1440;
    requireLab(
      busy.every(
        (b, i) =>
          b.start >= (busy[i - 1]?.end ?? start) &&
          b.end <= end &&
          b.end > b.start,
      ),
      "Conflicting fixed time on " + day,
    );
    const free = capacity({
      start,
      end,
      available: Math.min(p.available, meta?.available ?? 1440),
      rest: Math.max(p.rest, hours(plan?.plannedSleepHours), meta?.rest ?? 0),
      personal: Math.max(p.personal, meta?.personal ?? 0),
      fixed: p.fixed + (meta?.fixed ?? 0),
      busy,
      slots: 0,
      room: 1440,
      reserved:
        Math.max(spent("study"), hours(plan?.plannedStudyHours)) +
        Math.max(spent("exercise"), plan?.plannedWorkoutMinutes ?? 0) +
        spent("personal") +
        spent("break"),
    });
    requireLab(
      free >= p.minutes,
      day +
        " has " +
        Math.max(0, free) +
        " spare minutes. Both strategies need " +
        p.minutes +
        ". Check existing plans and reserves.",
    );
  }
}
export async function readings(tx: Tx, r: Stored): Promise<LabItem> {
  const { seed, p, state, entries, slots, pauses, revision } = unpackLab(r);
  const current = today(),
    userId = r.userId;
  const past = slots.filter(
    (s) =>
      s.day <= current &&
      r.approvedAt &&
      s.day >= r.approvedAt.toISOString().slice(0, 10),
  );
  const date = { in: past.map((s) => s.day) },
    where = { userId, date };
  const uses = (...ks: Metric[]) =>
    ks.includes(p.primary) || (!!p.secondary && ks.includes(p.secondary));
  const routines =
    past.length && uses("study", "goal", "execution")
      ? await tx.dailyRoutine.findMany({
          where: { ...where, status: { not: "PLANNED" } },
          select: {
            id: true,
            date: true,
            studyHours: true,
            studyMinutes: true,
            updatedAt: true,
          },
        })
      : [];
  const plans =
    past.length && uses("tasks", "recovery", "execution")
      ? await tx.dailyPlan.findMany({ where })
      : [];
  const focus =
    past.length && uses("focus")
      ? await tx.focusSession.findMany({
          where: {
            ...where,
            mode: "focus",
            state: { in: ["complete", "cancelled"] },
          },
          select: { id: true, date: true, state: true },
          orderBy: { id: "asc" },
          take: 6001,
        })
      : [];
  const checks =
    past.length && uses("habits")
      ? await tx.habitCheck.findMany({
          where: { habit: { userId }, date, state: { in: ["done", "missed"] } },
          orderBy: [{ habitId: "asc" }, { date: "asc" }],
          take: 6001,
        })
      : [];
  const goal =
    past.length && uses("goal")
      ? await tx.goal.findFirst({
          where: { userId, period: "DAILY", type: "STUDY_HOURS" },
          include: {
            revisions: { orderBy: { effectiveDate: "desc" }, take: 1001 },
          },
        })
      : null;
  const recoveries =
    past.length && uses("recovery")
      ? await tx.planProposal.findMany({
          where: { userId, source: r.source, status: "applied" },
          select: { id: true, payload: true, decision: true },
          orderBy: { id: "asc" },
          take: 101,
        })
      : [];
  requireLab(
    focus.length <= 6000 &&
      checks.length <= 6000 &&
      (goal?.revisions.length ?? 0) <= 1000 &&
      recoveries.length <= 100,
    "Observation source limit exceeded.",
    413,
  );
  const scores =
    p.quiz && past.length && r.approvedAt
      ? await tx.learningRecord.findMany({
          where: {
            ...where,
            source: r.source,
            kind: "attempt",
            ref: p.quiz,
            state: "current",
            createdAt: { gte: r.approvedAt },
          },
          orderBy: [{ createdAt: "asc" }, { id: "asc" }],
        })
      : [];
  const rows: Reading[] = slots.map((s) => {
    const day = s.day,
      entry = entries[day],
      paused = pauses.some((a) => day >= a.from && (!a.to || day <= a.to));
    const refs: string[] = [];
    const ref = (kind: string, data: unknown) =>
      refs.push(kind + " · " + hash(data).slice(0, 14));
    function read(metric: Metric | null): number | null {
      if (!metric || !past.includes(s) || paused || entry?.missed) return null;
      if (metric === "count") return entry?.amount ?? null;
      if (metric === "fraction" && p.quiz) {
        const first = scores.find((a) => a.date === day);
        if (!first) return null;
        const mark = first.payload as {
          percent: number | null;
          total: number;
          correct: number;
        };
        ref("assessment", [
          first.id,
          p.quiz,
          mark.correct,
          mark.total,
          first.version,
        ]);
        return mark.percent === null ? null : pct(mark.correct, mark.total);
      }
      if (metric === "fraction")
        return entry?.total && entry.amount !== null
          ? pct(entry.amount, entry.total)
          : null;
      if (metric === "focus" || metric === "habits") {
        const records =
          metric === "focus"
            ? focus.filter((x) => x.date === day)
            : checks.filter((x) => x.date === day);
        if (!records.length) return null;
        ref(metric, records);
        return pct(
          records.filter((x) => ["complete", "done"].includes(x.state)).length,
          records.length,
        );
      }
      const plan = plans.find((x) => x.date === day);
      if (metric === "tasks" || metric === "recovery") {
        if (!plan) return null;
        const { checked, blocks, meta } = unpack(plan);
        ref("plan", [plan.id, plan.updatedAt]);
        if (metric === "tasks") {
          const indexes = blocks.flatMap((b, i) =>
            b.kind === "break" ? [] : [i],
          );
          return pct(indexes.filter((i) => checked[i]).length, indexes.length);
        }
        const matched = new Set<number>();
        for (const item of recoveries) {
          const packet = item.payload as unknown as Packet;
          if (!packet.input.settings.event) continue;
          const choice = (item.decision as { strategy: string }).strategy;
          const assigned =
            packet.report.candidates.find((c) => c.strategy === choice)?.rows ??
            [];
          meta?.tags.forEach((tag, i) => {
            if (
              assigned.some(
                (a) =>
                  a.id === tag.id &&
                  Date.parse(packet.input.settings.start) + 86400000 * a.day ===
                    Date.parse(day),
              )
            ) {
              matched.add(i);
              ref("recovery", item.id);
            }
          });
        }
        return pct([...matched].filter((i) => checked[i]).length, matched.size);
      }
      const log = routines.find((x) => x.date === day);
      if (!log || study(log) === null) return null;
      const n = hours(study(log));
      if (n < 0 || n > 1440) return null;
      ref("study", [log.id, log.updatedAt]);
      if (metric === "study") return n;
      if (metric === "execution") {
        if (!plan) return null;
        ref("plan", [plan.id, plan.updatedAt]);
        return pct(n, hours(plan.plannedStudyHours));
      }
      if (!goal) return null;
      const rev = goal.revisions.find((x) => x.effectiveDate <= day);
      const target =
        rev?.targetValue ??
        (!goal.revisions.length &&
        goal.updatedAt.toISOString().slice(0, 10) <= day
          ? goal.targetValue
          : null);
      if (!target) return null;
      ref("goal", [goal.id, rev?.effectiveDate, target]);
      return pct(n, hours(target));
    }
    if (entry) ref("entry", [r.id, day, entry.at]);
    return {
      ...s,
      value: read(p.primary),
      secondary: read(p.secondary),
      followed: entry?.followed ?? null,
      deviation: !!entry?.deviation,
      paused,
      entry,
      refs: [...new Set(refs)],
    };
  });
  const report = r.report as unknown as LabItem["report"];
  const valid =
    report &&
    report.digest === hash(rows) &&
    report.revision === revision &&
    report.source === r.source;
  return {
    id: r.id,
    version: r.version,
    revision,
    protocol: p,
    state: report && !valid ? "completed" : state,
    source: r.source,
    seed,
    createdAt: r.createdAt.toISOString(),
    approvedAt: r.approvedAt?.toISOString() ?? null,
    rows,
    report: valid ? report : null,
    interruptions: pauses.length,
  };
}
