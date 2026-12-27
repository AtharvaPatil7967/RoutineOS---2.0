import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { draftSchema, localDraft } from "@/lib/entryDraft";
import { dateKey } from "@/lib/behavior";
import { providerConfig, structuredCall } from "@/lib/coach/provider";
import { rateLimit } from "@/lib/rateLimit";
export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const b = z
    .object({ text: z.string().trim().min(1).max(1500), today: dateKey,external:z.boolean().optional() })
    .safeParse(await req.json().catch(() => null));
  if (!b.success)
    return Response.json(
      { error: "Enter a short activity description." },
      { status: 400 },
    );
  if (!user.settings?.blockExternal && b.data.external===true&&providerConfig()) {
    const limited = rateLimit("draft:" + user.id, 12, 60000);
    if (limited) return limited;
    try {
      const fields = await structuredCall(
        [
          {
            role: "system",
            content:
              "Extract only explicit activities for an editable preview. Today is " +
              b.data.today +
              ". Omit unknown fields. Use total minutes for study. Use plan for intended work.",
          },
          { role: "user", content: b.data.text },
        ],
        "previewEntry",
        z.toJSONSchema(draftSchema),
        req.signal,
      );
      return Response.json({
        draft: draftSchema.parse(fields),
        method: "AI extraction",
      });
    } catch {
      /* Use explicit local grammar when provider access fails. */
    }
  }
  try {
    return Response.json({
      draft: localDraft(b.data.text, b.data.today),
      method: "Local text parser",
    });
  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Use a date and an activity with units.",
      },
      { status: 422 },
    );
  }
}
