import { getCurrentUser } from "@/lib/auth";
import db from "@/lib/db";
import { providerConfig } from "@/lib/coach/provider";
const select = { scoringWeights: true, theme: true };
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const settings = user.settings;
  return Response.json({
    settings: settings ?? { theme: "dark", scoringWeights: null },
    aiConfigured: Boolean(providerConfig()),
  });
}
export async function PUT(req: Request) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const { scoringWeights: w, theme } = await req.json();
  const keys = ["study", "sleep", "exercise", "hobby", "consistency"];
  if (
    (theme !== undefined && !["light", "dark", "system"].includes(theme)) ||
    (w !== undefined &&
      (!w ||
        keys.some((k) => typeof w[k] !== "number" || w[k] < 0 || w[k] > 100) ||
        keys.reduce((sum, k) => sum + w[k], 0) !== 100))
  ) {
    return Response.json(
      { error: "Choose a valid theme and weights totaling 100." },
      { status: 400 },
    );
  }
  const data = {
    theme,
    scoringWeights: w
      ? JSON.stringify(Object.fromEntries(keys.map((k) => [k, w[k]])))
      : undefined,
  };
  const settings = await db.userSettings.upsert({
    where: { userId: user.id },
    update: data,
    create: { userId: user.id, ...data },
    select,
  });
  return Response.json({ settings });
}
