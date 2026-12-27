import { learningRevision } from "./learningRevision";
import "server-only";
import { verifyMemory, MemoryError, type Binding } from "./knowledge";
async function checkContext(tx: Tx, user: Owner, b?: Binding) {
  try {
    await verifyMemory(tx, user, b);
  } catch (e) {
    if (e instanceof MemoryError) throw new PlanError(e.status, e.message);
    throw e;
  }
}
import { z } from "zod";
import { createHash } from "node:crypto";
import { Prisma, type DailyPlan } from "@prisma/client";
import db from "./db";
import { identity, scope, request, type Tx, type Owner } from "./intelligence";
import {
  advance,
  proposalSchema,
  simulationReport,
  matches,
} from "./scenarioContract";
import { blockList, type PlanBlock } from "./planBlocks";
import { blockKey, completedBlocks } from "./dayView";
import { study } from "./behavior";
import {
  settings,
  response,
  dateAt,
  verify,
  goalLeft,
  type Context,
  type Action,
  type Settings,
  type Range,
  type Input,
  type Entry,
  type Candidate,
  type Packet,
  type Saved,
} from "./optimizationContract";

export class PlanError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
function ensure(
  ok: unknown,
  message = "Sources changed. Generate a fresh proposal.",
  code = 409,
): asserts ok {
  if (!ok) throw new PlanError(code, message);
}
const hash = (obj: unknown) =>
  createHash("sha256").update(JSON.stringify(obj)).digest("hex");
const iso = () => new Date().toISOString();
const mins = (v: number | null | undefined) => Math.round((v ?? 0) * 60);
const stamp = (s: string) => Date.parse(s);
const dayNumber = (date: string, start: string) =>
  Math.round((stamp(date) - stamp(start)) / 86400000);
const stale =
  "Saved scenario changed or expired. Refresh it in Simulation Studio.";
