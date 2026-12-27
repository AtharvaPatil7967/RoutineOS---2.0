import { getCurrentUser } from "@/lib/auth";
import { build, saved, CapacityError, healthy } from "@/lib/intelligence";
import { rateLimit } from "@/lib/rateLimit";

async function handle(req: Request, write: boolean) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "unauthorized" }, { status: 401 });
  if (
    new URL(req.url).search ||
    req.headers.get("transfer-encoding") ||
    Number(req.headers.get("content-length") ?? 0) !== 0 ||
    (req.body && !(await req.body.getReader().read()).done)
  )
    return Response.json({ error: "no_parameters" }, { status: 400 });
  const limited = rateLimit("readiness:" + user.id, 30, 60000);
  if (limited) return limited;
  try {
    if (write && !(await healthy())) throw Error("offline");
    const data = await (write ? build(user) : saved(user));
    const headers = new Headers({ "Cache-Control": "private, no-store" });
    if ("computeMs" in data && typeof data.computeMs === "number")
      headers.set("Server-Timing", "compute;dur=" + data.computeMs.toFixed(2));
    return Response.json(
      { online: data.online, report: data.report },
      {
        headers,
      },
    );
  } catch (e) {
    const large = e instanceof CapacityError;
    return Response.json(
      {
        online: false,
        report: null,
        error: large ? "capacity" : "unavailable",
      },
      { status: large ? 413 : 503 },
    );
  }
}
export function GET(req: Request) {
  return handle(req, false);
}
export function POST(req: Request) {
  return handle(req, true);
}
