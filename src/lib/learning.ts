import "server-only";
import { randomUUID } from "node:crypto";
import type { Prisma, LearningRecord } from "@prisma/client";
import db from "./db";
import { scope, type Owner, type Tx } from "./intelligence";
import { hash } from "./labSources";
import { study } from "./behavior";
import {
  controls,
  account,
  check,
  view,
  today,
  relationship,
  one,
  retrieve,
  verifyMemory,
  type Account,
} from "./knowledge";
import type { Edge } from "./memoryContract";
import { optimize } from "./optimization";
import { learningRevision } from "./learningRevision";
import {
  manual,
  plus,
  rules,
  score,
  transition,
  type Action,
  type Question,
  type Review,
} from "./learningContract";
import {
  observations,
  prioritize,
  progress,
  type Ledger,
  type Entry,
  type Studio,
  type Session,
} from "./learningProgress";

const json = (v: unknown) =>
  JSON.parse(JSON.stringify(v)) as Prisma.InputJsonValue;
type Key = { questions: Question[]; revision: number; title: string };
const keyOf = (r: LearningRecord) => r.payload as unknown as Key;
async function sessions(tx: Tx, a: Account) {
  const where = { userId: a.userId, date: { lte: today() } },
    orderBy = { date: "desc" } as const,
    take = 60;
  const items: Session[] = [];
  for (const x of await tx.focusSession.findMany({
    where: { ...where, state: "complete", mode: "focus" },
    select: { id: true, date: true, minutes: true },
    take,
    orderBy,
  }))
    items.push({
      origin: "FocusSession",
      ref: x.id,
      date: x.date,
      minutes: x.minutes,
    });
  for (const x of await tx.dailyRoutine.findMany({
    where: { ...where, status: { notIn: ["PLANNED", "MISSED"] } },
    select: { id: true, date: true, studyMinutes: true, studyHours: true },
    take,
    orderBy,
  })) {
    const minutes = Math.round((study(x) ?? 0) * 60);
    if (minutes > 0)
      items.push({ origin: "DailyRoutine", ref: x.id, date: x.date, minutes });
  }
  return items;
}
export async function ledger(tx: Tx, a: Account): Promise<Ledger> {
  const nodes = await tx.knowledgeNode.findMany({
    where: {
      ...a,
      state: "ACTIVE",
      kind: {
        in: [
          "Goal",
          "Skill",
          "Milestone",
          "Project",
          "Task",
          "Objective",
          "Assessment",
          "Resource",
        ],
      },
    },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    take: 2001,
  });
  const ids = nodes.map((x) => x.id);
  const edges = await tx.knowledgeEdge.findMany({
    where: { ...a, fromId: { in: ids }, toId: { in: ids } },
    select: { id: true, fromId: true, toId: true, relation: true, proof: true },
    take: 5001,
  });
  const records = await tx.learningRecord.findMany({
    where: a,
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    take: 3001,
  });
  check(
    nodes.length <= 2000 && edges.length <= 5000 && records.length <= 3000,
    "Studio capacity exceeded. No partial progress was computed.",
    413,
  );
  const result: Ledger = {
    network: {
      nodes: nodes.map(view),
      edges: edges as Edge[],
      truncated: false,
    },
    rules: {},
    activities: [],
    attempts: [],
    reviews: [],
    quizzes: [],
  };
  for (const n of nodes)
    if (n.kind === "Objective") result.rules[n.id] = rules.parse(n.data);
  for (const r of records) {
    const entry = <T>(item: unknown = r.payload): Entry<T> => ({
      id: r.id,
      nodeId: r.nodeId,
      date: r.date,
      ref: r.ref,
      state: r.state,
      version: r.version,
      createdAt: r.createdAt.toISOString(),
      updatedAt: r.updatedAt.toISOString(),
      item: item as T,
    });
    switch (r.kind) {
      case "activity":
        if (r.state !== "stale") result.activities.push(entry());
        break;
      case "quiz": {
        const k = keyOf(r);
        result.quizzes.push(
          entry({
            ...k,
            questions: k.questions.map(({ prompt, kind, choices }) => ({
              prompt,
              kind,
              choices,
            })),
          }),
        );
        break;
      }
      case "review":
        result.reviews.push(entry());
        break;
      case "attempt":
        result.attempts.push(entry());
        break;
    }
  }
  return result;
}
async function preferences(tx: Tx, a: Account, day: string) {
  return (
    await retrieve(tx, a, {
      workspace: "planner",
      view: "context",
      q: "",
      depth: 1,
      limit: 8,
      day,
      mode: "all",
    })
  ).filter((m) =>
    ["Study window", "Personal reserve", "Study block"].includes(m.topic),
  );
}
export function readLearning(user: Owner, q: { view: string }) {
  return db.$transaction(
    async (tx) => {
      await scope(tx, user);
      const a = account(user),
        day = today();
      if (q.view === "summary") {
        const where = { ...a, kind: "review", state: "current" };
        const next = await tx.learningRecord.findFirst({
          where,
          orderBy: { date: "asc" },
          select: { date: true, objective: { select: { label: true } } },
        });
        return {
          next,
          due: await tx.learningRecord.count({
            where: { ...where, date: { lte: day } },
          }),
        };
      }
      const l = await ledger(tx, a);
      if (q.view === "quizzes")
        return {
          items: l.quizzes
            .filter(
              (x) =>
                x.state === "current" &&
                x.item.questions.some((q) => !manual(q.kind)),
            )
            .map((q) => ({
              id: q.id,
              label: q.item.title + " · v" + q.item.revision,
            })),
        };
      const available = (await sessions(tx, a)).filter(
        (s) =>
          !l.activities.some(
            (x) =>
              x.state === "current" &&
              (x.ref === s.ref ||
                (x.date === s.date &&
                  x.item.origin !== "author" &&
                  x.item.origin !== s.origin)),
          ),
      );
      return {
        ...l,
        contract: "10.0",
        ...progress(l, day),
        observations: observations(l, a.source),
        collection: (await controls(tx, a)).collection,
        sessions: available,
        source: a.source,
        day,
        preferences: (await preferences(tx, a, plus(day, 1))).map(
          ({ id, label }) => ({ id, label }),
        ),
      } satisfies Studio;
    },
    { isolationLevel: "RepeatableRead" },
  );
}
async function change(tx: Tx, user: Owner, act: Action) {
  await scope(tx, user);
  await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtextextended(${user.id},910))::text`;
  const a = account(user),
    day = today();
  if (act.action === "propose") {
    check(
      act.day >= day && act.day <= plus(day, 30),
      "Choose today or the next 30 days.",
    );
    const l = await ledger(tx, a);
    const pref = act.memory
      ? (await preferences(tx, a, act.day)).find((x) => x.id === act.memory)
      : undefined;
    check(!act.memory || pref, "Preference unavailable.");
    const binding = pref
      ? {
          id: pref.id,
          version: pref.version,
          permission: (await controls(tx, a)).version,
          day: act.day,
        }
      : undefined;
    await verifyMemory(tx, user, binding);
    const choices = progress(l, act.day).candidates.filter(
      (c) => pref?.topic !== "Study block" || c.minutes <= +pref.value,
    );
    return {
      plan: prioritize(choices, act.budget),
      day: act.day,
      pref,
      binding,
      revision: await learningRevision(tx, user),
    };
  }
  const node = async (kind: string, label: string, data: unknown = {}) =>
    tx.knowledgeNode.create({
      data: {
        ...a,
        label,
        kind,
        data: json(data),
        origin: kind === "Assessment" ? "learning" : "author",
        uniqueKey: hash([
          kind,
          label.toLowerCase().trim().replace(/\s+/g, " "),
        ]),
      },
    });
  const join = (
    fromId: string,
    toId: string,
    relation: "PART_OF" | "REQUIRES" = "PART_OF",
  ) =>
    relationship(tx, a, {
      action: "connect",
      fromId,
      toId,
      relation,
      proof: "User-defined learning roadmap",
    });
  if (act.action === "starter") {
    const goal = await node("Goal", act.goal),
      skill = await node("Skill", act.skill);
    const first = await node(
      "Objective",
      act.first,
      rules.parse({ criterion: "test" }),
    );
    const second = await node(
      "Objective",
      act.second,
      rules.parse({ criterion: "practical" }),
    );
    await join(skill.id, goal.id);
    await join(first.id, skill.id);
    await join(second.id, skill.id);
    await join(second.id, first.id, "REQUIRES");
    return { id: first.id };
  }
  if (act.action === "objective") {
    const row = await node("Objective", act.title, act.rules);
    await join(row.id, act.parent);
    return { id: row.id };
  }
  const find = async (id: string, kind?: string) => {
    const r = await tx.learningRecord.findFirst({ where: { ...a, id, kind } });
    check(r, "Learning record unavailable.", 404);
    check(r.state === "current", "This record has changed. Refresh first.");
    return r;
  };
  if (act.action === "void" || act.action === "rate") {
    const r = await find(act.id);
    check(r.version === act.version, "Record changed. Refresh first.");
    const where = { ...a, id: r.id, version: r.version };
    const version = { increment: 1 };
    if (act.action === "void") {
      check(
        ["activity", "attempt"].includes(r.kind),
        "Only activities or attempts can be withdrawn.",
      );
      await tx.learningRecord.update({
        where,
        data: {
          version,
          state: "void",
          uniqueKey: r.kind === "activity" ? "void:" + r.id : r.uniqueKey,
        },
      });
    } else {
      check(
        r.kind === "review" &&
          (!act.due || act.due >= day) &&
          (act.outcome !== "Reschedule" || act.due) &&
          (act.outcome !== "Missed" || r.date <= day),
        "Check the review and due date.",
        400,
      );
      const old = r.payload as unknown as Review;
      check(
        old.history.length < 500,
        "Review history full. Create a new item.",
      );
      const next = transition(
        old,
        r.date,
        day,
        act.outcome,
        act.intervals,
        act.due,
      );
      await tx.learningRecord.update({
        where,
        data: {
          version,
          payload: json(next.item),
          date: next.due,
          state: act.outcome === "Dismiss" ? "dismissed" : "current",
        },
      });
    }
    return { id: r.id };
  }
  check(
    (await tx.learningRecord.count({ where: a })) < 3000,
    "Local record limit reached.",
  );
  const save = async (
    nodeId: string,
    kind: string,
    payload: unknown,
    date = day,
    ref: string | null = null,
    uniqueKey: string = randomUUID(),
    origin = "author",
  ) =>
    tx.learningRecord.create({
      data: {
        ...a,
        nodeId,
        kind,
        payload: json(payload),
        date,
        ref,
        uniqueKey,
        origin,
      },
      select: { id: true },
    });
  if (act.action === "attempt") {
    const quiz = await find(act.quiz, "quiz");
    const { questions } = keyOf(quiz);
    const mark = score(questions, act.answers, act.ratings);
    check(mark, "Check answers and self ratings.", 400);
    const row = await save(
      quiz.nodeId,
      "attempt",
      mark,
      day,
      quiz.id,
      "submit:" + act.token,
      "assessment",
    );
    return { ...row, mark, corrections: questions.map((q) => q.key) };
  }
  const id = act.nodeId;
  check(
    (await one(tx, a, id)).kind === "Objective",
    "Choose a learning objective.",
    400,
  );
  if (act.action === "quiz") {
    let ref: string,
      revision = 1;
    if (act.previous) {
      const old = await find(act.previous, "quiz");
      check(
        old.nodeId === id && old.ref,
        "Select a version on this objective.",
      );
      check(
        !(await tx.personalExperiment.findFirst({
          where: {
            ...a,
            state: { in: ["scheduled", "active", "paused"] },
            protocol: { path: ["quiz"], equals: old.id },
          },
        })),
        "This version belongs to a running experiment. Complete or cancel the trial before replacing it.",
      );
      ref = old.ref;
      revision = keyOf(old).revision + 1;
      await tx.learningRecord.update({
        where: { id: old.id, ...a },
        data: { version: { increment: 1 }, state: "archived" },
      });
      await tx.knowledgeNode.update({
        where: { ...a, id: ref },
        data: { label: act.title, version: { increment: 1 } },
      });
    } else {
      ref = (await node("Assessment", act.title)).id;
      await join(ref, id);
    }
    return save(
      id,
      "quiz",
      { revision, title: act.title, questions: act.questions },
      day,
      ref,
      "version:" + ref + ":" + revision,
    );
  }
  if (act.action === "review") {
    check(!act.due || act.due >= day, "Choose today or later.");
    return save(
      id,
      "review",
      {
        prompt: act.prompt,
        minutes: act.minutes,
        intervals: act.intervals,
        step: 0,
        history: [],
      },
      act.due ?? plus(day, act.intervals[0]),
    );
  }
  const item = act.item;
  check(item.date <= day, "Choose an observation through today.");
  if (item.task)
    check(
      await tx.knowledgeEdge.findFirst({
        where: {
          ...a,
          relation: "PART_OF",
          fromId: item.task,
          toId: id,
          from: { kind: "Task", state: "ACTIVE" },
        },
      }),
      "Link this task to the objective first.",
      404,
    );
  if (item.ref) {
    check(
      (await sessions(tx, a)).some(
        (s) =>
          s.ref === item.ref &&
          s.origin === item.origin &&
          s.date === item.date &&
          s.minutes === item.minutes,
      ),
      "Session unavailable.",
      404,
    );
    check(
      !(await tx.learningRecord.findFirst({
        where: {
          ...a,
          kind: "activity",
          state: "current",
          date: item.date,
          origin:
            item.origin === "DailyRoutine" ? "FocusSession" : "DailyRoutine",
        },
      })),
      "A linked source already covers this date.",
    );
  }
  return save(
    id,
    "activity",
    item,
    item.date,
    item.ref,
    item.ref ? item.origin + ":" + item.ref : undefined,
    item.origin,
  );
}
export async function mutateLearning(user: Owner, act: Action) {
  const result = await db.$transaction((tx) => change(tx, user, act), {
    isolationLevel: "Serializable",
    timeout: 12000,
  });
  if (!("plan" in result) || !result.plan) return result;
  const { day, plan, binding, pref, revision } = result;
  check(
    plan.length,
    "No available item fits the budget. Check prerequisites and time.",
  );
  const setup = await optimize(user, {
    action: "inspect",
    range: { start: day, length: 1, scenario: null },
  });
  check("input" in setup && setup.input, "Planner unavailable.");
  const s = setup.input.settings;
  if (pref?.topic === "Personal reserve")
    s.personal = Math.max(s.personal, +pref.value);
  if (pref?.topic === "Study window") {
    s.mode = "clock";
    s.preference = pref.value === "early" ? "early" : "late";
  }
  check(s.tasks.length + plan.length <= 50, "Plan is full.");
  for (const p of plan)
    s.tasks.push({
      id: "n" + randomUUID(),
      kind: "study",
      label: p.label.slice(0, 80),
      minutes: p.minutes,
      after: null,
      original: null,
      required: true,
      priority: p.priority,
      due: 0,
      favorite: true,
    });
  const generated = await optimize(
    user,
    { action: "generate", version: "7.0", settings: s },
    undefined,
    binding,
    revision,
  );
  check(
    "id" in generated && generated.id,
    "No feasible proposal. Reduce your budget or choose a different day.",
  );
  return { proposal: generated.id, date: day, plan };
}