const fix = "Review the saved plan in the manual planner before optimizing.";
type Tag = {
  id: string;
  locked: boolean;
  key: string;
  after: string | null;
  priority: number;
  due: string;
  required: boolean;
  favorite: boolean;
  at: number | null;
};
type Metadata = {
  tags: Tag[];
  first: string;
  last: string;
  rest: number;
  personal: number;
  fixed: number;
  busy: { start: number; end: number }[];
  available: number;
  opening: number;
  closing: number;
};
const minute = z.number().int().min(0).max(1440);
const tagId = z.string().regex(/^[a-zA-Z0-9_-]{1,80}$/);
const metadata = z.strictObject({
  tags: z
    .array(
      z.strictObject({
        id: tagId,
        locked: z.boolean(),
        key: z.string(),
        after: tagId.nullable(),
        priority: z.number().int().min(1).max(5),
        due: z.iso.date(),
        required: z.boolean(),
        favorite: z.boolean(),
        at: minute.nullable(),
      }),
    )
    .max(16),
  first: z.iso.date(),
  last: z.iso.date(),
  rest: minute,
  personal: minute,
  fixed: minute,
  available: minute,
  opening: minute,
  closing: minute,
  busy: z.array(z.strictObject({ start: minute, end: minute })).max(12),
});
export function unpack(plan?: DailyPlan) {
  let extra;
  try {
    extra = JSON.parse(plan?.customFields || "{}");
  } catch {
    throw new PlanError(409, fix);
  }
  ensure(
    extra &&
      typeof extra === "object" &&
      !Array.isArray(extra) &&
      (!plan?.customFields || plan.customFields.length <= 15000),
    fix,
  );
  const parsed = blockList.safeParse(extra.timeBlocks ?? []);
  ensure(parsed.success, fix);
  const blocks = parsed.data,
    checked = completedBlocks(plan?.customFields, blocks);
  ensure(
    !extra.routineOsChecked ||
      (Array.isArray(extra.routineOsChecked) &&
        checked.filter(Boolean).length === extra.routineOsChecked.length),
    fix,
  );
  const parsedMeta = metadata.optional().safeParse(extra.scheduleV7);
  ensure(parsedMeta.success, fix);
  const m = parsedMeta.data;
  const valid =
    m &&
    Array.isArray(m.tags) &&
    m.tags.length === blocks.length &&
    blocks.every((b, i) => m.tags[i]?.key === blockKey(b, i));
  return { extra, blocks, checked, meta: valid ? m : undefined };
}
async function sources(tx: Tx, user: Owner, range: Range, restoring = false) {
  await scope(tx, user);
  const { start, length, scenario } = range,
    userId = user.id,
    source = identity(user).source;
  const asOf = iso(),
    today = asOf.slice(0, 10),
    last = dateAt(range, length - 1);
  ensure(
    start >= today && start <= advance(today, 28),
    "Choose today or a start within the next 28 UTC dates.",
    409,
  );
  const monday = advance(today, -((new Date(today).getUTCDay() + 6) % 7)),
    sunday = advance(monday, 6);
  const date = { gte: start, lte: last };
  const plans = await tx.dailyPlan.findMany({
    where: { userId, date },
    orderBy: { date: "asc" },
  });
  const observations = await tx.dailyRoutine.findMany({
    where: { userId, date: { gte: monday, lte: last } },
    orderBy: { date: "asc" },
    select: {
      date: true,
      status: true,
      studyHours: true,
      studyMinutes: true,
      workoutDurationMinutes: true,
      updatedAt: true,
    },
  });
  const goal = await tx.goal.findFirst({
    where: { userId, period: "WEEKLY", type: "STUDY_HOURS" },
    include: {
      revisions: {
        where: { effectiveDate: { lte: today } },
        orderBy: { effectiveDate: "desc" },
        take: 1,
      },
      _count: { select: { revisions: true } },
    },
  });
  const target = goal
    ? (goal.revisions[0]?.targetValue ??
      (goal._count.revisions ? null : goal.targetValue))
    : null;
  const observed = observations
    .filter((r) => r.date <= today && r.status !== "PLANNED")
    .reduce((a, r) => a + mins(study(r)), 0);
  const snapshot =
    scenario && !restoring
      ? await tx.simulationScenario.findFirst({
          where: { id: scenario, userId, source },
        })
      : null;
  const proposal = snapshot ? proposalSchema.parse(snapshot.input) : null;
  const report = snapshot?.report
    ? simulationReport.parse(snapshot.report)
    : null;
  if (scenario && !restoring) {
    ensure(
      snapshot &&
        proposal &&
        report &&
        !snapshot.stale &&
        proposal.start === start &&
        proposal.length === length &&
        report.source === source &&
        matches(report, [proposal]) &&
        report.asOf === snapshot.asOf.toISOString() &&
        report.asOf.slice(0, 10) === today &&
        (start !== today || asOf.slice(0, 16) === report.asOf.slice(0, 16)),
      stale,
    );
    ensure(
      proposal.policy === "add" &&
        proposal.blocks.every((b) => b.kind === "fixed") &&
        proposal.study <= 480 &&
        proposal.task <= 480 &&
        proposal.deadline > 0,
      "Use add mode, an open deadline, only timed fixed blocks and up to 480 minutes per task in the Studio.",
      400,
    );
  }
  const commitments = await tx.calendarCommitment.findMany({where:{userId,date},select:{date:true,start:true,end:true},orderBy:[{date:"asc"},{start:"asc"}]});
  const revision = hash([today, plans, observations, goal, snapshot, commitments]);
  return {
    plans, commitments,
    observations,
    observed,
    source,
    asOf,
    today,
    last,
    sunday,
    target,
    proposal,
    report,
    revision,
  };
}
type Sources = Awaited<ReturnType<typeof sources>>;
function prepare(range: Range, src: Sources, edited?: Settings) {
  const {
    asOf,
    today,
    source,
    proposal: p,
    report,
    revision,
    last,
    observations,
  } = src;
  const { start, length, scenario } = range;
  const tasks: Entry[] = [],
    completed: Context["completed"] = [],
    done = new Set<string>();
  const template: Settings = {
    start,
    length,
    scenario,
    revision,
    mode: "duration",
    available: p?.available ?? 480,
    rest: p?.rest ?? 0,
    personal: p?.personal ?? 30,
    fixed: p?.fixed ?? 0,
    opening: p?.opening ?? 0,
    closing: p?.closing ?? 1440,
    blocks:
      p?.blocks.map((b) => ({
        day: b.offset,
        start: b.at,
        end: b.at + b.minutes,
      })) ?? [],
    rate: report?.results[0].base.rate ?? null,
    preference: "early",
    tasks,
    event: null,
  };
  const s = edited ?? template;
  ensure(s.revision === revision);
  ensure(
    s.closing > s.opening &&
      s.blocks.every((b) => b.day < length && b.end > b.start),
    "Check window, fixed times and day offsets.",
    400,
  );
  if (edited && p)
    ensure(
      s.rest >= p.rest &&
        s.personal >= p.personal &&
        s.fixed >= p.fixed &&
        s.available <= p.available &&
        s.opening >= p.opening &&
        s.closing <= p.closing &&
        template.blocks.every((b) =>
          s.blocks.some(
            (x) => x.day === b.day && x.start === b.start && x.end === b.end,
          ),
        ),
      "Keep the saved scenario’s limits and protected commitments or refresh it in Studio.",
      400,
    );
  const weekly = src.target !== null && start <= src.sunday;
  const goal = p?.target ?? (weekly ? mins(src.target) : null);
  const period = p
    ? p.deadline
    : weekly
      ? Math.min(length, dayNumber(src.sunday, start) + 1)
      : length;
  let retainedStudy = 0;
  const details = Array.from({ length }, (_, i) => {
    const date = dateAt(s, i),
      plan = src.plans.find((r) => r.date === date);
    const { extra, blocks, checked, meta } = unpack(plan);
    if (meta)
      ensure(
        (meta.first >= start || start === today) && meta.last <= last,
        "Include all dates from the earlier approved plan to preserve dependencies.",
      );
    const log = observations.find(
      (r) => r.date === date && r.status !== "PLANNED",
    );
    const actual = log ? mins(study(log)) : 0,
      exercise = log?.workoutDurationMinutes ?? 0;
    const kept: { block: PlanBlock; done: boolean; id: string; tag?: Tag }[] =
      [];
    let studyTotal = 0,
      workout = 0,
      lockedStudy = 0,
      lockedExercise = 0,
      other = 0,
      doneStudy = 0,
      doneExercise = 0;
    blocks.forEach((b, j) => {
      const tag = meta?.tags[j],
        id = tag?.id ?? "p" + hash([plan?.id, j, blockKey(b, j)]).slice(0, 18);
      if (b.kind === "study") studyTotal += b.minutes;
      if (b.kind === "exercise") workout += b.minutes;
      const lock =
        checked[j] ||
        ((b.kind === "break" || b.kind === "personal") &&
          (!tag || tag.locked)) ||
        (b.kind === "study" && actual > 0) ||
        (b.kind === "exercise" && exercise > 0);
      if (lock) {
        kept.push({ block: b, done: checked[j], id, tag });
        if (checked[j]) {
          done.add(id);
          completed.push({ day: i, label: b.label, minutes: b.minutes });
          if (b.kind === "study") doneStudy += b.minutes;
          if (b.kind === "exercise") doneExercise += b.minutes;
        } else if (b.kind === "study") lockedStudy += b.minutes;
        else if (b.kind === "exercise") lockedExercise += b.minutes;
        else other += b.minutes;
      } else
        tasks.push({
          ...b,
          id,
          original: i,
          priority: tag?.priority ?? 3,
          required: tag?.required ?? true,
          due: tag
            ? Math.min(length - 1, dayNumber(tag.due, start))
            : length - 1,
          after: tag?.after ?? null,
          favorite: tag?.favorite ?? false,
        });
    });
    const baseStudy = Math.max(0, mins(plan?.plannedStudyHours) - studyTotal),
      baseExercise = Math.max(0, (plan?.plannedWorkoutMinutes ?? 0) - workout);
    const remaining = Math.max(
      0,
      baseStudy + lockedStudy + doneStudy - Math.max(actual, doneStudy),
    );
    const remainingWorkout = Math.max(
      0,
      baseExercise +
        lockedExercise +
        doneExercise -
        Math.max(exercise, doneExercise),
    );
    if (i < period) retainedStudy += remaining;
    const elapsed =
      date === today ? Math.ceil((stamp(asOf) - stamp(today)) / 60000) : 0;
    const open = Math.max(elapsed, s.opening, meta?.opening ?? 0),
      end = Math.min(s.closing, meta?.closing ?? 1440);
    const busy = s.blocks
      .filter((b) => b.day === i)
      .map(({ start, end }) => ({ start, end }));
    for (const interval of meta?.busy ?? [])
      if (
        !busy.some((b) => b.start === interval.start && b.end === interval.end)
      )
        busy.push(interval);
    ensure(
      !kept.some(
        (k) =>
          !k.done && k.tag?.at != null && k.tag.at + k.block.minutes > elapsed,
      ),
      "A timed block has partial activity. Check or review it manually before optimizing.",
    );
    const persistent = busy.slice();
    for(const {start,end} of src.commitments.filter(b=>b.date===date)){
      ensure(!busy.some(b=>b.start<end && b.end>start),"A fixed commitment overlaps your calendar. Review the timing.",409);
      busy.push({start,end});
    }
    ensure(busy.length <= 12, fix);
    const day = {
      start: open,
      end,
      available: Math.min(s.available, meta?.available ?? 1440),
      fixed: Math.max(s.fixed, meta?.fixed ?? 0),
      rest: Math.max(s.rest, mins(plan?.plannedSleepHours), meta?.rest ?? 0),
      personal: Math.max(s.personal, meta?.personal ?? 0),
      reserved: remaining + remainingWorkout + other,
      busy: busy
        .filter((b) => b.end > elapsed)
        .map((b) => ({ ...b, start: Math.max(elapsed, b.start) })),
      slots: 16 - kept.length,
      room: Math.max(
        0,
        1440 -
          kept.reduce((a, r) => a + r.block.minutes, 0) -
          baseStudy -
          baseExercise,
      ),
    };
    if (p) {
      const add = (name: string, minutes: number, kind: Entry["kind"]) => {
        if (minutes)
          tasks.push({
            id:
              "s" +
              hash([scenario, revision, i, kind, tasks.length]).slice(0, 20),
            label: name,
            kind,
            minutes,
            original: null,
            priority: 3,
            due: p.deadline - 1,
            after: null,
            required: false,
            favorite: false,
          });
      };
      if (p.days.includes(i)) add("Scenario study · " + date, p.study, "study");
      add(
        "Scenario " + p.category + " · " + date,
        p.task,
        p.category === "exercise" ? "exercise" : "personal",
      );
    }
    return { date, plan, extra, kept, day, persistent, baseStudy, baseExercise };
  });
  const pinned = new Set(details.flatMap((d) => d.kept.map((k) => k.id)));
  for (const d of details)
    for (const k of d.kept) {
      if (!k.done && k.tag?.after && !done.has(k.tag.after))
        throw new PlanError(
          409,
          "An activity with logged progress has an unfinished dependency. Review it manually.",
        );
    }
  for (const t of tasks) if (t.after && done.has(t.after)) t.after = null;
  ensure(
    tasks.every((t) => !t.after || tasks.some((u) => u.id === t.after)),
    "A dependency is outside the selected dates or tied to logged activity. Review the plan manually.",
  );
  ensure(tasks.length <= 50, "Use fewer dates or at most 50 tasks.", 400);
  const original = new Map(tasks.map((t) => [t.id, t]));
  const ids = new Set(s.tasks.map((t) => t.id));
  ensure(
    ids.size === s.tasks.length &&
      s.tasks.every((t) => !pinned.has(t.id)) &&
      tasks.every((t) => ids.has(t.id)),
    "Reload tasks before generating.",
    400,
  );
  const effective = s.tasks.map((t) => {
    const old = original.get(t.id);
    if (old)
      ensure(
        old.original === t.original &&
          old.label === t.label &&
          old.minutes === t.minutes &&
          old.kind === t.kind &&
          (!old.after || old.after === t.after),
        "Existing task identity or dependency changed.",
        400,
      );
    else
      ensure(
        t.original === null && /^n[a-z0-9_-]+$/i.test(t.id),
        "Invalid added task.",
        400,
      );
    ensure(
      t.due < length && (!t.after || ids.has(t.after)),
      "Choose a dependency in this plan and a valid due day.",
      400,
    );
    return { ...t, earliest: 0 };
  });
  const days = details.map((d) => d.day);
  const e = s.event;
  if (e) {
    const t = effective.find((t) => t.id === e.task);
    if (e.origin === "incomplete")
      ensure(
        t &&
          t.original !== null &&
          dateAt(s, t.original) === today &&
          e.kind === "missed",
        "Observed incomplete work requires an unchecked block for today.",
        400,
      );
    if (["loss", "commitment", "delay"].includes(e.kind)) {
      ensure(!e.task && e.value > 0, "Specify minutes lost on day one.", 400);
      if (e.kind === "loss")
        days[0].available = Math.max(0, days[0].available - e.value);
      if (e.kind === "commitment") days[0].fixed += e.value;
      if (e.kind === "delay")
        days[0].start = Math.min(1440, days[0].start + e.value);
    } else {
      ensure(t, "Choose the affected task.", 400);
      if (e.kind === "missed" || e.kind === "cancelled")
        t.earliest = (t.original ?? 0) + 1;
      else if (e.kind === "deadline") {
        ensure(
          e.value >= 1 && e.value <= length,
          "Choose a due day inside this plan.",
          400,
        );
        t.due = e.value - 1;
      } else if (e.kind === "priority") {
        ensure(e.value >= 1 && e.value <= 5, "Use priority 1–5.", 400);
        t.priority = e.value;
      } else {
        ensure(
          e.value > 0 && t.minutes + e.value <= 480,
          "An extended task must fit within 480 minutes.",
          400,
        );
        t.minutes += e.value;
      }
    }
  }
  const parsed = settings.safeParse(s);
  ensure(parsed.success, fix);
  const input: Input = {
    settings: s,
    effective,
    days,
    completed,
    observed: p?.target ? 0 : weekly ? src.observed : 0,
    goal,
    period,
    source,
    reference: p
      ? "Hypothetical · " +
        p.name +
        " · " +
        report?.baseline +
        " · " +
        report?.asOf
      : weekly
        ? "Current weekly study goal · UTC Sunday"
        : "User estimates · no linked study goal",
    rateSource:
      s.rate === null
        ? "No execution evidence"
        : report && s.rate === template.rate
          ? p?.rate === null
            ? "Scenario historical rate"
            : "Scenario assumption"
          : "Entered assumption",
    baseline: report?.results[0].base.days.map((d) => d.baseline) ?? [],
    retainedStudy,
    asOf,
  };
  return { input, details };
}

