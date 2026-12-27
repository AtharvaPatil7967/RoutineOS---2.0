import db from "../db";
import type { Tx } from "../intelligence";
import { getLocalDayOfWeek } from "../dateUtils";
import { readWeights, calculateDailyScore } from "../scoring";
import { routineInput } from "../input";
import { blockList } from "../planBlocks";
import {
  envelope,
  operation,
  preview,
  type Operation,
  type Preview,
} from "./contract";
import { z } from "zod";
import { Prisma } from "@prisma/client";

export const approval = z.strictObject({
  id: z.string().cuid(),
  request: z.uuid(),
  action: z.enum(["approve", "reject"]),
  confirm: z.literal(true),
});
const requireCurrent = (valid: unknown) => {
  if (!valid) throw Error("Conflict");
};
async function prepare(
  tx: Tx,
  userId: string,
  op: Operation,
  expires: string,
  commit = false,
): Promise<Preview> {
  const { date } = operation.parse(op);
  const show = (
    id: string | undefined,
    stamp: Date | undefined,
    permission: string,
    before: string,
    after: string,
  ) =>
    preview.parse({
      version: id && stamp ? id + "@" + stamp.toISOString() : "new",
      before,
      after,
      permission,
      operation: op,
      expires,
      state: "pending",
    });
  if (op.kind === "goal") {
    const key = { userId, type: "STUDY_HOURS", period: "WEEKLY" };
    const old = await tx.goal.findUnique({
      where: { userId_type_period: key },
      include: { revisions: { orderBy: { effectiveDate: "desc" }, take: 1 } },
    });
    requireCurrent(
      !old?.revisions[0] || old.revisions[0].effectiveDate <= date,
    );
    requireCurrent(old?.targetValue !== op.hours);
    if (commit) {
      const g = await tx.goal.upsert({
        where: { userId_type_period: key },
        create: { ...key, targetValue: op.hours },
        update: { targetValue: op.hours },
      });
      if (
        old &&
        !old.revisions.length &&
        old.updatedAt.toISOString().slice(0, 10) < date
      )
        await tx.goalRevision.create({
          data: {
            goalId: g.id,
            effectiveDate: old.updatedAt.toISOString().slice(0, 10),
            targetValue: old.targetValue,
          },
        });
      await tx.goalRevision.upsert({
        where: { goalId_effectiveDate: { goalId: g.id, effectiveDate: date } },
        create: { goalId: g.id, effectiveDate: date, targetValue: op.hours },
        update: { targetValue: op.hours },
      });
    }
    return show(
      old?.id,
      old?.updatedAt,
      "Change weekly study goal",
      old ? old.targetValue + " h weekly" : "No weekly study target",
      op.hours + " h weekly across all subjects. Topic is context only.",
    );
  }
  const key = { userId, date },
    where = { userId_date: key };
  if (op.kind === "revision") {
    const old = await tx.dailyPlan.findUnique({ where });
    requireCurrent(!old);
    const blocks = blockList.parse([
      { kind: "study", label: "Review · " + op.label, minutes: op.minutes },
    ]);
    if (commit)
      await tx.dailyPlan.create({
        data: {
          ...key,
          plannedStudyHours: op.minutes / 60,
          customFields: JSON.stringify({ timeBlocks: blocks }),
        },
      });
    return show(
      undefined,
      undefined,
      "Create a day plan",
      "No plan for this date",
      blocks[0].label + " · " + op.minutes + " min, unscheduled",
    );
  }
  const r = await tx.dailyRoutine.findUnique({ where });
  requireCurrent(!r || ["COMPLETED", "PARTIALLY_COMPLETED"].includes(r.status));
  const delta =
    op.kind === "study"
      ? {
          studyMinutes: op.minutes,
          studyHours: op.minutes / 60,
          ...(op.label ? { studySubject: op.label } : {}),
        }
      : op.kind === "exercise"
        ? { workoutDurationMinutes: op.minutes }
        : { notes: [r?.notes, op.label].filter(Boolean).join("\n") };
  routineInput.parse({ date, ...delta });
  const before =
    op.kind === "study"
      ? (r?.studyMinutes ??
        (r?.studyHours != null ? Math.round(60 * r.studyHours) : null))
      : op.kind === "exercise"
        ? r?.workoutDurationMinutes
        : null;
  const after =
    op.kind === "note"
      ? "Append note only · " + op.label
      : "Replace daily total with " +
        op.minutes +
        " min" +
        (op.kind === "study" && op.label ? " · " + op.label : "");
  if (commit) {
    const settings = await tx.userSettings.findUnique({
      where: { userId },
      select: { scoringWeights: true },
    });
    const status = r?.status ?? "PARTIALLY_COMPLETED";
    const dailyScore = calculateDailyScore(
      { ...r, ...delta, status },
      readWeights(settings?.scoringWeights),
    ).totalScore;
    const data = { ...delta, status, dailyScore };
    await tx.dailyRoutine.upsert({
      where,
      create: { ...key, ...data, dayOfWeek: getLocalDayOfWeek(date) },
      update: data,
    });
  }
  return show(
    r?.id,
    r?.updatedAt,
    "Write daily " + op.kind,
    !r
      ? "No record · create a partial log"
      : op.kind === "note"
        ? "Existing text preserved"
        : (before == null ? "No total" : before + " min") +
          (op.kind === "study" && op.label
            ? " · " + (r.studySubject || "No subject")
            : ""),
    after,
  );
}
export const propose = (userId: string, op: Operation) =>
  db.$transaction((tx) =>
    prepare(tx, userId, op, new Date(Date.now() + 600000).toISOString()),
  );
export async function decide(userId: string, raw: unknown) {
  const a = approval.parse(raw);
  return db.$transaction(
    async (tx) => {
      const where = { id: a.id, role: "assistant", conversation: { userId } };
      const row = await tx.aIMessage.findFirstOrThrow({ where });
      const details = envelope.parse(row.copilot),
        p = details.cards[0]?.preview;
      if (
        !p ||
        p.state !== "pending" ||
        details.request !== a.request ||
        details.cards.length !== 1
      )
        throw Error("Conflict");
      if (a.action === "approve") {
        requireCurrent(Date.parse(p.expires) > Date.now());
        const live = await prepare(tx, userId, p.operation, p.expires);
        requireCurrent(
          live.version === p.version &&
            live.after === p.after &&
            live.before === p.before &&
            live.permission === p.permission,
        );
        await prepare(tx, userId, p.operation, p.expires, true);
        p.state = "approved";
      } else p.state = "rejected";
      const changed = await tx.aIMessage.updateMany({
        where: {
          ...where,
          copilot: { equals: row.copilot as Prisma.InputJsonValue },
        },
        data: { copilot: details },
      });
      requireCurrent(changed.count === 1);
      return { state: p.state };
    },
    { isolationLevel: "Serializable" },
  );
}
