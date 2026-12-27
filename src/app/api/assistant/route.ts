import { createHash } from "node:crypto";
import { route, envelope } from "@/lib/coach/contract";
import { runTools, explain } from "@/lib/coach/tools";
import { verifiedFacts, renderSelections } from "@/lib/coach/facts";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import db from "@/lib/db";
import { rateLimit } from "@/lib/rateLimit";
import { chooseLocalAnswer } from "@/lib/coach/local";
import { getEvidence } from "@/lib/coach/evidence";
import { periodSchema, dateKey, dayNumber } from "@/lib/behavior";
import {
  providerConfig,
  structuredCall,
  streamText,
  type Turn,
} from "@/lib/coach/provider";
const idSchema = z.string().cuid();
const retention = () =>
  new Date(
    Date.now() -
      Math.max(1, Math.min(365, Number(process.env.AI_RETENTION_DAYS) || 30)) *
        86400000,
  );
export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const where = { userId: user.id, updatedAt: { gte: retention() } };
  const id = new URL(req.url).searchParams.get("id");
  if (id) {
    const conversation = await db.aIConversation.findFirst({
      where: { ...where, id },
      include: {
        messages: { orderBy: [{ createdAt: "asc" }, { id: "asc" }], take: 120 },
      },
    });
    return conversation
      ? Response.json(conversation)
      : Response.json({ error: "Conversation unavailable" }, { status: 404 });
  }
  await db.aIConversation.deleteMany({
    where: { userId: user.id, updatedAt: { lt: retention() } },
  });
  return Response.json({
    configured: !user.settings?.blockExternal && !!providerConfig(),
    provider: providerConfig()?.provider ?? null,
    conversations: await db.aIConversation.findMany({
      where,
      select: { id: true, title: true },
      orderBy: { updatedAt: "desc" },
      take: 100,
    }),
  });
}
export async function PATCH(req: Request) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const body = z
    .object({ id: idSchema, title: z.string().trim().min(1).max(100) })
    .safeParse(await req.json().catch(() => null));
  if (!body.success)
    return Response.json({ error: "Invalid title" }, { status: 400 });
  const r = await db.aIConversation.updateMany({
    where: { id: body.data.id, userId: user.id },
    data: { title: body.data.title },
  });
  return Response.json({ ok: !!r.count }, { status: r.count ? 200 : 404 });
}
export async function DELETE(req: Request) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });
  const id = new URL(req.url).searchParams.get("id");
  if (!id)
    return Response.json({ error: "Missing conversation" }, { status: 400 });
  const r = await db.aIConversation.deleteMany({
    where: { id, userId: user.id },
  });
  return Response.json({ ok: !!r.count }, { status: r.count ? 200 : 404 });
}
export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });
  if (Number(req.headers.get("content-length") || 0) > 12000)
    return Response.json({ error: "Question too large." }, { status: 413 });
  const limited = rateLimit("ai:" + user.id, 12, 60000);
  if (limited) return limited;
  const body = z
    .object({
      id: idSchema.nullish(),
      question: z.string().trim().min(1).max(2000),
      today: dateKey,
      local: z.boolean().optional(),
      external: z.boolean().optional(),
      request: z.uuid().optional(),
    })
    .strict()
    .safeParse(await req.json().catch(() => null));
  if (!body.success)
    return Response.json(
      { error: "Enter a shorter question and a valid date." },
      { status: 400 },
    );
  const { id, question, today } = body.data;
  const configured =
    !user.settings?.blockExternal && !body.data.local && body.data.external === true && !!providerConfig();
  const requestKey = body.data.request
    ? createHash("sha256")
        .update(user.id + "|" + body.data.request)
        .digest("hex")
    : null;
  if (
    requestKey &&
    (await db.aIMessage.findUnique({
      where: { requestKey },
      select: { id: true },
    }))
  )
    return Response.json(
      { error: "Request already saved. Reopen the conversation." },
      { status: 409 },
    );
  const existing = id
    ? await db.aIConversation.findFirst({
        where: { id, userId: user.id, updatedAt: { gte: retention() } },
        include: {
          messages: {
            orderBy: [{ createdAt: "desc" }, { id: "desc" }],
            take: 6,
          },
          _count: { select: { messages: true } },
        },
      })
    : null;
  if (id && !existing)
    return Response.json(
      { error: "Conversation unavailable" },
      { status: 404 },
    );
  if (existing && existing._count.messages >= 118)
    return Response.json(
      { error: "Start a new conversation to continue." },
      { status: 409 },
    );
  const priorResult = envelope.safeParse(
    existing?.messages.find((m) => m.role === "assistant")?.copilot,
  );
  let intent: ReturnType<typeof route>;
  try {
    intent = route(
      question,
      today,
      priorResult.success ? priorResult.data.context : null,
    );
  } catch {
    intent = "Please check the date and choose a supported request.";
  }
  if (
    intent &&
    typeof intent !== "string" &&
    intent.args.op &&
    Math.abs(
      dayNumber(today) - dayNumber(new Date().toISOString().slice(0, 10)),
    ) > 1
  )
    return Response.json(
      { error: "Check your current date before preparing a change." },
      { status: 400 },
    );
  if (intent) {
    const controller = new AbortController(),
      signal = AbortSignal.any([req.signal, controller.signal]);
    const stream = new ReadableStream({
      cancel() {
        controller.abort();
      },
      async start(c) {
        const send = (data: object) =>
          c.enqueue(new TextEncoder().encode(JSON.stringify(data) + "\n"));
        try {
          send({
            mode: "local",
            workflow:
              typeof intent === "string"
                ? "Clarification"
                : intent.tools.join(" · "),
          });
          const result =
            typeof intent === "string"
              ? null
              : await runTools(user, intent, signal);
          const answer = typeof intent === "string" ? intent : explain(result!);
          signal.throwIfAborted();
          const saved = await db.$transaction(
            async (tx) => {
              if (existing) {
                const changed = await tx.aIConversation.updateMany({
                  where: {
                    id: existing.id,
                    userId: user.id,
                    updatedAt: existing.updatedAt,
                  },
                  data: { updatedAt: new Date() },
                });
                if (!changed.count) throw Error();
              }
              const conversationId =
                existing?.id ??
                (
                  await tx.aIConversation.create({
                    data: { userId: user.id, title: question.slice(0, 75) },
                  })
                ).id;
              await tx.aIMessage.create({
                data: {
                  conversationId,
                  role: "user",
                  content: question,
                  createdAt: new Date(Date.now() - 1),
                },
              });
              const message = await tx.aIMessage.create({
                data: {
                  conversationId,
                  requestKey,
                  role: "assistant",
                  createdAt: new Date(),
                  content: answer,
                  ...(result ? { copilot: result } : {}),
                },
              });
              signal.throwIfAborted();
              return { id: conversationId, messageId: message.id };
            },
            { isolationLevel: "Serializable" },
          );
          if (!signal.aborted) {
            send({ ...saved, text: answer, copilot: result });
            c.close();
          }
        } catch (error) {
          if (!signal.aborted) {
            const category =
              error instanceof z.ZodError
                ? "Invalid result " + error.issues[0].path.join(".")
                : error instanceof Error &&
                    "code" in error &&
                    /^P\d{4}$/.test(String(error.code))
                  ? "Storage " + error.code
                  : "Conflict";
            send({
              category,
              error:
                "Could not complete this local request. Check readiness and reopen the conversation.",
            });
            c.close();
          }
        }
      },
    });
    return new Response(stream, {
      headers: {
        "Content-Type": "application/x-ndjson",
        "Cache-Control": "private, no-store, no-transform",
      },
    });
  }
  const history: Turn[] = (existing?.messages ?? []).reverse().map((m) => ({
    role: m.role === "user" ? "user" : "assistant",
    content: m.content.slice(0, 2500),
  }));
  const conversation: Turn[] = [{ role: "user", content: question }];
  try {
    const prior = history
      .findLast((turn) => turn.role === "assistant")
      ?.content.match(/^(\d{4}-\d{2}-\d{2}) through (\d{4}-\d{2}-\d{2})/);
    const local = configured
      ? null
      : chooseLocalAnswer(
          question,
          today,
          prior ? { start: prior[1], end: prior[2] } : undefined,
        );
    const selectedPeriod =
      local?.period ??
      (await structuredCall(
        [
          {
            role: "system",
            content:
              "Today is " +
              today +
              ". Previous period: " +
              (prior ? prior[1] + " through " + prior[2] : "none") +
              ". Select the civil date range needed for this question. Weeks start Monday. Maximum 366 days. For comparisons choose the later period; the preceding equal-length period is included. For a plan use the last 28 days through today.",
          },
          ...conversation,
        ],
        "getRoutineEvidence",
        {
          type: "object",
          properties: {
            start: { type: "string", description: "YYYY-MM-DD" },
            end: { type: "string", description: "YYYY-MM-DD" },
          },
          required: ["start", "end"],
          additionalProperties: false,
        },
        req.signal,
      ));
    const parsed = periodSchema.safeParse(selectedPeriod);
    if (!parsed.success && local)
      return Response.json(
        { error: "Choose a date range up to 366 days." },
        { status: 422 },
      );
    const evidence = await getEvidence(periodSchema.parse(selectedPeriod));
    const facts = verifiedFacts(evidence);
    const encoder = new TextEncoder();
    const cancellation = new AbortController();
    const signal = AbortSignal.any([req.signal, cancellation.signal]);
    const stream = new ReadableStream({
      cancel() {
        cancellation.abort();
      },
      async start(controller) {
        const send = (o: object) =>
          controller.enqueue(encoder.encode(JSON.stringify(o) + "\n"));
        let answer = "";
        try {
          send({ period: evidence.period, mode: local ? "local" : "provider" });
          const selections = local
            ? localSelections(local.facts)
            : streamText(
                [
                  {
                    role: "system",
                    content:
                      "Use the verified fact library below to answer the latest question in context. Select the relevant facts and recommendations in conversational order. Output ONLY their identifiers, one per line. Use unavailable for unsupported questions. Include compare for period comparisons. Use habits and habitMisses for habit consistency. Use scoreChange, monthlyStudy, goalPace, consistency or averageWeek for those topics. Include at most six identifiers. Library: " +
                      JSON.stringify(Object.keys(facts)),
                  },
                  ...conversation,
                ],
                signal,
              );
          const intro =
            evidence.period.start + " through " + evidence.period.end + "\n\n";
          answer = intro;
          send({ text: intro });
          for await (const chunk of renderSelections(selections, facts)) {
            answer += chunk;
            if (answer.length > 14000) throw Error();
            send({ text: chunk });
          }
          if (!answer.trim() || signal.aborted) throw Error();
          const messages = {
            create: [
              {
                role: "user",
                content: question,
                createdAt: new Date(Date.now() - 1),
              },
              {
                role: "assistant",
                content: answer,
                requestKey,
                createdAt: new Date(),
                copilot: { mode: local ? "local" : "provider" },
              },
            ],
          };
          const saved = existing
            ? await db.aIConversation.update({
                where: {
                  id: existing.id,
                  userId: user.id,
                  updatedAt: existing.updatedAt,
                },
                data: { updatedAt: new Date(), messages },
              })
            : await db.aIConversation.create({
                data: {
                  userId: user.id,
                  title: question.slice(0, 75),
                  messages,
                },
              });
          send({ id: saved.id });
          controller.close();
        } catch {
          if (!signal.aborted) {
            send({
              error: "The response could not finish. Retry your question.",
            });
            controller.close();
          }
        }
      },
    });
    return new Response(stream, {
      headers: {
        "Content-Type": "application/x-ndjson",
        "Cache-Control": "private, no-store, no-transform",
      },
    });
  } catch {
    return Response.json(
      {
        error: configured
          ? "The provider could not retrieve a valid date range. Check the model configuration or narrow your question."
          : "Could not read this date range. Use an explicit date range up to 366 days and retry.",
      },
      { status: configured ? 502 : 422 },
    );
  }
}

async function* localSelections(facts: string[]) {
  for (const fact of facts) yield fact + "\n";
}
