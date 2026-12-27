import { z } from "zod";
import { Prisma } from "@prisma/client";
import db from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { rateLimit } from "@/lib/rateLimit";
import { daySchema } from "@/lib/history";
import { calculateDailyScore, readWeights } from "@/lib/scoring";
import { getLocalDayOfWeek } from "@/lib/dateUtils";
const id = z.uuid(),
  owner = z.string().max(128);
const schema = z.discriminatedUnion("action", [
  z.strictObject({
    action: z.literal("preview"),
    owner,
    dates: z.array(z.iso.date()).max(5000),
  }),
  z.strictObject({
    action: z.literal("import"),
    owner,
    id,
    confirm: z.literal(true),
    rows: z.array(daySchema).min(1).max(2000),
  }),
  z.strictObject({
    action: z.literal("rollback"),
    owner,
    id,
    confirm: z.literal(true),
  }),
]);
const failure = (error: string, status = 400) =>
  Response.json({ error }, { status });
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return failure("Sign in first", 401);
  const items = await db.historyImport.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
  });
  return Response.json(
    items.map(({ rows, userId, id, createdAt, rolledBackAt }) => ({
      id,
      userId,
      createdAt,
      rolledBackAt,
      count: Array.isArray(rows) ? rows.length : 0,
    })),
  );
}
export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return failure("Sign in first", 401);
  const userId = user.id;
  const limited = rateLimit("history:" + userId, 30, 60000);
  if (limited) return limited;
  const length = Number(req.headers.get("content-length"));
  if (!length || length > 1200000)
    return failure("Split this import into smaller batches.", 413);
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return failure("Invalid dates, values or confirmation.");
  const v = parsed.data;
  if (v.owner !== userId) return failure("Account changed. Reload.", 403);
  if (v.action === "preview")
    return Response.json({
      existing: (
        await db.dailyRoutine.findMany({
          where: { userId, date: { in: v.dates } },
          select: { date: true },
        })
      ).map((r) => r.date),
    });
  const conflict = () =>
    failure(
      "Records changed or a date already exists. Refresh the preview. No changes applied.",
      409,
    );
  try {
    return await db.$transaction(
      async (tx) => {
        await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtextextended(${userId},311))::text`;
        if (v.action === "rollback") {
          const batch = await tx.historyImport.findFirst({
            where: { id: v.id, userId },
          });
          if (!batch) return failure("Batch unavailable", 404);
          if (batch.rolledBackAt) return conflict();
          const refs = z
            .array(
              z.object({
                id: z.string(),
                date: z.string(),
                updatedAt: z.string(),
              }),
            )
            .parse(batch.rows);
          const current = await tx.dailyRoutine.findMany({
            where: { userId, id: { in: refs.map((r) => r.id) } },
            select: { id: true, date: true, updatedAt: true },
          });
          const versions = new Map(
            current.map((r) => [r.id, r.updatedAt.toISOString()]),
          );
          if (refs.some((r) => versions.get(r.id) !== r.updatedAt))
            return conflict();
          const deleted = await tx.dailyRoutine.deleteMany({
            where: { userId, id: { in: refs.map((r) => r.id) } },
          });
          if (deleted.count !== refs.length) throw Error("rollback");
          await tx.historyImport.update({
            where: { id: v.id, userId },
            data: { rolledBackAt: new Date() },
          });
          return Response.json({ removed: deleted.count });
        }
        if (
          new Set(v.rows.map((r) => r.date)).size !== v.rows.length ||
          v.rows.some((r) => r.date > new Date().toISOString().slice(0, 10))
        )
          return failure("Select one record per past or current date.");
        const weights = readWeights(user.settings?.scoringWeights);
        const data = v.rows.map((r) => ({
          ...r,
          status: r.status === "Leave" ? "PARTIALLY_COMPLETED" : r.status,
          workoutType: r.status === "Leave" ? "Leave" : null,
          userId,
          dayOfWeek: getLocalDayOfWeek(r.date),
          studyHours:
            r.studyMinutes === null
              ? null
              : Math.round((r.studyMinutes * 100) / 60) / 100,
          hobbyCompleted: r.hobbyCompleted ?? false,
          customFields: JSON.stringify({
            historyImport: v.id,
            hobbyRecorded: r.hobbyCompleted !== null,
          }),
          dailyScore: calculateDailyScore(r, weights).totalScore,
        }));
        const inserted = await tx.dailyRoutine.createManyAndReturn({
          data,
          select: { id: true, date: true, updatedAt: true },
        });
        await tx.historyImport.create({
          data: {
            id: v.id,
            userId,
            rows: inserted.map((r) => ({
              ...r,
              updatedAt: r.updatedAt.toISOString(),
            })),
          },
        });
        return Response.json({ added: inserted.length });
      },
      { isolationLevel: "Serializable", timeout: 30000 },
    );
  } catch (e) {
    if (
      e instanceof Prisma.PrismaClientKnownRequestError &&
      ["P2002", "P2034"].includes(e.code)
    )
      return conflict();
    return failure(
      "Could not confirm the operation. Check import history before retrying.",
      503,
    );
  }
}
