import "server-only";
import db from "./db";
import {
  CapacityError,
  collect,
  identity,
  request,
  scope,
  local,
  type Owner,
  type Tx,
} from "./intelligence";
import { blockList, planFields } from "./planBlocks";
import { completedBlocks } from "./dayView";
import {
  advance,
  privateReport,
  proposalSchema,
  simulationReport,
  matches,
  type Proposal,
} from "./scenarioContract";

export class SimulationIssue extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
export async function library(user: Owner, remove?: string) {
  local();
  const source = identity(user).source;
  return db.$transaction(async (tx) => {
    await scope(tx, user);
    if (remove) {
      const result = await tx.simulationScenario.deleteMany({
        where: { userId: user.id, id: remove, source },
      });
      if (!result.count)
        throw new SimulationIssue(404, "Scenario unavailable.");
    }
    const rows = await tx.simulationScenario.findMany({
      where: { userId: user.id, source },
      orderBy: { createdAt: "desc" },
      take: 20,
    });
    const now = new Date();
    return rows.map((row) => {
      const input = proposalSchema.parse(row.input);
      const report = row.report ? simulationReport.parse(row.report) : null;
      if (
        report &&
        (report.source !== source ||
          report.asOf !== row.asOf.toISOString() ||
          !matches(report, [input]))
      )
        throw Error("snapshot");
      const aged =
        row.asOf.toISOString().slice(0, 10) !==
          now.toISOString().slice(0, 10) ||
        (input.start === now.toISOString().slice(0, 10) &&
          Math.floor(+now / 60000) !== Math.floor(+row.asOf / 60000));
      return {
        id: row.id,
        input,
        report,
        source,
        createdAt: row.createdAt.toISOString(),
        asOf: row.asOf.toISOString(),
        stale: row.stale || aged,
      };
    });
  });
}

async function projection(
  tx: Tx,
  user: Owner,
  asOf: string,
  proposals: Proposal[],
) {
  const data = await collect(tx, user, asOf, 1100);
  const batch = JSON.parse(data.body);
  if (batch.rows.some((r: { knownAt: string }) => r.knownAt > asOf))
    throw new SimulationIssue(409, "Records changed. Please run again.");
  if (proposals.some((p) => p.target === null)) {
    const sunday = advance(data.end, (7 - new Date(data.end).getUTCDay()) % 7);
    if (
      proposals.some(
        (p) => p.target === null && advance(p.start, p.length - 1) > sunday,
      )
    )
      throw new SimulationIssue(
        400,
        "Keep linked scenarios within this UTC week or choose a proposed target.",
      );
    if (
      !batch.rows.some(
        (r: { kind: string; period?: string; metric?: string }) =>
          r.kind === "goal" &&
          r.period === "WEEKLY" &&
          r.metric === "STUDY_HOURS",
      )
    )
      throw new SimulationIssue(
        400,
        "No current weekly study goal was found. Choose a proposed period target.",
      );
  }
  const selected = new Set(
    proposals.flatMap((s) =>
      Array.from({ length: s.length }, (_, i) => advance(s.start, i)),
    ),
  );
  const rows = await tx.dailyPlan.findMany({
    where: { userId: user.id, date: { in: [...selected] } },
    orderBy: { date: "asc" },
    take: 22,
    select: {
      date: true,
      updatedAt: true,
      customFields: true,
      plannedStudyHours: true,
      plannedWorkoutMinutes: true,
      plannedSleepHours: true,
    },
  });
  const plans = rows.map((p) => {
    if (p.updatedAt.toISOString() > asOf)
      throw new SimulationIssue(409, "Plan changed. Please run again.");
    const blocks = blockList.parse(planFields(p.customFields).timeBlocks ?? []);
    const done = completedBlocks(p.customFields, blocks);
    const sum = (kind: string) =>
      blocks.reduce(
        (n, t, i) => n + (t.kind === kind && !done[i] ? t.minutes : 0),
        0,
      );
    const study = Math.max(
      Math.round((p.plannedStudyHours ?? 0) * 60),
      sum("study"),
    );
    const other =
      Math.max(p.plannedWorkoutMinutes ?? 0, sum("exercise")) +
      sum("personal") +
      sum("break");
    return {
      day: p.date,
      study,
      other,
      rest: Math.round((p.plannedSleepHours ?? 0) * 60),
    };
  });
  const body = JSON.stringify({
    version: "6.0",
    batch,
    plans,
    proposals: proposals.map((p) => {
      const clone: Partial<Proposal> = { ...p };
      delete clone.name;
      return clone;
    }),
  });
  if (Buffer.byteLength(body) > 2000000) throw new CapacityError();
  return { ...data, body };
}
export async function runStudio(
  user: Owner,
  proposals: Proposal[],
  save: boolean,
  id?: string,
) {
  const asOf = new Date().toISOString(),
    today = asOf.slice(0, 10);
  for (const p of proposals) {
    if (p.start < today || p.start > advance(today, 28))
      throw new SimulationIssue(
        400,
        "Choose today or a start within 28 days UTC.",
      );
  }
  const read = (tx: Tx) => projection(tx, user, asOf, proposals);
  const data = await db.$transaction(read, {
    isolationLevel: "RepeatableRead",
  });
  const { owner, ...report } = privateReport.parse(
    await request("simulation/compare", data.body),
  );
  if (
    owner !== data.owner ||
    report.source !== data.source ||
    report.asOf !== asOf ||
    !matches(report, proposals)
  )
    throw Error("invalid report");
  const saved = await db.$transaction(async (tx) => {
    await scope(tx, user);
    await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtextextended(${user.id},311))::text`;
    if ((await read(tx)).body !== data.body)
      throw new SimulationIssue(409, "Sources changed. Please run again.");
    if (!save) return null;
    const where = { userId: user.id, source: data.source };
    const value = {
      input: proposals[0],
      report,
      asOf: new Date(asOf),
      stale: false,
    };
    if (id) {
      const changed = await tx.simulationScenario.updateMany({
        where: { ...where, id },
        data: value,
      });
      if (!changed.count)
        throw new SimulationIssue(404, "Scenario unavailable.");
      return id;
    }
    if ((await tx.simulationScenario.count({ where })) >= 20)
      throw new SimulationIssue(
        409,
        "Delete a scenario before saving another. The limit is 20.",
      );
    return (
      await tx.simulationScenario.create({ data: { ...where, ...value } })
    ).id;
  });
  return { report, saved };
}
