import { getCurrentUser } from "@/lib/auth";
import {
  forecastReport,
  CapacityError,
  ForecastInputError,
} from "@/lib/intelligence";
import { rateLimit } from "@/lib/rateLimit";
import type { ForecastAction } from "@/lib/forecastContract";

async function handle(req: Request) {
  const headers = new Headers({ "Cache-Control": "private, no-store" });
  const error = (status: number, error: string) =>
    Response.json({ error }, { status, headers });
  const user = await getCurrentUser();
  if (!user) return error(401, "unauthorized");
  const params = new URL(req.url).searchParams;
  const action =
    params.get("action") ?? (req.method === "GET" ? "forecast" : "issue");
  if (
    [...params.keys()].some((k) => k !== "action") ||
    params.getAll("action").length > 1 ||
    (req.method === "GET"
      ? !!params.size
      : !["issue", "train", "compare", "rollback"].includes(action)) ||
    req.headers.has("transfer-encoding") ||
    Number(req.headers.get("content-length") ?? 0) !== 0 ||
    (req.body && !(await req.body.getReader().read()).done)
  )
    return error(400, "invalid_operation");
  const limited =
    rateLimit("forecasts:" + user.id, 30, 60000) ??
    (action === "train" ? rateLimit("training:" + user.id, 3, 60000) : null);
  if (limited) return limited;
  try {
    const before = performance.now();
    const report = await forecastReport(user, action as ForecastAction);
    headers.set(
      "Server-Timing",
      "forecast;dur=" + (performance.now() - before).toFixed(2),
    );
    return Response.json({ report }, { headers });
  } catch (e) {
    if (e instanceof CapacityError) return error(413, "capacity");
    if (e instanceof ForecastInputError) return error(403, "research_only");
    return error(503, "unavailable_or_invalid");
  }
}
export const GET = handle;
export const POST = handle;