function writes(prepared: ReturnType<typeof prepare>, candidate: Candidate) {
  const { input, details } = prepared,
    s = input.settings;
  return details.flatMap(
    ({ date, plan, extra, kept, day, persistent, baseStudy, baseExercise }, i) => {
      const moves = candidate.rows
        .filter((r) => r.day === i)
        .sort((a, b) => (a.at ?? 0) - (b.at ?? 0));
      if (!moves.length && !input.effective.some((t) => t.original === i))
        return [];
      const blocks = kept.map((k) => k.block),
        tags: Tag[] = kept.map((k, j) => ({
          id: k.id,
          locked: true,
          key: blockKey(k.block, j),
          after: k.tag?.after ?? null,
          priority: k.tag?.priority ?? 3,
          due: k.tag?.due ?? date,
          required: true,
          favorite: k.tag?.favorite ?? false,
          at: k.tag?.at ?? null,
        }));
      const checked = kept.flatMap((k, j) =>
        k.done ? [blockKey(k.block, j)] : [],
      );
      for (const r of moves) {
        const t = input.effective.find((t) => t.id === r.id)!;
        const block = { label: t.label, kind: t.kind, minutes: t.minutes };
        tags.push({
          id: t.id,
          locked: false,
          key: blockKey(block, blocks.length),
          after: t.after,
          due: dateAt(s, t.due),
          priority: t.priority,
          required: t.required,
          favorite: t.favorite,
          at: r.at,
        });
        blocks.push(block);
      }
      const meta: Metadata = {
        tags,
        first: s.start,
        last: dateAt(s, s.length - 1),
        rest: day.rest,
        personal: day.personal,
        fixed: day.fixed,
        busy: persistent,
        available: day.available,
        opening: day.start,
        closing: day.end,
      };
      const customFields = JSON.stringify({
        ...extra,
        timeBlocks: blocks,
        routineOsChecked: checked,
        scheduleV7: meta,
      });
      const sum = (kind: string) =>
        blocks.reduce((a, b) => a + (b.kind === kind ? b.minutes : 0), 0);
      const total = baseStudy + sum("study"),
        workout = baseExercise + sum("exercise");
      ensure(
        customFields.length <= 15000 &&
          blockList.safeParse(blocks).success &&
          total <= 1440 &&
          workout <= 1440,
        fix,
      );
      const data = {
        customFields,
        plannedStudyHours: total
          ? total / 60
          : plan?.plannedStudyHours == null
            ? null
            : 0,
        plannedWorkoutMinutes:
          workout || (plan?.plannedWorkoutMinutes == null ? null : 0),
      };
      return [{ date, plan, data }];
    },
  );
}
type Prior = {
  date: string;
  old: null | {
    customFields: string | null;
    plannedStudyHours: number | null;
    plannedWorkoutMinutes: number | null;
  };
};
type Decision = { strategy: string; post: string; prior: Prior[] };
const json = (o: unknown): Prisma.InputJsonValue =>
  JSON.parse(JSON.stringify(o));
