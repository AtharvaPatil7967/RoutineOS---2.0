import db from "@/lib/db";
import { healthy } from "@/lib/intelligence";

export const dynamic = "force-dynamic";
export async function GET(req: Request) {
  const headers = { "Cache-Control": "no-store" };
  const probe = new URL(req.url).searchParams.get("probe");
  if (
    probe === "timings" &&
    process.env.VERCEL_ENV === "preview" &&
    process.env.ROUTINEOS_ENV === "staging"
  ) {
    // A bounded, same-origin sample behind Preview protection. No app records.
    const nonce = crypto.randomUUID();
    return new Response(
      `<!doctype html><meta charset="utf-8"><title>RoutineOS staging timings</title>
      <h1>Staging health timings</h1><pre aria-live="polite"></pre>
      <script nonce="${nonce}">
      (async () => {
        const out = document.querySelector("pre");
        for (const probe of ["ready","ready","ready","live","live","live","compute"]) {
          const start = performance.now();
          const res = await fetch("/api/health?probe="+probe, {
            cache:"no-store",redirect:"error",signal:AbortSignal.timeout(15000)
          });
          const body = await res.json();
          out.textContent += [probe, res.status, body.status, Math.round(performance.now()-start)+"ms",
            res.headers.get("server-timing")].join(" ")+"\\n";
        }
      })().catch(()=>document.querySelector("pre").append("Probe interrupted"));
      </script>`,
      {
        headers: {
          ...headers,
          "Content-Type": "text/html; charset=utf-8",
          "Content-Security-Policy": `default-src 'none'; script-src 'nonce-${nonce}'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'`,
        },
      },
    );
  }
  if (!probe || probe === "live")
    return Response.json({ status: "live" }, { headers });
  if (probe !== "ready" && probe !== "compute")
    return Response.json({ status: "invalid" }, { status: 400, headers });
  const started = performance.now();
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
    {
      status: ok ? 200 : 503,
      headers:
        process.env.VERCEL_ENV === "preview"
          ? {
              ...headers,
              "Server-Timing": `${probe};dur=${(performance.now() - started).toFixed(1)}`,
            }
          : headers,
    },
  );
}
