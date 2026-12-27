import db from "@/lib/db";
import { healthy } from "@/lib/intelligence";

export const dynamic = "force-dynamic";
export async function GET(req: Request) {
  const headers = { "Cache-Control": "no-store" };
  const probe = new URL(req.url).searchParams.get("probe");
  if (!probe || probe === "live")
    return Response.json({ status: "live" }, { headers });
  if (probe !== "ready" && probe !== "compute")
    return Response.json({ status: "invalid" }, { status: 400, headers });
  let ok = false;
  try {
    if (probe === "compute") ok = await healthy();
    else {
      // Verify the release schema and the runtime role without reading account data.
      await db.$queryRaw`SELECT s."blockExternal", c.uid, r.mutation,
        h.id, h."userId", h.rows, h."createdAt", h."rolledBackAt"
        FROM "UserSettings" s, "CalendarCommitment" c, "SyncReceipt" r,
        "HistoryImport" h LIMIT 0`;
      ok = true;
    }
  } catch {
    ok = false;
  }
  if (!ok)
    console.warn(
      JSON.stringify({
        event: "probe_failed",
        probe,
        requestId:
          req.headers.get("x-request-id")?.match(/^[0-9a-f-]{36}$/)?.[0] ??
          null,
      }),
    );
  return Response.json(
    { status: ok ? "ready" : "unavailable" },
    { status: ok ? 200 : 503, headers },
  );
}
