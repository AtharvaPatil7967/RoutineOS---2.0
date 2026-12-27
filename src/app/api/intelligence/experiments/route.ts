import { getCurrentUser } from "@/lib/auth";
import { rateLimit } from "@/lib/rateLimit";
import { actions } from "@/lib/labContract";
import { handleLab, listLab } from "@/lib/lab";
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
  const query = new URL(req.url).searchParams;
  const bad = () =>
    reply({ error: "Check experiment fields and confirmation." }, 400);
  try {
    if (req.method === "GET") {
      if (
        query.size > 1 ||
        (query.size === 1 && !query.has("id") && query.get("view") !== "index")
      )
        return bad();
      const id = query.get("id");
      if (id !== null && !/^[a-zA-Z0-9_-]{1,80}$/.test(id)) return bad();
      return reply(
        await listLab(user, id ?? undefined, query.get("view") === "index"),
      );
    }
    if (query.size) return bad();
    const n = Number(req.headers.get("content-length"));
    if (!n || n > 16384 || req.headers.has("transfer-encoding"))
      return reply({ error: "Invalid request size." }, 413);
    if (req.headers.get("content-type")?.split(";")[0] !== "application/json")
      return reply({ error: "JSON required." }, 415);
    const input = actions.safeParse(await req.json().catch(() => null));
    if (!input.success) return bad();
    if (!["pause", "cancel", "delete"].includes(input.data.action)) {
      const limited = rateLimit("lab:" + user.id, 100, 60000);
      if (limited) return limited;
    }
    return reply(await handleLab(user, input.data));
  } catch (e) {
    if (e instanceof PlanError) return reply({ error: e.message }, e.status);
    if (
      e instanceof Prisma.PrismaClientKnownRequestError &&
      ["P2002", "P2034", "P2028"].includes(e.code)
    )
      return reply(
        { error: "The experiment changed. Refresh before trying again." },
        409,
      );
    return reply(
      {
        error:
          "Experiment service unavailable. Existing plans remain unchanged.",
      },
      503,
    );
  }
}
export const GET = handle;
export const POST = handle;
