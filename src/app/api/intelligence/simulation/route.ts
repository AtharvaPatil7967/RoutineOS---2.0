import { getCurrentUser } from "@/lib/auth";
import { CapacityError } from "@/lib/intelligence";
import { library, runStudio, SimulationIssue } from "@/lib/simulation";
import { operations } from "@/lib/scenarioContract";
import { rateLimit } from "@/lib/rateLimit";
async function handle(req: Request) {
  const user = await getCurrentUser();
  const headers = { "Cache-Control": "private, no-store" };
  const reply = (data: unknown, status = 200) =>
    Response.json(data, { status, headers });
  if (!user) return reply({ error: "Sign in first." }, 401);
  const limited = rateLimit("scenarios:" + user.id, 40, 60000);
  if (limited) return limited;
  const bad = () =>
    reply({ error: "Check dates, minutes and assumptions." }, 400);
  if (new URL(req.url).search) return bad();
  try {
    if (req.method === "GET") return reply({ items: await library(user) });
    if (req.headers.get("content-type")?.split(";")[0] !== "application/json")
      return bad();
    const length = Number(req.headers.get("content-length"));
    if (!length || length > 32768 || req.headers.has("transfer-encoding"))
      return reply({ error: "Invalid request size." }, 413);
    const parsed = operations.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return bad();
    const input = parsed.data;
    if (input.action === "delete")
      return reply({ items: await library(user, input.id) });
    return reply(
      await runStudio(
        user,
        input.proposals,
        input.action === "save",
        input.action === "save" ? input.id : undefined,
      ),
    );
  } catch (e) {
    if (e instanceof SimulationIssue)
      return reply({ error: e.message }, e.status);
    if (e instanceof CapacityError)
      return reply({ error: "The local data limit was exceeded." }, 413);
    return reply(
      {
        error:
          "Simulation unavailable. Check the private service, source records and any linked weekly goal. Your schedule is unchanged.",
      },
      503,
    );
  }
}
export const GET = handle;
export const POST = handle;
