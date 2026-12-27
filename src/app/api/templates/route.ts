import { Prisma } from "@prisma/client";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import db from "@/lib/db";
import { templatePlan } from "@/lib/templates";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const templates = await db.routineTemplate.findMany({
    where: { userId: user.id },
    select: { id: true, name: true, plan: true, updatedAt: true },
    orderBy: { name: "asc" },
    take: 101,
  });
  return Response.json({ templates: templates.slice(0, 100) });
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const result = z
    .object({
      id: z.string().cuid().optional(),
      revision: z.iso.datetime().optional(),
      name: z.string().trim().min(1).max(80),
      plan: templatePlan,
    })
    .refine((body) => Boolean(body.id) === Boolean(body.revision))
    .safeParse(await req.json().catch(() => null));
  if (!result.success)
    return Response.json(
      { error: "Check the template name and activity values." },
      { status: 400 },
    );
  const { id, revision, name, plan } = result.data;
  try {
    const userId = user.id;
    if (id && revision) {
      const updated = await db.routineTemplate.updateMany({
        where: { id, userId, updatedAt: new Date(revision) },
        data: { name, plan },
      });
      if (!updated.count)
        return Response.json(
          {
            error:
              "Template is unavailable or has changed. Reopen it before editing.",
          },
          { status: 409 },
        );
    } else {
      const created = await db.$transaction(
        async (tx) => {
          if ((await tx.routineTemplate.count({ where: { userId } })) >= 100)
            return false;
          await tx.routineTemplate.create({ data: { userId, name, plan } });
          return true;
        },
        { isolationLevel: "Serializable" },
      );
      if (!created)
        return Response.json(
          { error: "You can save up to 100 templates." },
          { status: 409 },
        );
    }
    return Response.json({ ok: true });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === "P2002")
        return Response.json(
          { error: "A template with that name already exists." },
          { status: 409 },
        );
      if (error.code === "P2034")
        return Response.json(
          { error: "Templates changed. Try again." },
          { status: 409 },
        );
    }
    return Response.json(
      { error: "Could not save the template." },
      { status: 500 },
    );
  }
}

export async function DELETE(req: Request) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const { searchParams } = new URL(req.url);
  const result = z
    .object({ id: z.string().cuid(), revision: z.iso.datetime() })
    .safeParse(Object.fromEntries(searchParams));
  if (!result.success)
    return Response.json(
      { error: "Invalid template revision." },
      { status: 400 },
    );
  const { id, revision } = result.data;
  const deleted = await db.routineTemplate.deleteMany({
    where: { id, userId: user.id, updatedAt: new Date(revision) },
  });
  return deleted.count
    ? Response.json({ ok: true })
    : Response.json(
        { error: "Template is unavailable or has changed." },
        { status: 409 },
      );
}
