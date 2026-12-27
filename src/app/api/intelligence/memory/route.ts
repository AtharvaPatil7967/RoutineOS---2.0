import { getCurrentUser } from "@/lib/auth";
import { rateLimit } from "@/lib/rateLimit";
import { actionSchema, querySchema } from "@/lib/memoryContract";
import { readMemory, mutateMemory } from "@/lib/memory";
import { MemoryError } from "@/lib/knowledge";
import { PlanError } from "@/lib/optimization";
import { Prisma } from "@prisma/client";

async function handle(req: Request) {
  const reply = (data: unknown, status = 200) =>
    Response.json(data, {
      status,
      headers: { "Cache-Control": "private, no-store" },
    });
  const user = await getCurrentUser();
  if (!user) return reply({ error: "Sign in first." }, 401);
  try {
    const params = new URL(req.url).searchParams;
    if (req.method === "GET") {
      const q = querySchema.safeParse(Object.fromEntries(params));
      if (!q.success || params.size !== new Set(params.keys()).size)
        return reply({ error: "Invalid view or limits." }, 400);
      return reply(await readMemory(user, q.data));
    }
    if (params.size) return reply({ error: "Unexpected parameters." }, 400);
    const n = Number(req.headers.get("content-length"));
    if (!n || n > 8192 || req.headers.has("transfer-encoding"))
      return reply({ error: "Invalid request size." }, 413);
    if (req.headers.get("content-type")?.split(";")[0] !== "application/json")
      return reply({ error: "JSON required." }, 415);
    const input = actionSchema.safeParse(await req.json().catch(() => null));
    if (!input.success)
      return reply(
        { error: "Check the action, fields and confirmation." },
        400,
      );
    if (!["disable", "delete", "controls"].includes(input.data.action)) {
      const limited = rateLimit("memory:" + user.id, 100, 60000);
      if (limited) return limited;
    }
    return reply(await mutateMemory(user, input.data));
  } catch (e) {
    if (e instanceof PlanError || e instanceof MemoryError)
      return reply({ error: e.message }, e.status);
    if (
      e instanceof Prisma.PrismaClientKnownRequestError &&
      ["P2002", "P2034", "P2028"].includes(e.code)
    )
      return reply(
        {
          error:
            "Duplicate record or concurrent change. Check existing records and refresh.",
        },
        409,
      );
    return reply(
      {
        error: "Evidence service unavailable. No change was saved.",
      },
      503,
    );
  }
}
export const GET = handle;
export const POST = handle;
