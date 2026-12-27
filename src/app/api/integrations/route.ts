import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import db from "@/lib/db";
import { comparePassword, getCurrentUser, TOKEN_COOKIE } from "@/lib/auth";
import { rateLimit } from "@/lib/rateLimit";
import { dateKey } from "@/lib/behavior";
import { parseCalendar, preview, timedPlans } from "@/lib/calendarFile";
import {
  calculateDailyScore,
  DEFAULT_TARGETS,
  readWeights,
} from "@/lib/scoring";
import { getLocalDayOfWeek } from "@/lib/dateUtils";
import { isolatedDemo } from "@/lib/demo";
const fail = (error: string, status = 400) =>
  Response.json({ error }, { status });
const conflict = () =>
  fail(
    "Records changed or already exist. Review current records before trying again.",
    409,
  );
const id = z.string().min(1).max(255),
  mutation = z.uuid();
const base = { owner: id },
  draft = { ...base, mutation, date: dateKey, expected: z.literal("absent") };
const input = z.discriminatedUnion("action", [
  z.strictObject({ ...base, action: z.literal("controls") }),
  z.strictObject({
    ...base,
    action: z.literal("external"),
    block: z.boolean(),
  }),
  z.strictObject({
    ...base,
    action: z.literal("erase"),
    confirm: z.literal("DELETE"),
    password: z.string().max(1024),
  }),
  z.strictObject({
    ...base,
    action: z.literal("events"),
    start: dateKey,
    end: dateKey,
  }),
  z.strictObject({
    ...base,
    action: z.literal("remove"),
    confirm: z.literal(true),
    uid: id,
    version: z.string().length(64),
  }),
  z.strictObject({
    ...base,
    action: z.literal("preview"),
    file: z.string().max(262144),
    describe: z.boolean(),
  }),
  z.strictObject({
    ...base,
    action: z.literal("import"),
    file: z.string().max(262144),
    describe: z.boolean(),
    selected: z.array(z.number().int().min(0).max(99)).min(1).max(100),
    confirm: z.literal(true),
  }),
  z.strictObject({
    ...draft,
    action: z.literal("routine"),
    minutes: z.number().int().min(1).max(1440),
    kind: z.enum(["study", "workout"]),
  }),
  z.strictObject({
    ...draft,
    action: z.literal("habit"),
    habitId: id,
    version: z.string().length(64),
  }),
]);
const digest = (o: unknown) =>
  createHash("sha256").update(JSON.stringify(o)).digest("hex");
