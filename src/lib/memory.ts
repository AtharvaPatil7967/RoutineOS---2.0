import "server-only";
import { randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";
import db from "./db";
import {
  profileFingerprint,
  behavioralProfile,
  scope,
  collect,
  type Owner,
  type Tx,
} from "./intelligence";
import { shift } from "./behavior";
import { readings, hash } from "./labSources";
import { metrics, unit } from "./labContract";
import { optimize, unpack } from "./optimization";
import { dateAt, type Packet } from "./optimizationContract";
import {
  transitions,
  type Query,
  type Action,
  type Input,
  type Evidence,
  type Source,
} from "./memoryContract";
import {
  account,
  controls,
  memories,
  graph,
  one,
  retrieve,
  relationship,
  today,
  check,
  verifyMemory,
  type Account,
} from "./knowledge";
const json = (d: unknown): Prisma.InputJsonValue =>
  JSON.parse(JSON.stringify(d));
const timestamp = () => new Date().toISOString();
const normalized = (s: string) => s.toLowerCase().trim().replace(/\s+/g, " ");
function author(i: Input) {
  const { topic, value, context, days } = i;
  const category =
    topic === "Personal reserve"
      ? "Constraint"
      : topic === "Knowledge" || topic === "Goal context"
        ? topic
        : "Preference";
  const label =
    category === "Preference" || category === "Constraint"
      ? topic + " · " + value + (topic === "Study window" ? "" : " min")
      : value;
  return {
    label,
    uniqueKey: hash([topic, normalized(value), context]),
    data: base({
      category,
      topic,
      value,
      context,
      expires: shift(today(), days - 1),
      fingerprint: hash(i),
    }),
  };
}
export function base(d: Partial<Evidence>): Evidence {
  return {
    algorithm: "9.0",
    category: "Knowledge",
    topic: "Knowledge",
    value: "",
    context: "all",
    expires: shift(today(), 29),
    verified: timestamp(),
    start: today(),
    end: today(),
    n: 1,
    method: "Entered directly",
    limitation: "Self-reported. No measured benefit.",
    result: "User statement",
    fingerprint: "",
    events: [],
    ...d,
  };
}
async function sources(tx: Tx, a: Account): Promise<Source[]> {
  const { userId } = a;
  const goals = await tx.goal.findMany({
    where: { userId },
    orderBy: { id: "asc" },
    take: 40,
  });
  const trials = await tx.personalExperiment.findMany({
    where: a,
    orderBy: { createdAt: "desc" },
    take: 40,
  });
  const plans = await tx.dailyPlan.findMany({
    where: { userId },
    orderBy: { date: "desc" },
    take: 30,
  });
  const recovery = await tx.planProposal.findMany({
    where: { ...a, status: "applied" },
    orderBy: { createdAt: "desc" },
    take: 30,
  });
  const all: Source[] = [];
  for (const x of goals)
    all.push({
      origin: "goal",
      ref: x.id,
      label: x.period + " " + x.type + " · " + x.targetValue,
    });
  for (const x of trials)
    if (x.report)
      all.push({
        origin: "experiment",
        ref: x.id,
        label:
          (x.protocol as { title: string }).title +
          " · " +
          (x.report as { status: string }).status,
      });
  for (const r of recovery) {
    const s = (r.payload as unknown as Packet).input.settings;
    if (s.event)
      all.push({
        origin: "recovery",
        ref: r.id,
        label: "Recovery · " + s.start,
      });
  }
  for (const p of plans) {
    try {
      unpack(p).blocks.forEach((b, index) => {
        if (b.kind !== "break")
          all.push({
            origin: "task",
            ref: p.id,
            index,
            label: p.date + " · " + b.label,
          });
      });
    } catch {
      continue;
    }
  }
  return all;
}
export async function readMemory(user: Owner, q: Query) {
  const a = account(user);
  return db.$transaction(
    async (tx) => {
      await scope(tx, user);
      if (q.view === "graph") return graph(tx, a, q);
      if (q.view === "context")
        return { items: await retrieve(tx, a, q), source: a.source };
      const c = await controls(tx, a);
      if (q.view === "sources")
        return {
          items: (await sources(tx, a)).filter(
            (x) => c.collection || x.origin !== "recovery",
          ),
        };
      const items = await memories(tx, a);
      if (q.view === "summary")
        return {
          proposed: items.filter((m) => m.status === "PROPOSED").length,
          review: items.filter((m) =>
            ["STALE", "CONFLICTED"].includes(m.status),
          ).length,
        };
      const decisions = items.length
        ? await tx.planProposal.findMany({
            where: {
              ...a,
              payload: { path: ["memory", "id"], not: Prisma.AnyNull },
            },
            orderBy: { createdAt: "desc" },
            take: 40,
            select: {
              id: true,
              status: true,
              createdAt: true,
              decidedAt: true,
              payload: true,
            },
          })
        : [];
      return {
        controls: c,
        source: a.source,
        today: today(),
        items,
        decisions: decisions.flatMap((x) => {
          const id = (x.payload as { memory?: { id: string } }).memory?.id;
          return id && items.some((i) => i.id === id)
            ? [
                {
                  id,
                  proposal: x.id,
                  state: x.status,
                  at: (x.decidedAt ?? x.createdAt).toISOString(),
                },
              ]
            : [];
        }),
      };
    },
    { isolationLevel: "RepeatableRead" },
  );
}
async function evidence(
  tx: Tx,
  a: Account,
  act: Extract<Action, { action: "candidate" }>,
) {
  const { origin, ref } = act;
  if (origin === "experiment") {
    const row = await tx.personalExperiment.findFirst({
      where: { ...a, id: ref },
    });
    check(row, "Experiment unavailable.", 404);
    const item = await readings(tx, row),
      r = item.report,
      p = item.protocol;
    check(r, "Evaluate this experiment before proposing a memory.");
    const winner = r.review === "A" ? p.a : r.review === "B" ? p.b : "";
    const label = winner
      ? "Higher " +
        (p.quiz
          ? "correct-answer proportion"
          : metrics[p.primary][0].toLowerCase()) +
        " with " +
        winner +
        " in this trial"
      : p.title + " · " + r.status.toLowerCase().replaceAll("_", " ");
    return {
      label,
      data: base({
        category: "Experiment finding",
        topic: "Experiment " + ref,
        value: winner,
        verified: r.asOf,
        start: p.start,
        end: item.rows.at(-1)!.day,
        n: r.a.n + r.b.n,
        method: p.method + " · " + p.analysis,
        limitation: r.reasons.join(" "),
        result: r.status,
        fingerprint: r.digest,
        expires: shift(r.asOf.slice(0, 10), 89),
        details: {
          protocol: item.revision,
          primary: p.quiz ? "Correct-answer proportion" : metrics[p.primary][0],
          A: p.a,
          B: p.b,
          nA: r.a.n,
          nB: r.b.n,
          effect: r.effect,
          unit: unit(p.primary) === "%" ? "pp" : unit(p.primary),
          p: r.test?.p ?? null,
          test: r.test?.method ?? "none",
          draws: r.test?.draws ?? 0,
          minutes: p.minutes,
          eligibility: p.eligibility,
        },
      }),
    };
  }
  if (origin === "goal") {
    const goal = await tx.goal.findFirst({
      where: { userId: a.userId, id: ref },
    });
    check(goal, "Goal unavailable.", 404);
    const label = goal.period + " " + goal.type + " · " + goal.targetValue;
    return {
      label,
      data: base({
        category: "Goal context",
        topic: goal.period + " " + goal.type,
        value: String(goal.targetValue),
        method: "Current goal record",
        result: "Declared target",
        limitation: "Target only. Progress or mastery is unknown.",
        start: goal.updatedAt.toISOString().slice(0, 10),
        fingerprint: hash(goal),
      }),
    };
  }
  const record = await tx.planProposal.findFirst({
    where: { ...a, id: ref, status: "applied" },
  });
  check(record, "Applied recovery unavailable.", 404);
  const { input, report } = record.payload as unknown as Packet,
    s = input.settings;
  check(s.event, "Only an applied recovery plan qualifies.");
  const choice = (record.decision as { strategy: string }).strategy;
  const rows = report.candidates.find((x) => x.strategy === choice)?.rows ?? [];
  const end = dateAt(s, s.length - 1);
  check(end < today(), "Review recovery after the last plan date.");
  const plans = await tx.dailyPlan.findMany({
    where: { userId: a.userId, date: { gte: s.start, lte: end } },
    orderBy: { date: "asc" },
  });
  let n = 0,
    done = 0;
  for (const plan of plans) {
    const { meta, checked } = unpack(plan);
    meta?.tags.forEach((tag, i) => {
      if (rows.some((r) => r.id === tag.id && dateAt(s, r.day) === plan.date)) {
        n++;
        done += Number(checked[i]);
      }
    });
  }
  check(n, "No matched recovery activities remain.");
  return {
    label: done + " of " + n + " matched recovery blocks checked",
    data: base({
      category: "Recovery outcome",
      topic: "Recovery",
      value: choice,
      n,
      start: s.start,
      end,
      method: "Approved recovery block IDs matched by date",
      limitation:
        "Observational follow-through only. Acceptance does not show effectiveness.",
      result: "Observed",
      fingerprint: hash([ref, choice, plans.map((x) => [x.id, x.updatedAt])]),
      details: { done, tracked: n },
    }),
  };
}
async function mutation(tx: Tx, user: Owner, act: Action) {
  const a = account(user);
  await scope(tx, user);
  await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtextextended(${user.id},910))::text`;
  const c = await controls(tx, a);
  const stale = "Record changed. Refresh and review again.";
  if (act.action === "controls") {
    check(
      !act.use || act.collection,
      "Enable collection before using context.",
      400,
    );
    check(c.version === act.version, stale);
    const data = {
      collection: act.collection,
      use: act.use,
      version: c.version + 1,
    };
    if (c.version)
      check(
        (
          await tx.memoryControl.updateMany({
            where: { ...a, version: c.version },
            data,
          })
        ).count,
        stale,
      );
    else await tx.memoryControl.create({ data: { ...a, ...data } });
    return { ok: true };
  }
  if (act.action === "connect" && act.relation === "PART_OF")
    check(
      (await one(tx, a, act.fromId)).kind !== "Assessment",
      "Assessment links are fixed.",
    );
  if (act.action === "connect" || act.action === "validate")
    return relationship(tx, a, act);
  if (act.action === "unlink") {
    check(
      !(await tx.knowledgeEdge.findFirst({
        where: {
          ...a,
          id: act.id,
          relation: "PART_OF",
          from: { kind: "Assessment" },
        },
      })),
      "Assessment links preserve version history.",
    );
    check(
      (await tx.knowledgeEdge.deleteMany({ where: { ...a, id: act.id } }))
        .count,
      "Relationship unavailable.",
      404,
    );
    return { ok: true };
  }
  const create = async (
    kind: string,
    label: string,
    uniqueKey: string,
    origin = "author",
    ref: string | null = null,
    data?: Evidence,
  ) => {
    const memory = kind === "Memory";
    if (memory) {
      check(c.collection, "Enable memory collection first.");
      check(
        (await tx.knowledgeNode.count({ where: { ...a, kind } })) < 100,
        "Review or delete a memory first.",
      );
    }
    const row = await tx.knowledgeNode.create({
      data: {
        ...a,
        kind,
        label,
        origin,
        ref,
        uniqueKey,
        state: memory ? "PROPOSED" : "ACTIVE",
        data: json(data ?? {}),
      },
      select: { id: true },
    });
    return row;
  };
  if (act.action === "node")
    return create(act.kind, act.label, hash([act.kind, normalized(act.label)]));
  if (act.action === "link") {
    const source = (await sources(tx, a)).find(
      (x) =>
        x.origin === act.origin && x.ref === act.ref && x.index === act.index,
    );
    check(source, "Choose an available goal, plan block or experiment.", 404);
    const { origin, index, ref, label } = source;
    return create(
      origin === "goal" ? "Goal" : origin === "task" ? "Task" : "Experiment",
      label,
      hash([origin, ref, index]),
      origin,
      ref,
    );
  }
  if (act.action === "write") {
    const m = author(act.input);
    return create("Memory", m.label, m.uniqueKey, "author", null, m.data);
  }
  if (act.action === "candidate") {
    check(c.collection, "Enable memory collection first.");
    const { label, data } = await evidence(tx, a, act);
    check(data.expires >= today(), "Evidence is outside its validity period.");
    return create(
      "Memory",
      label,
      hash(["memory", act.origin, act.ref, data.fingerprint]),
      act.origin,
      act.ref,
      data,
    );
  }
  if (act.action === "twin") {
    check(c.collection, "Enable memory collection first.");
    const profile = await behavioralProfile(user, 90);
    check(
      profile.twin && profile.source === a.source,
      "No verified Twin available.",
    );
    const f = profile.twin.findings.find(
      (x) => x.category === "association" || x.category === "difference",
    );
    check(f, "No supported difference or association in the last 90 days.");
    const snapshot = await collect(tx, user, profile.asOf, 90);
    check(
      profileFingerprint(snapshot.body) === profile.inputFingerprint,
      "Source data changed. Refresh the profile.",
    );
    const fingerprint = hash([
      profile.inputFingerprint,
      f.id,
      f.version,
      f.start,
      f.end,
    ]);
    const d = base({
      category:
        f.category === "association"
          ? "Statistical association"
          : "Observed pattern",
      topic: f.id,
      value: String(f.effect),
      verified: f.createdAt,
      start: f.start,
      end: f.end,
      n: f.n,
      method: f.method,
      limitation: f.limitation + " Observational only.",
      result: f.category,
      fingerprint,
      refs: f.refs
        .slice(0, 24)
        .map(
          (i) =>
            profile.twin!.sources[i].kind + " " + profile.twin!.sources[i].day,
        ),
      details: {
        algorithm: f.version,
        effect: f.effect,
        unit: f.unit,
        revision: profile.revision,
      },
    });
    return create(
      "Memory",
      f.statement,
      hash(["memory", "twin", fingerprint]),
      "twin",
      f.id,
      d,
    );
  }
  check("id" in act && "version" in act, "Invalid action.", 400);
  const row = await one(tx, a, act.id);
  const where = { ...a, id: row.id, version: act.version };
  check(row.version === act.version, stale);
  if (act.action === "delete") {
    check(
      !["Assessment", "Objective","Decision"].includes(row.kind),
      "Manage this record in its original workspace.",
    );
    check((await tx.knowledgeNode.deleteMany({ where })).count, stale);
    return { ok: true };
  }
  const update = async (d: Prisma.KnowledgeNodeUpdateManyMutationInput) => {
    check(
      (
        await tx.knowledgeNode.updateMany({
          where,
          data: { ...d, version: { increment: 1 } },
        })
      ).count,
      stale,
    );
    return { id: row.id };
  };
  if (act.action === "rename") {
    check(
      row.kind !== "Memory" && row.origin === "author",
      "Edit the original record.",
    );
    return update({
      label: act.label,
      uniqueKey: hash([row.kind, normalized(act.label)]),
    });
  }
  check(row.kind === "Memory", "Select a memory.", 400);
  const all = await memories(tx, a),
    m = all.find((x) => x.id === row.id)!;
  if (act.action === "edit") {
    check(
      c.collection && m.origin === "author",
      "Only your own entries can be edited with collection enabled.",
    );
    const revised = author(act.input);
    check(revised.data.topic === m.data?.topic, "Keep the original topic.");
    revised.data.events = [
      ...(m.data?.events ?? []),
      { at: timestamp(), event: "correction", version: m.version },
    ].slice(-32);
    return update({
      state: "PROPOSED",
      label: revised.label,
      uniqueKey: revised.uniqueKey,
      data: json(revised.data),
    });
  }
  check(
    m.status !== "STALE" && m.data,
    "Evidence changed or expired. Review the source or delete this entry.",
  );
  const d = m.data;
  const log = (event: string, minutes?: number) => {
    d.events = [
      ...d.events,
      { event, at: timestamp(), version: m.version, minutes },
    ].slice(-32);
  };
  if (act.action === "preview") {
    check(
      act.day >= today() && act.day <= shift(today(), 6),
      "Choose a current planning date.",
    );
    const binding = {
      id: row.id,
      version: m.version,
      permission: c.version,
      day: act.day,
    };
    const selected = await verifyMemory(tx, user, binding);
    check(selected, "No approved context.");
    return { binding, selected, duration: Number(d.details?.minutes ?? 25) };
  }
  if (act.action === "feedback") {
    check(
      c.collection && m.state === "ACTIVE" && m.status === "ACTIVE",
      "Feedback requires an active memory.",
    );
    check(
      (act.event === "outcome") === (act.minutes !== undefined),
      "Only outcomes require measured minutes.",
      400,
    );
    log(act.event, act.minutes);
    return update({ data: json(d) });
  }
  if (act.action === "scope") {
    check(
      c.collection &&
        ["PROPOSED", "USER_CONFIRMED", "ACTIVE"].includes(m.state),
      "Cannot change scope.",
    );
    d.context = act.context;
    delete d.confirmed;
    log("scope changed");
    return update({
      state: "PROPOSED",
      data: json(d),
      ...(row.origin === "author"
        ? { uniqueKey: hash([d.topic, normalized(d.value), d.context]) }
        : {}),
    });
  }
  if (act.action === "supersede") {
    check(
      m.conflicts.includes(act.keep),
      "Choose a conflicting memory to keep.",
    );
    log("superseded by " + act.keep);
    return update({ state: "SUPERSEDED", data: json(d) });
  }
  check(transitions[m.state]?.includes(act.action), "Unavailable transition.");
  const next: Record<string, string> = {
    reject: "REJECTED",
    confirm: "USER_CONFIRMED",
    activate: "ACTIVE",
    disable: "DISABLED",
    reopen: "PROPOSED",
  };
  if (["activate", "confirm", "reopen"].includes(act.action))
    check(c.collection, "Enable collection first.");
  if (act.action === "confirm") d.confirmed = timestamp();
  if (act.action === "reopen") delete d.confirmed;
  if (act.action === "activate") {
    check(!m.conflicts.length, "Resolve the conflict first.");
    if (m.origin === "experiment")
      check(
        d.result === "SUPPORTED_DIFFERENCE",
        "Only a supported result may inform a plan.",
      );
  }
  log(act.action);
  return update({ state: next[act.action], data: json(d) });
}
export async function mutateMemory(user: Owner, act: Action) {
  const result = await db.$transaction((tx) => mutation(tx, user, act), {
    isolationLevel: "Serializable",
    timeout: 12000,
  });
  if (!("binding" in result) || !result.binding) return result;
  const { binding, selected: m, duration } = result;
  const range = { start: binding.day, length: 1, scenario: null };
  const setup = await optimize(user, { action: "inspect", range });
  check("input" in setup && setup.input, "Planner unavailable.");
  const s = setup.input.settings;
  if (m.topic === "Personal reserve")
    s.personal = Math.max(s.personal, +m.value);
  else if (m.topic === "Study window") {
    s.mode = "clock";
    s.preference = m.value === "early" ? "early" : "late";
  } else {
    check(s.tasks.length < 50, "Plan is full.");
    s.tasks.push({
      id: "n" + randomUUID(),
      kind: "study",
      label: m.origin === "experiment" ? m.value : "Study block",
      minutes: m.origin === "experiment" ? duration : +m.value,
      after: null,
      original: null,
      required: true,
      priority: 3,
      due: 0,
      favorite: true,
    });
  }
  const generated = await optimize(
    user,
    { action: "generate", version: "7.0", settings: s },
    undefined,
    binding,
  );
  check(
    "id" in generated && generated.id,
    "This change does not fit. No schedule changed.",
  );
  return { proposal: generated.id, date: range.start };
}
