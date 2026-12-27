import { z } from "zod";
import db from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { dateKey, periodSchema } from "@/lib/behavior";
const fields = z
  .object({
    name: z.string().trim().min(1).max(100),
    weekdays: z.array(z.number().int().min(0).max(6)).min(1).max(7),
    minutes: z.number().int().min(1).max(1440).nullable(),
    startDate: dateKey,
  })
  .strict();
export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const range = periodSchema.safeParse(
    Object.fromEntries(new URL(req.url).searchParams),
  );
  if (!range.success)
    return Response.json({ error: "Invalid range" }, { status: 400 });
  return Response.json(
    await db.habit.findMany({
      where: { userId: user.id },
      include: {
        checks: {
          where: { date: { gte: range.data.start, lte: range.data.end } },
        },
      },
      orderBy: { name: "asc" },
    }),
  );
}
export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const data = fields.safeParse(await req.json());
  if (!data.success)
    return Response.json(
      { error: "Enter a name and select at least one weekday." },
      { status: 400 },
    );
  return Response.json(
    await db.habit.create({ data: { userId: user.id, ...data.data } }),
  );
}
export async function PATCH(req: Request) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const b = z
    .discriminatedUnion("action", [
      z.object({
        action: z.literal("pause"),
        id: z.string(),
        paused: z.boolean(),
      }),
      z.object({ action: z.literal("edit"), id: z.string(), fields }),
      z.object({
        action: z.literal("check"),
        id: z.string(),
        date: dateKey,
        state: z.enum(["done", "missed", "unlogged"]),
      }),
    ])
    .safeParse(await req.json());
  if (!b.success)
    return Response.json({ error: "Invalid habit update" }, { status: 400 });
  const v = b.data;
  const habit = await db.habit.findFirst({
    where: { id: v.id, userId: user.id },
  });
  if (!habit)
    return Response.json({ error: "Habit unavailable" }, { status: 404 });
  if (v.action === "check") {
    if (
      habit.paused ||
      v.date < habit.startDate ||
      !habit.weekdays.includes(new Date(v.date + "T12:00Z").getUTCDay())
    )
      return Response.json(
        { error: "Choose a scheduled date." },
        { status: 400 },
      );
    const where = { habitId_date: { habitId: habit.id, date: v.date } };
    if (v.state === "unlogged")
      await db.habitCheck.deleteMany({ where: where.habitId_date });
    else
      await db.habitCheck.upsert({
        where,
        create: { ...where.habitId_date, state: v.state },
        update: { state: v.state },
      });
  } else
    await db.habit.update({
      where: { id: habit.id, userId: user.id },
      data: v.action === "pause" ? { paused: v.paused } : v.fields,
    });
  return Response.json({ ok: true });
}
