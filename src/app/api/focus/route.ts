import { readWeights } from "@/lib/scoring";
import { Prisma } from "@prisma/client";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import db from "@/lib/db";
import { dateKey, shift, study } from "@/lib/behavior";
import { getLocalDayOfWeek } from "@/lib/dateUtils";
import { calculateDailyScore } from "@/lib/scoring";
export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const today = new URL(req.url).searchParams.get("today");
  const history = db.focusSession.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    take: 40,
  });
  if (today === null) return Response.json(await history);
  if (!dateKey.safeParse(today).success)
    return Response.json({ error: "Invalid date." }, { status: 400 });
  const monday = shift(
    today,
    -((new Date(today + "T12:00Z").getUTCDay() + 6) % 7),
  );
  const [sessions, days] = await Promise.all([
    history,
    db.focusSession.groupBy({
      by: ["date"],
      where: {
        userId: user.id,
        mode: "focus",
        state: "complete",
        date: { gte: monday, lte: today },
      },
      _sum: { minutes: true },
    }),
  ]);
  return Response.json({
    sessions,
    stats: {
      todayMinutes: days.find((row) => row.date === today)?._sum.minutes ?? 0,
      weekMinutes: days.reduce(
        (total, row) => total + (row._sum.minutes ?? 0),
        0,
      ),
      focusDays: days.length,
      weekStart: monday,
    },
  });
}
export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const b = z
    .object({
      date: dateKey,
      subject: z.string().trim().max(120),
      task: z.string().trim().max(200),
      notes: z.string().trim().max(1000).optional(),
      minutes: z.number().int().min(1).max(180),
      mode: z.enum(["focus", "short break", "long break"]),
    })
    .safeParse(await req.json().catch(() => null));
  if (!b.success)
    return Response.json(
      { error: "Choose a duration between 1 and 180 minutes." },
      { status: 400 },
    );
  try {
    const ms = b.data.minutes * 60000;
    const session = await db.$transaction(
      async (tx) => {
        if (
          await tx.focusSession.count({
            where: { userId: user.id, state: { in: ["running", "paused"] } },
          })
        )
          return null;
        return tx.focusSession.create({
          data: {
            ...b.data,
            userId: user.id,
            remainingMs: ms,
            endsAt: new Date(Date.now() + ms),
            state: "running",
          },
        });
      },
      { isolationLevel: "Serializable" },
    );
    return session
      ? Response.json(session)
      : Response.json(
          { error: "Finish the active session first." },
          { status: 409 },
        );
  } catch {
    return Response.json(
      { error: "Session changed. Refresh and try again." },
      { status: 409 },
    );
  }
}
export async function PATCH(req: Request) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const b = z
    .object({
      id: z.string().cuid(),
      action: z.enum(["pause", "resume", "complete", "cancel", "log"]),
      expectedUpdatedAt: z.string().datetime().nullable().optional(),
    })
    .strict()
    .safeParse(await req.json().catch(() => null));
  if (!b.success)
    return Response.json({ error: "Invalid action." }, { status: 400 });
  const { action, id } = b.data;
  try {
    const success = await db.$transaction(
      async (tx) => {
        const s = await tx.focusSession.findFirst({
          where: { id, userId: user.id },
        });
        if (!s) return false;
        const now = Date.now(),
          remaining = s.endsAt
            ? Math.max(0, s.endsAt.getTime() - now)
            : s.remainingMs;
        if (action === "log") {
          if (
            s.logged ||
            s.mode !== "focus" ||
            s.state !== "complete" ||
            b.data.expectedUpdatedAt === undefined
          )
            return false;
          const ownerDate = { userId: user.id, date: s.date },
            where = { userId_date: ownerDate };
          const routine = await tx.dailyRoutine.findUnique({ where });
          if (
            (routine?.updatedAt.toISOString() ?? null) !==
            b.data.expectedUpdatedAt
          )
            return false;
          const mins =
            Math.round((routine ? (study(routine) ?? 0) : 0) * 60) + s.minutes;
          if (mins > 1440) return false;
          const fields = {
            studyMinutes: mins,
            studyHours: Math.round((mins / 60) * 100) / 100,
            studySubject: routine?.studySubject || s.subject || null,
          };
          const dailyScore = calculateDailyScore(
            { ...routine, ...fields, status: routine?.status ?? "COMPLETED" },
            readWeights(user.settings?.scoringWeights),
          ).totalScore;
          await tx.dailyRoutine.upsert({
            where,
            update: { ...fields, dailyScore },
            create: {
              ...ownerDate,
              ...fields,
              dailyScore,
              dayOfWeek: getLocalDayOfWeek(s.date),
            },
          });
          await tx.focusSession.update({
            where: { id },
            data: { logged: true },
          });
          return true;
        }
        if (!["running", "paused"].includes(s.state)) return false;
        let state: string,
          endsAt: Date | null = null;
        if (action === "cancel") state = "cancelled";
        else if (remaining === 0 && s.state === "running") state = "complete";
        else if (action === "pause" && s.state === "running") state = "paused";
        else if (action === "resume" && s.state === "paused") {
          state = "running";
          endsAt = new Date(now + remaining);
        } else return false;
        await tx.focusSession.update({
          where: { id },
          data: { state, endsAt, remainingMs: remaining },
        });
        return true;
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
    return success
      ? Response.json({ ok: true })
      : Response.json(
          { error: "Session or routine changed. Review the latest values." },
          { status: 409 },
        );
  } catch {
    return Response.json(
      { error: "Concurrent update. Refresh and try again." },
      { status: 409 },
    );
  }
}
