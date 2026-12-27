import { manual as manualQuestion, type Question } from "./learningContract";
import "server-only";
import { randomInt, randomUUID } from "node:crypto";
import { Prisma, type PersonalExperiment } from "@prisma/client";
import db from "./db";
import { identity, scope, request, type Owner, type Tx } from "./intelligence";
import { optimize } from "./optimization";
import {
  actions,
  allowed,
  assignment,
  result,
  dates,
  sequenceFits,
  validEntry,
  type Action,
  type LabItem,
} from "./labContract";
import {
  constraints,
  hash,
  readings,
  requireLab,
  unpackLab,
  today,
} from "./labSources";
import { shift } from "./behavior";
const json = (o: unknown): Prisma.InputJsonValue =>
  JSON.parse(JSON.stringify(o));
const stale = "The experiment changed. Refresh and review its latest version.";
function envelope(user: Owner, r: PersonalExperiment) {
  const { seed, p, revision } = unpackLab(r);
  const {
    start,
    pairs,
    gap,
    method,
    manual,
    minimum,
    threshold,
    primary,
    secondary,
  } = p;
  return {
    version: "8.0",
    owner: identity(user).owner,
    source: r.source,
    revision,
    start,
    pairs,
    gap,
    method,
    manual,
    minimum,
    threshold,
    primary,
    secondary,
    seed,
  };
}
function checkReceipt(
  d: ReturnType<typeof envelope>,
  res: { owner: string; source: string; revision: number },
) {
  if (
    res.owner !== d.owner ||
    res.source !== d.source ||
    res.revision !== d.revision
  )
    throw Error("Invalid evidence");
}
async function evaluate(user: Owner, r: PersonalExperiment, item: LabItem) {
  const design = envelope(user, r);
  const rows = item.rows.map(
    ({ day, assigned, value, secondary, followed, deviation }) => ({
      day,
      assigned,
      value,
      secondary,
      followed,
      deviation,
    }),
  );
  const payload = {
    design,
    closed: today(),
    rows,
    state: item.state,
    interrupted: item.interruptions > 0,
    late: item.approvedAt?.slice(0, 10) === design.start,
  };
  const parsed = result.parse(
    await request("experiments/evaluate", JSON.stringify(payload)),
  );
  checkReceipt(design, parsed);
  const match = (key: "A" | "B", g: typeof parsed.a) => {
    const group = rows.filter((r) => r.assigned === key),
      xs = group.flatMap((r) => (r.value === null ? [] : [r.value]));
    return (
      g.n === xs.length &&
      g.assigned === group.length &&
      g.missing === group.length - xs.length &&
      g.adhered === group.filter((r) => r.followed === key).length &&
      g.known === group.filter((r) => r.followed).length &&
      (xs.length
        ? g.mean !== null &&
          Math.abs(g.mean - xs.reduce((a, b) => a + b, 0) / xs.length) < 0.00001
        : g.mean === null)
    );
  };
  const { owner, ...report } = parsed;
  const { a, b, effect, test, review, status } = report;
  if (
    !owner ||
    !match("A", a) ||
    !match("B", b) ||
    (a.mean === null || b.mean === null
      ? effect !== null
      : effect === null || Math.abs(effect - (a.mean - b.mean)) > 0.00001)
  )
    throw Error("Invalid summaries");
  if (
    test &&
    (design.method !== "blocked" ||
      design.pairs < 6 ||
      a.missing + b.missing ||
      payload.interrupted ||
      payload.late ||
      rows.some((r) => r.deviation || r.followed !== r.assigned))
  )
    throw Error("Unsupported inference");
  if (
    (status === "SUPPORTED_DIFFERENCE") !== !!review ||
    (review &&
      (!test ||
        test.p > 0.05 ||
        effect === null ||
        Math.abs(effect) < design.threshold ||
        review !== (effect > 0 ? "A" : "B")))
  )
    throw Error("Invalid recommendation");
  return { ...report, digest: hash(item.rows), asOf: new Date().toISOString() };
}
export async function listLab(user: Owner, id?: string, compact = false) {
  const { source } = identity(user);
  return db.$transaction(
    async (tx) => {
      await scope(tx, user);
      const rows = await tx.personalExperiment.findMany({
        where: { userId: user.id, source, id },
        orderBy: { createdAt: "desc" },
        take: 40,
      });
      if (id) requireLab(rows.length, "Experiment unavailable.", 404);
      const current = today();
      const index = rows.map((r) => {
        const { p, state, slots, entries, revision, pauses } = unpackLab(r);
        const slot = pauses.some(
          (x) => current >= x.from && (!x.to || current <= x.to),
        )
          ? undefined
          : slots.find((s) => s.day === current);
        return {
          id: r.id,
          state,
          title: p.title,
          start: p.start,
          revision,
          recorded: Object.keys(entries).length,
          total: 2 * p.pairs,
          assigned:
            state === "active" && slot
              ? slot.assigned === "A"
                ? p.a
                : p.b
              : null,
          pending: !!slot && !entries[current],
          finding: (r.report as LabItem["report"])?.status ?? null,
        };
      });
      const chosen =
        rows.find((_, i) => index[i].assigned) ??
        rows.find((_, i) => index[i].state === "active") ??
        rows[0];
      return {
        index,
        source,
        today: current,
        item: compact || !chosen ? null : await readings(tx, chosen),
      };
    },
    { isolationLevel: "RepeatableRead" },
  );
}
async function labAction(tx: Tx, user: Owner, a: Action) {
  const { source } = identity(user),
    where = { userId: user.id, source };
  await scope(tx, user);
  await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtextextended(${user.id},812))::text`;
  const now = new Date(),
    current = today();
  async function checkQuiz(quiz?: string) {
    if (!quiz) return;
    const row = await tx.learningRecord.findFirst({
      where: { ...where, id: quiz, kind: "quiz", state: "current" },
    });
    requireLab(
      row &&
        (row.payload as unknown as { questions: Question[] }).questions.some(
          (q) => !manualQuestion(q.kind),
        ),
      "Choose an accessible version with scored questions.",
      404,
    );
  }
  if (a.action === "create" || a.action === "edit")
    await checkQuiz(a.protocol.quiz);
  if (a.action === "create") {
    requireLab(
      (await tx.personalExperiment.count({ where })) < 40,
      "Delete a previous experiment before adding more.",
    );
    const row = await tx.personalExperiment.create({
      data: {
        ...where,
        protocol: json({ ...a.protocol, seed: randomInt(2147483647) }),
      },
    });
    return { id: row.id };
  }
  const id = a.id;
  const r = await tx.personalExperiment.findFirst({ where: { ...where, id } });
  requireLab(r, "Experiment unavailable.", 404);
  const { p, seed, history, revision, slots, pauses, entries, state } =
    unpackLab(r);
  const last = dates(p).at(-1)!;
  const filter = { ...where, id, version: r.version };
  requireLab(r.version === a.version, stale);
  if (a.action === "delete") {
    requireLab(
      (await tx.personalExperiment.deleteMany({ where: filter })).count === 1,
      stale,
    );
    return { id: null };
  }
  const effective =
    r.report && a.action === "evaluate" ? (await readings(tx, r)).state : state;
  requireLab(
    allowed[effective].includes(a.action),
    "Action unavailable in this experiment state.",
  );
  const data: Prisma.PersonalExperimentUpdateManyMutationInput = {
    version: { increment: 1 },
  };
  switch (a.action) {
    case "edit":
      requireLab(revision < 100, "Revision limit reached.");
      data.history = json([...history, { protocol: p, at: now.toISOString() }]);
      data.protocol = json({ ...a.protocol, seed });
      data.state = "draft";
      data.sequence = [];
      break;
    case "review": {
      await checkQuiz(p.quiz);
      await constraints(tx, r, p);
      const d = envelope(user, r),
        res = assignment.parse(
          await request("experiments/assign", JSON.stringify(d)),
        );
      checkReceipt(d, res);
      if (!sequenceFits(p, res.sequence)) throw Error("Invalid sequence");
      data.sequence = json(res.sequence);
      data.state = "ready";
      break;
    }
    case "activate": {
      await checkQuiz(p.quiz);
      await constraints(tx, r, p);
      requireLab(sequenceFits(p, slots), "Review assignments first.");
      data.state = p.start === current ? "active" : "scheduled";
      data.approvedAt = now;
      break;
    }
    case "pause":
      data.pauses = json([...pauses, { from: current, to: null }]);
      data.state = "paused";
      break;
    case "resume":
      requireLab(
        current <= last,
        "The observation period has ended. Complete or cancel.",
      );
      data.pauses = json(pauses.map((x) => (x.to ? x : { ...x, to: current })));
      data.state = current < p.start ? "scheduled" : "active";
      break;
    case "cancel":
      if (r.approvedAt && state !== "paused")
        data.pauses = json([...pauses, { from: current, to: null }]);
      data.state = "cancelled";
      break;
    case "complete":
      requireLab(
        current > last,
        "Complete only after the final UTC observation date.",
      );
      data.state = "completed";
      break;
    case "record":
    case "removeEntry": {
      requireLab(
        slots.some((s) => s.day === a.day) &&
          a.day <= current &&
          !!r.approvedAt &&
          !pauses.some((x) => a.day >= x.from && (!x.to || a.day <= x.to)),
        "Choose an elapsed or current assigned date outside paused periods.",
        400,
      );
      const prior = entries[a.day];
      if (a.action === "removeEntry") {
        requireLab(prior, "No existing entry.");
        delete entries[a.day];
      } else {
        requireLab(
          validEntry(p, a.entry),
          "Check actual strategy, outcome and denominator.",
          400,
        );
        requireLab(
          !!prior === a.replace,
          "Duplicate or outdated entry. Use correction to replace it.",
        );
        entries[a.day] = { ...a.entry, at: now.toISOString() };
      }
      data.entries = json(entries);
      data.report = Prisma.DbNull;
      if (state === "evaluated" || state === "insufficient")
        data.state = "completed";
      break;
    }
    case "evaluate": {
      requireLab(
        r.approvedAt && current > last,
        "The observation window is still open.",
      );
      const item = await readings(tx, r);
      requireLab(
        !item.report,
        "A final result already exists. Review the evidence.",
      );
      const report = await evaluate(user, r, item);
      data.report = json(report);
      data.state = ["NO_RESULTS", "INSUFFICIENT_OBSERVATIONS"].includes(
        report.status,
      )
        ? "insufficient"
        : "evaluated";
      break;
    }
    case "propose": {
      const item = await readings(tx, r),
        arm = item.report?.review;
      requireLab(
        arm && item.report?.status === "SUPPORTED_DIFFERENCE",
        "Only a current supported result can enter planner review.",
      );
      return {
        id,
        handoff: {
          lab: { id, version: r.version, digest: item.report.digest },
          strategy: arm === "A" ? p.a : p.b,
          minutes: p.minutes,
          available: p.available,
          rest: p.rest,
          personal: p.personal,
          fixed: p.fixed,
        },
      };
    }
  }
  requireLab(
    (await tx.personalExperiment.updateMany({ where: filter, data })).count ===
      1,
    stale,
  );
  return { id };
}
export async function handleLab(user: Owner, input: Action) {
  const a = actions.parse(input);
  const result = await db.$transaction((tx) => labAction(tx, user, a), {
    timeout: 10000,
    isolationLevel: "Serializable",
  });
  if (!result.handoff) return result;
  const h = result.handoff,
    range = { start: shift(today(), 1), length: 1, scenario: null };
  const setup = await optimize(user, { action: "inspect", range });
  requireLab("input" in setup && setup.input, "Planner input is unavailable.");
  const s = setup.input.settings;
  const generated = await optimize(
    user,
    {
      action: "generate",
      version: "7.0",
      settings: {
        ...s,
        available: h.available,
        personal: h.personal,
        rest: h.rest,
        fixed: h.fixed,
        tasks: [
          ...s.tasks,
          {
            id: "n" + randomUUID(),
            kind: "study",
            label: h.strategy,
            minutes: h.minutes,
            after: null,
            original: null,
            required: true,
            priority: 3,
            due: 0,
            favorite: true,
          },
        ],
      },
    },
    h.lab,
  );
  requireLab(
    "id" in generated && generated.id,
    "The proposed strategy does not fit tomorrow. Review My Day.",
  );
  return { id: result.id, proposal: generated.id, date: range.start };
}
