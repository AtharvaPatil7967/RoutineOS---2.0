import { getCurrentUser } from "@/lib/auth";
import { rateLimit } from "@/lib/rateLimit";
import { approval, decide } from "@/lib/coach/actions";
import { intervention } from "@/lib/coach/preferences";
import { preferencesFor, intervene } from "@/lib/coach/interventions";

const error = (status: number) =>
  Response.json(
    {
      error:
        status === 409
          ? "The draft or settings changed, expired or are unavailable. Refresh before retrying."
          : "Check your session and request.",
    },
    { status },
  );
export async function GET() {
  const u = await getCurrentUser();
  if (!u) return error(401);
  return Response.json({ prefs: (await preferencesFor(u.id)).data.prefs });
}
export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return error(401);
  const limit = rateLimit("copilot:" + user.id, 40, 60000);
  if (limit) return limit;
  const bytes = Number(req.headers.get("content-length"));
  if (
    !bytes ||
    bytes > 4096 ||
    !req.headers.get("content-type")?.startsWith("application/json")
  )
    return error(400);
  const raw = await req.json().catch(() => null);
  const parsed = approval.or(intervention).safeParse(raw);
  if (!parsed.success) return error(400);
  try {
    return Response.json(
      "confirm" in parsed.data
        ? await decide(user.id, raw)
        : await intervene(user, raw),
    );
  } catch {
    return error(409);
  }
}
