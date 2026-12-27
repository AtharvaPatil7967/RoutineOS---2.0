import "server-only";
import type { LifeRecord, Prisma } from "@prisma/client";
import { study, shift } from "./behavior";
import {
  check,
  controls,
  memories,
  one,
  relationship,
  today,
  type Account,
} from "./knowledge";
import type { Tx } from "./intelligence";
import { base } from "./memory";
import { hash } from "./labSources";
import { manual, type Question } from "./learningContract";
import {
  evaluate,
  stage,
  transitions,
  type Action,
  type Draft,
  type Decision,
} from "./lifeContract";

export const json = (x: unknown): Prisma.InputJsonValue =>
  JSON.parse(JSON.stringify(x));
const decision = (x: LifeRecord) => x.payload as unknown as Decision;
const kinds = [
  "Goal",
  "Project",
  "Skill",
  "Task",
  "Strategy",
  "Experiment",
  "Objective",
  "Milestone",
];
async function choices(tx: Tx, a: Account) {
  const c = await controls(tx, a);
  const nodes = await tx.knowledgeNode.findMany({
    where: { ...a, kind: { in: kinds }, state: "ACTIVE" },
    select: { id: true, label: true, kind: true },
    orderBy: { label: "asc" },
    take: 2000,
  });
  if (c.collection && c.use)
    for (const m of await memories(tx, a))
      if (m.status === "ACTIVE")
        nodes.push({ id: m.id, label: m.label, kind: "Memory" });
  const quizzes = (
    await tx.learningRecord.findMany({
      where: { ...a, kind: "quiz" },
      select: { id: true, payload: true, state: true },
      take: 3000,
    })
  ).flatMap((x) => {
    const k = x.payload as unknown as {
      questions: Question[];
      title: string;
      revision: number;
    };
    return k.questions.some((q) => !manual(q.kind))
      ? [{ id: x.id, label: k.title + " · v" + k.revision + " · " + x.state }]
      : [];
  });
  return { nodes, quizzes, collection: c.collection };
}
async function readings(tx: Tx, a: Account) {
  const logs = await tx.dailyRoutine.findMany({
    where: { userId: a.userId, status: { not: "PLANNED" } },
    select: { date: true, id: true, studyHours: true, studyMinutes: true },
    take: 20001,
    orderBy: { date: "asc" },
  });
  check(
    logs.length <= 20000,
    "Study history exceeds the evaluation limit.",
    413,
  );
  const scores = await tx.learningRecord.findMany({
    where: { ...a, kind: "attempt", state: "current" },
    orderBy: { id: "asc" },
    take: 3000,
  });
  const values = logs.flatMap((x) => {
    const h = study(x);
    return h === null
      ? []
      : [{ ref: x.id, date: x.date, value: Math.round(h * 60) }];
  });
  return (d: Draft) =>
    evaluate(
      d,
      d.method === "Study minutes"
        ? values
        : scores.flatMap((x) => {
            const value = (x.payload as { percent: number | null }).percent;
            return x.ref === d.quiz && value !== null
              ? [{ ref: x.id, date: x.date, value }]
              : [];
          }),
      today(),
    );
}
export async function journal(tx: Tx, a: Account) {
  const options = await choices(tx, a);
  const rows = await tx.lifeRecord.findMany({
    where: { ...a, kind: "decision" },
    orderBy: [{ updatedAt: "desc" }, { id: "asc" }],
    take: 501,
  });
  check(rows.length <= 500, "Journal capacity reached.", 413);
  const measure = await readings(tx, a);
  const items = rows.map((x) => {
    const d = decision(x),
      v = d.draft,
      o = d.outcome;
    const evaluation = measure(v);
    const stale =
      !!o &&
      v.method !== "Manual" &&
      (o.result !== evaluation.result ||
        o.status !== evaluation.status ||
        hash(o.refs) !== hash(evaluation.refs));
    return {
      id: x.id,
      version: x.version,
      created: x.createdAt.toISOString(),
      state: x.state,
      stage: stage(x.state, v.review, today()),
      ...d,
      evaluation,
      stale,
    };
  });
  const active = items.filter(
    (x) => !["DRAFT", "CANCELLED", "ARCHIVED"].includes(x.state),
  );
  const categories = [...new Set(active.map((x) => x.draft.category))]
    .map((label) => ({
      label,
      count: active.filter((x) => x.draft.category === label).length,
    }))
    .sort((a, b) => b.count - a.count);
  return {
    ...options,
    items,
    patterns:
      active.length < 3
        ? null
        : {
            total: active.length,
            reviewed: active.filter((x) => x.outcome).length,
            revised: active.filter((x) => x.history.length).length,
            linked: active.filter((x) => x.draft.links.length).length,
            categories,
          },
  };
}
export type Journal = Awaited<ReturnType<typeof journal>>;
export async function changeJournal(
  tx: Tx,
  a: Account,
  act: Exclude<Action, { action: "save" }>,
) {
  const now = today(),
    created = new Date().toISOString();
  const stale = "Record changed. Refresh and check this entry.";
  if (act.action === "create" || act.action === "milestone") {
    check(
      (await tx.lifeRecord.count({
        where: { ...a, kind: { in: ["decision", "milestone"] } },
      })) < 500,
      "Remove an older entry first.",
    );
  }
  if (act.action === "milestone") {
    check(act.date <= now, "Choose an observed date.");
    if (act.link)
      check(
        ["Goal", "Project"].includes((await one(tx, a, act.link)).kind),
        "Choose a goal or project.",
        400,
      );
    return tx.lifeRecord.create({
      data: {
        ...a,
        kind: "milestone",
        state: "RECORDED",
        date: act.date,
        payload: json(act),
      },
      select: { id: true },
    });
  }
  async function validate(d: Draft) {
    check(d.date <= now, "Use today or an earlier decision date.");
    const opts = await choices(tx, a);
    check(
      d.links.every((id) => opts.nodes.some((n) => n.id === id)) &&
        (!d.quiz || opts.quizzes.some((q) => q.id === d.quiz)),
      "Linked evidence unavailable.",
      404,
    );
  }
  if (act.action === "create") {
    await validate(act.draft);
    return tx.lifeRecord.create({
      data: {
        ...a,
        kind: "decision",
        state: "DRAFT",
        date: act.draft.date,
        payload: json({ draft: act.draft, history: [] }),
      },
      select: { id: true },
    });
  }
  const row = await tx.lifeRecord.findFirst({ where: { ...a, id: act.id } });
  check(row, "Entry unavailable.", 404);
  check(row.version === act.version, stale);
  const where = { ...a, id: act.id, version: act.version };
  if (act.action === "delete") {
    check((await tx.lifeRecord.deleteMany({ where })).count, stale);
    return { id: act.id };
  }
  check(
    row.kind === "decision" && transitions[row.state]?.includes(act.action),
    "This transition is unavailable.",
  );
  const data = decision(row);
  let state = row.state;
  if (act.action === "candidate") {
    const o = data.outcome;
    check(
      o &&
        o.status === "Met" &&
        o.method === "Manual" &&
        o.execution === "Followed",
      "A self-confirmed, followed decision is required.",
    );
    check((await controls(tx, a)).collection, "Memory collection is disabled.");
    check(
      (await tx.knowledgeNode.count({ where: { ...a, kind: "Memory" } })) < 100,
      "Memory limit reached.",
    );
    const label =
      "Self-reported criterion met · " + row.date + " · " + row.id.slice(-5);
    return tx.knowledgeNode.create({
      data: {
        ...a,
        kind: "Memory",
        origin: "decision",
        ref: row.id,
        label,
        state: "PROPOSED",
        uniqueKey: hash(["decision", row.id]),
        data: json(
          base({
            value: label,
            start: row.date,
            end: o.at.slice(0, 10),
            method: "Explicit decision review",
            limitation:
              "User reported following the choice. No causal inference.",
            fingerprint: hash([row.id, row.version]),
            expires: shift(now, 29),
          }),
        ),
      },
      select: { id: true },
    });
  }
  if (act.action === "edit" || act.action === "revise") {
    await validate(act.draft);
    if (act.action === "revise") {
      check(
        data.history.length < 30 && act.draft.date >= data.draft.date,
        "Use a later date and at most 30 revisions.",
      );
      data.history.push({
        draft: data.draft,
        outcome: data.outcome,
        at: created,
        reason: act.reason,
      });
      delete data.outcome;
      state = "REVISED";
    }
    data.draft = act.draft;
  }
  if (act.action === "decide" || act.action === "revise") {
    await validate(data.draft);
    if (act.action === "decide") state = "DECIDED";
    const key = hash(["journal", row.id]);
    const node = await tx.knowledgeNode.upsert({
      where: { userId_source_uniqueKey: { ...a, uniqueKey: key } },
      create: {
        ...a,
        kind: "Decision",
        origin: "decision",
        ref: row.id,
        label: "Decision · " + row.id.slice(-7),
        uniqueKey: key,
      },
      update: { version: { increment: 1 } },
    });
    await tx.knowledgeEdge.deleteMany({
      where: {
        ...a,
        proof: "Decision journal link",
        OR: [{ fromId: node.id }, { toId: node.id }],
      },
    });
    for (const id of data.draft.links)
      await relationship(tx, a, {
        action: "connect",
        fromId: node.id,
        toId: id,
        relation: "RELATED_TO",
        proof: "Decision journal link",
      });
  }
  if (act.action === "outcome") {
    const d = data.draft;
    check(
      d.method === "Manual" ? !!act.rating : !act.rating,
      "Only manual criteria accept a rating.",
      400,
    );
    const evaluation =
      d.method === "Manual"
        ? evaluate(d, [], now, act.rating)
        : (await readings(tx, a))(d);
    data.outcome = {
      ...evaluation,
      at: created,
      observation: act.observation,
      execution: act.execution,
    };
    state = "REVIEWED";
  }
  if (act.action === "cancel") state = "CANCELLED";
  if (act.action === "archive") state = "ARCHIVED";
  check(
    (
      await tx.lifeRecord.updateMany({
        where,
        data: {
          date: data.draft.date,
          state,
          payload: json(data),
          version: { increment: 1 },
        },
      })
    ).count,
    stale,
  );
  return { id: row.id };
}
