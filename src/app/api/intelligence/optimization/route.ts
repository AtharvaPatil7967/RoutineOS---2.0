import { getCurrentUser } from "@/lib/auth";
import { rateLimit } from "@/lib/rateLimit";
import { actions } from "@/lib/optimizationContract";
import { optimize, PlanError } from "@/lib/optimization";
import { Prisma } from "@prisma/client";

async function handle(req: Request) {
  const reply = (data: unknown, status = 200) =>
    Response.json(data, {
      status,
      headers: { "Cache-Control": "private, no-store" },
    });
  const user = await getCurrentUser();
  if (!user) return reply({ error: "Sign in first." }, 401);
  const limited = rateLimit("optimization:" + user.id, 70, 60000);
  if (limited) return limited;
  if (new URL(req.url).search)
    return reply({ error: "Unexpected parameters." }, 400);
  try {
    if (req.method === "GET") return reply(await optimize(user));
    const n = Number(req.headers.get("content-length"));
    if (!n || n > 65536 || req.headers.has("transfer-encoding"))
      return reply({ error: "Invalid request size." }, 413);
    if (req.headers.get("content-type")?.split(";")[0] !== "application/json")
      return reply({ error: "JSON required." }, 415);
    const input = actions.safeParse(await req.json().catch(() => null));
    if (!input.success)
      return reply(
        { error: "Check the proposal fields and confirmation." },
        400,
      );
    return reply(await optimize(user, input.data));
  } catch (e) {
    if (e instanceof PlanError) return reply({ error: e.message }, e.status);
    if (
      e instanceof Prisma.PrismaClientKnownRequestError &&
      ["P2002", "P2034", "P2028"].includes(e.code)
    )
      return reply(
        { error: "A concurrent change was detected. Please reload." },
        409,
      );
    return reply(
      {
        error:
          "Optimization unavailable. Your manual planner remains available.",
      },
      503,
    );
  }
}
export const GET = handle;
export const POST = handle;
