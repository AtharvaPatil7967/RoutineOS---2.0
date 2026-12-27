import { getCurrentUser } from "@/lib/auth";
import { behavioralProfile, CapacityError } from "@/lib/intelligence";
import { rateLimit } from "@/lib/rateLimit";
async function handle(req: Request) {
  const user = await getCurrentUser();
  const headers = new Headers({ "Cache-Control": "private, no-store" });
  const error = (status: number, error: string) =>
    Response.json({ error }, { status, headers });
  if (!user) return error(401, "unauthorized");
  const params = new URL(req.url).searchParams;
  const days = params.get("days") ?? "30";
  if (
    [...params.keys()].some((k) => k !== "days") ||
    params.getAll("days").length > 1 ||
    !["30", "90", "365", "1100"].includes(days) ||
    req.headers.has("transfer-encoding") ||
    Number(req.headers.get("content-length") ?? 0) !== 0 ||
    (req.body && !(await req.body.getReader().read()).done)
  )
    return error(400, "invalid_range_or_body");
  const limited = rateLimit("twin:" + user.id, 30, 60000);
  if (limited) return limited;
  try {
    const before = performance.now();
    const report = await behavioralProfile(user, Number(days));
    headers.set(
      "Server-Timing",
      "twin;dur=" + (performance.now() - before).toFixed(2),
    );
    return Response.json({ report }, { headers });
  } catch (e) {
    return e instanceof CapacityError
      ? error(413, "capacity")
      : error(503, "unavailable");
  }
}
export const GET = handle;
export const POST = handle;