const habitVersion = (h: {
  id: string;
  name: string;
  startDate: string;
  weekdays: number[];
  paused: boolean;
  minutes: number | null;
}) => digest([h.id, h.name, h.startDate, h.weekdays, h.paused, h.minutes]);
async function bounded(req: Request) {
  const r = req.body?.getReader();
  if (!r) return null;
  const decode = new TextDecoder("utf-8", { fatal: true });
  let n = 0,
    s = "";
  for (;;) {
    const { value, done } = await r.read();
    if (done) break;
    n += value.length;
    if (n > 600000) {
      await r.cancel();
      return null;
    }
    s += decode.decode(value, { stream: true });
  }
  return JSON.parse(s + decode.decode());
}
export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return fail("Sign in again.", 401);
  const userId = user.id;
  const limited = rateLimit("integrations:" + userId, 60, 60000);
  if (limited) return limited;
  const p = input.safeParse(await bounded(req).catch(() => null));
  if (!p.success) return fail("Check your request and file size.");
  const v = p.data;
  if (v.owner !== userId)
    return fail("Account changed. Reopen this workspace.", 403);
  try {
    if (v.action === "controls") {
      const habits = await db.habit.findMany({
        where: { userId, paused: false },
      });
      return Response.json({
        block: !!user.settings?.blockExternal,
        habits: habits.map((h) => ({
          id: h.id,
          name: h.name,
          version: habitVersion(h),
        })),
      });
    }
    if (v.action === "external") {
      await db.userSettings.upsert({
        where: { userId },
        create: { userId, blockExternal: v.block },
        update: { blockExternal: v.block },
      });
      return Response.json({ block: v.block });
    }
    if (v.action === "erase") {
      const limit = rateLimit("erase:" + userId, 4, 60000);
      if (limit) return limit;
      const account = await db.user.findUniqueOrThrow({
        where: { id: userId },
      });
      if (
        !(isolatedDemo() && user.email.endsWith("@demo.routine.invalid")) &&
        !(await comparePassword(v.password, account.passwordHash))
      )
        return fail("Check your password.", 403);
      await db.user.delete({ where: { id: userId } });
      const res = NextResponse.json({ deleted: true });
      res.cookies.delete(TOKEN_COOKIE);
      return res;
    }
    return await db.$transaction(
      async (tx) => {
        await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtextextended(${userId},311))::text`;
        if (
          v.action === "events" ||
          v.action === "preview" ||
          v.action === "import"
        ) {
          const rows =
            v.action === "events" ? [] : parseCalendar(v.file, v.describe);
          const date =
            v.action === "events"
              ? { gte: v.start, lte: v.end }
              : { in: rows.map((r) => r.date) };
          if (
            v.action === "events" &&
            (v.start > v.end ||
              Date.parse(v.end) - Date.parse(v.start) > 365 * 86400000)
          )
            return fail("Choose up to 366 days.");
          const stored = await tx.calendarCommitment.findMany({
            where: {
              userId,
              OR: [{ date }, { uid: { in: rows.map((r) => r.uid) } }],
            },
            orderBy: [{ date: "asc" }, { start: "asc" }],
          });
          const plans = await tx.dailyPlan.findMany({
            where: { userId, date },
            select: { id: true, date: true, customFields: true },
          });
          const timed = timedPlans(plans);
          if (v.action === "events")
            return Response.json({
              events: [
                ...stored.map((e) => ({ ...e, version: digest(e) })),
                ...timed,
              ],
            });
          const choices = preview(rows, [...stored, ...timed]);
          if (v.action === "preview") return Response.json({ choices });
          const selected = rows.filter((_, i) => v.selected.includes(i));
          if (
            selected.length !== v.selected.length ||
            v.selected.some((i) => choices[i]?.issue)
          )
            return conflict();
          await tx.calendarCommitment.createMany({
            data: selected.map((e) => ({ ...e, userId })),
          });
          return Response.json({ imported: selected.length });
        }
        if (v.action === "remove") {
          const where = { userId_uid: { userId, uid: v.uid } };
          const found = await tx.calendarCommitment.findUnique({ where });
          if (!found || digest(found) !== v.version) return conflict();
          await tx.calendarCommitment.delete({ where });
          return Response.json({ removed: true });
        }
        const key = { userId, mutation: v.mutation };
        const receipt = await tx.syncReceipt.findUnique({
          where: { userId_mutation: key },
        });
        if (receipt)
          return receipt.digest === digest(v)
            ? Response.json({ status: "Already synced" })
            : conflict();
        const date = v.date;
        if (v.action === "habit") {
          const h = await tx.habit.findFirst({
            where: { id: v.habitId, userId, paused: false },
          });
          if (!h || habitVersion(h) !== v.version) return conflict();
          if (
            date < h.startDate ||
            !h.weekdays.includes(new Date(date).getUTCDay())
          )
            return fail("Choose a scheduled habit day.");
          await tx.habitCheck.create({
            data: { habitId: h.id, date, state: "done" },
          });
        } else {
          const study = v.kind === "study";
          const activity = {
            studyHours: study ? Math.round((v.minutes * 100) / 60) / 100 : null,
            studyMinutes: study ? v.minutes : null,
            workoutDurationMinutes: study ? null : v.minutes,
            status: "COMPLETED",
            hobbyCompleted: false,
          };
          const score = calculateDailyScore(
            {
              ...activity,
              runDistanceKm: null,
              nightSleepHours: null,
              afternoonSleepHours: null,
              totalSleepHours: null,
            },
            readWeights(user.settings?.scoringWeights),
            DEFAULT_TARGETS,
          );
          await tx.dailyRoutine.create({
            data: {
              userId,
              date,
              dayOfWeek: getLocalDayOfWeek(date),
              ...activity,
              dailyScore: score.totalScore,
            },
          });
        }
        await tx.syncReceipt.create({ data: { ...key, digest: digest(v) } });
        return Response.json({ status: "Synced" });
      },
      { isolationLevel: "Serializable" },
    );
  } catch (e) {
    if (e instanceof RangeError) return fail(e.message);
    if (
      e instanceof Prisma.PrismaClientKnownRequestError &&
      ["P2002", "P2034", "P2025", "P2003"].includes(e.code)
    )
      return conflict();
    return fail(
      "Service unavailable. Your changes could not be confirmed.",
      503,
    );
  }
}