async function locked<T>(user: Owner, fn: (tx: Tx) => Promise<T>) {
  return db.$transaction(
    async (tx) => {
      await scope(tx, user);
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtextextended(${user.id},311))::text`;
      return fn(tx);
    },
    { isolationLevel: "Serializable", timeout: 8000 },
  );
}
type TrialLink = { id: string; version: number; digest: string };
async function checkTrial(
  tx: Tx,
  userId: string,
  source: string,
  lab?: TrialLink,
) {
  if (!lab) return;
  const row = await tx.personalExperiment.findFirst({
    where: {
      userId,
      source,
      id: lab.id,
      version: lab.version,
      state: "evaluated",
    },
    select: { report: true },
  });
  const report = row?.report as { digest?: string; status?: string } | null;
  ensure(
    report?.status === "SUPPORTED_DIFFERENCE" && report.digest === lab.digest,
    "Experiment evidence changed. Review the latest results in Experiment Lab.",
  );
}
// Read-only preview. The standard generation path alone can store a proposal.
export async function previewAlternatives(user: Owner, s: Settings) {
  const { input } = await db.$transaction(
    async (tx) => prepare(s, await sources(tx, user, s), s),
    { isolationLevel: "RepeatableRead" },
  );
  const { owner, source } = identity(user);
  const wire = {
    version: "7.0",
    owner,
    source,
    start: s.start,
    mode: s.mode,
    revision: s.revision,
    days: input.days,
    tasks: input.effective.map((t) => ({
      id: t.id,
      kind: t.kind,
      minutes: t.minutes,
      priority: t.priority,
      original: t.original,
      earliest: t.earliest,
      due: t.due,
      after: t.after,
      required: t.required,
      favorite: t.favorite,
    })),
    target: goalLeft(input),
    period: input.period,
    rate: s.rate,
    preference: s.preference,
    event: s.event,
  };
  const { owner: echo, ...report } = response.parse(
    await request("optimization/generate", JSON.stringify(wire)),
  );
  const valid = report.candidates.length > 0;
  if (
    echo !== owner ||
    report.source !== source ||
    report.revision !== s.revision ||
    (report.status === "FEASIBLE") !== valid ||
    new Set(report.candidates.map((c) => c.strategy)).size !==
      report.candidates.length ||
    report.candidates.some(
      (c) =>
        verify(input, c).length ||
        !report.attempts.some(
          (t) =>
            t.strategy === c.strategy &&
            ["FEASIBLE", "OPTIMAL"].includes(t.status),
        ),
    )
  )
    throw Error("Invalid proposal");
  return { input, report };
}

async function generate(
  user: Owner,
  s: Settings,
  lab?: TrialLink,
  memory?: Binding,
  learning?: string,
) {
  const {input, report} = await previewAlternatives(user,s);
  const {source} = identity(user);
  const payload = { input, report };
  if (!report.candidates.length) return { payload, id: null };
  return locked(user, async (tx) => {
    const src = await sources(tx, user, s);
    const updated = prepare(s, src, s);
    for (const c of report.candidates) {
      ensure(!verify(updated.input, c, true).length);
      writes(updated, c);
    }
    ensure(
      (await tx.planProposal.count({
        where: { userId: user.id, source, status: "pending" },
      })) < 20,
      "Reject a pending proposal before saving another.",
    );
    await checkTrial(tx, user.id, source, lab);
    await checkContext(tx, user, memory);
    if (learning && learning !== (await learningRevision(tx, user)))
      throw new PlanError(
        409,
        "Learning evidence changed. Generate a fresh proposal.",
      );
    const row = await tx.planProposal.create({
      data: {
        userId: user.id,
        source,
        payload: json({
          ...payload,
          originalDates: src.plans.map((p) => p.date),
          ...(lab ? { lab } : {}),
          ...(memory ? { memory } : {}),
          ...(learning ? { learning } : {}),
        }),
      },
    });
    return { id: row.id, payload };
  });
}
async function history(user: Owner) {
  const { source } = identity(user);
  return db.$transaction(async (tx) => {
    await scope(tx, user);
    const rows = [
      ...(await tx.planProposal.findMany({
        where: { userId: user.id, source, status: "pending" },
        orderBy: { createdAt: "desc" },
        take: 20,
      })),
      ...(await tx.planProposal.findMany({
        where: { userId: user.id, source, status: { not: "pending" } },
        orderBy: { createdAt: "desc" },
        take: 12,
      })),
    ];
    const visible = rows;
    const items: Saved[] = [];
    for (const r of visible) {
      const { input, report } = r.payload as unknown as Packet;
      const choice = (r.decision as unknown as Decision | null)?.strategy;
      const item: Saved = {
        id: r.id,
        createdAt: r.createdAt.toISOString(),
        status: r.status,
        payload: { input, report },
        memory: !!(r.payload as { memory?: Binding }).memory,
        choice,
      };
      if (r.status === "applied") {
        const s = input.settings;
        const end = dateAt(s, s.length - 1),
          date = { gte: s.start, lte: end };
        const plans = await tx.dailyPlan.findMany({
          where: { userId: user.id, date },
        });
        const logs = await tx.dailyRoutine.findMany({
          where: {
            userId: user.id,
            date: { gte: s.start, lte: [end, iso().slice(0, 10)].sort()[0] },
            status: { not: "PLANNED" },
          },
          select: { studyMinutes: true, studyHours: true },
        });
        let checked = 0,
          tracked = 0;
        const assigned =
          report.candidates.find((c) => c.strategy === choice)?.rows ?? [];
        for (const p of plans) {
          try {
            const { meta, checked: flags } = unpack(p);
            meta?.tags.forEach((tag, i) => {
              if (
                assigned.some(
                  (a) => a.id === tag.id && dateAt(s, a.day) === p.date,
                )
              ) {
                tracked++;
                checked += Number(flags[i]);
              }
            });
          } catch {
            continue;
          }
        }
        const measured = logs.filter((r) => study(r) !== null);
        item.outcome = {
          tracked,
          checked,
          observations: measured.length,
          minutes: measured.reduce((a, r) => a + mins(study(r)), 0),
        };
      }
      items.push(item);
    }
    return { items };
  });
}
export async function optimize(
  user: Owner,
  action?: Action,
  lab?: TrialLink,
  memory?: Binding,
  learning?: string,
) {
  const { source } = identity(user);
  if (!action) return history(user);
  if (action.action === "inspect") {
    const range = action.range;
    return db.$transaction(
      async (tx) => ({
        input: prepare(range, await sources(tx, user, range)).input,
      }),
      { isolationLevel: "RepeatableRead" },
    );
  }
  if (action.action === "generate")
    return generate(user, action.settings, lab, memory, learning);
  return locked(user, async (tx) => {
    const where = { id: action.id, userId: user.id, source };
    const row = await tx.planProposal.findFirst({ where });
    ensure(row, "Proposal unavailable.", 404);
    const { input, report } = row.payload as unknown as Packet;
    const s = settings.parse(input.settings);
    const now = new Date();
    if (action.action === "restore") {
      ensure(
        row.status === "applied",
        "Only a current applied proposal can be restored.",
      );
      const decision = row.decision as unknown as Decision;
      const current = await sources(tx, user, s, true);
      ensure(
        current.revision === decision.post,
        "Records changed after approval. Restore would overwrite newer work.",
      );
      for (const prior of decision.prior) {
        const plan = current.plans.find((r) => r.date === prior.date);
        ensure(plan);
        const filter = {
          id: plan.id,
          userId: user.id,
          updatedAt: plan.updatedAt,
        };
        ensure(
          (prior.old
            ? await tx.dailyPlan.updateMany({ where: filter, data: prior.old })
            : await tx.dailyPlan.deleteMany({ where: filter })
          ).count === 1,
        );
      }
      ensure(
        (
          await tx.planProposal.updateMany({
            where: { ...where, status: "applied" },
            data: {
              status: "restored",
              decidedAt: now,
              decision: json({ strategy: decision.strategy }),
            },
          })
        ).count === 1,
      );
      return { status: "restored" };
    }
    ensure(row.status === "pending", "This proposal has already been decided.");
    if (action.action === "reject") {
      ensure(
        (
          await tx.planProposal.updateMany({
            where: { ...where, status: "pending" },
            data: { status: "rejected", decidedAt: now },
          })
        ).count === 1,
      );
      return { status: "rejected" };
    }
    await checkTrial(
      tx,
      user.id,
      source,
      (row.payload as { lab?: TrialLink }).lab,
    );
    await checkContext(tx, user, (row.payload as { memory?: Binding }).memory);
    const learning = (row.payload as { learning?: string }).learning;
    if (learning && learning !== (await learningRevision(tx, user)))
      throw new PlanError(
        409,
        "Learning evidence changed. Generate a fresh proposal.",
      );
    const src = await sources(tx, user, s),
      current = prepare(s, src, s);
    ensure(
      src.today === input.asOf.slice(0, 10) &&
        report.revision === src.revision &&
        report.source === source,
    );
    if (action.action === "check") {
      ensure(
        report.candidates.every((c) => !verify(current.input, c, true).length),
      );
      return { status: "current" };
    }
    const candidate = report.candidates.find(
      (c) => c.strategy === action.strategy,
    );
    ensure(
      candidate &&
        verify(input, candidate).length === 0 &&
        verify(current.input, candidate, true).length === 0,
      "This alternative no longer fits. Please regenerate.",
    );
    const prior: Prior[] = [];
    const changed = writes(current, candidate);
    ensure(changed.length, "No plan changes to apply.", 400);
    for (const { date, plan, data } of changed) {
      prior.push({
        date,
        old: plan
          ? {
              customFields: plan.customFields,
              plannedStudyHours: plan.plannedStudyHours,
              plannedWorkoutMinutes: plan.plannedWorkoutMinutes,
            }
          : null,
      });
      if (plan)
        ensure(
          (
            await tx.dailyPlan.updateMany({
              where: {
                id: plan.id,
                userId: user.id,
                updatedAt: plan.updatedAt,
              },
              data,
            })
          ).count === 1,
        );
      else
        await tx.dailyPlan.create({ data: { userId: user.id, date, ...data } });
    }
    const post = (await sources(tx, user, s, true)).revision;
    ensure(
      (
        await tx.planProposal.updateMany({
          where: { ...where, status: "pending" },
          data: {
            status: "applied",
            decidedAt: now,
            decision: json({ strategy: action.strategy, prior, post }),
          },
        })
      ).count === 1,
    );
    return { status: "applied", dates: changed.map((c) => c.date) };
  });
}
