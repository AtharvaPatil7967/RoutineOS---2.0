import { getCurrentUser } from "@/lib/auth";
import { periodSchema } from "@/lib/behavior";
import { getEvidence } from "@/lib/coach/evidence";
export async function GET(req: Request) {
  if (!(await getCurrentUser()))
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  const p = periodSchema.safeParse(
    Object.fromEntries(new URL(req.url).searchParams),
  );
  if (!p.success)
    return Response.json(
      { error: "Choose a valid range of up to one year." },
      { status: 400 },
    );
  return Response.json(await getEvidence(p.data));
}
