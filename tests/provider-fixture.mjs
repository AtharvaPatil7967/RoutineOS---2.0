// Loaded only by the isolated integration server. All provider traffic stays in this process.
import { writeFileSync } from "node:fs";
const original = globalThis.fetch;
let failedOnce = false;
globalThis.fetch = async function fixtureFetch(input, init) {
  const url = String(input instanceof Request ? input.url : input);
  if (
    !url.startsWith("https://api.openai.com/") &&
    !url.startsWith("https://generativelanguage.googleapis.com/")
  )
    return original(input, init);
  const body = JSON.parse(init?.body ?? (await input.text()));
  const latest = body.messages.at(-1)?.content;
  if (
    body.messages.length > 2 ||
    body.messages.some(
      (x) =>
        x.role === "assistant" || x.content.includes("Recorded study totaled"),
    )
  )
    throw Error("Unexpected private context in provider input");
  if (latest === "Invalid function fixture")
    return Response.json({
      choices: [
        {
          message: {
            tool_calls: [
              { function: { name: "applyChange", arguments: "{}" } },
            ],
          },
        },
      ],
    });
  if (latest === "Study retry fixture" && !failedOnce) {
    failedOnce = true;
    return new Response(null, { status: 503 });
  }
  if (latest === "Study fallback fixture")
    return new Response(null, { status: 503 });
  if (body.messages.some((m) => m.content === "Provider error fixture"))
    return new Response(null, { status: 503 });
  if (body.messages.some((m) => m.content === "Provider timeout fixture"))
    throw new DOMException("Synthetic provider timeout", "TimeoutError");
  if (body.messages.some((m) => m.content === "Provider malformed fixture"))
    return Response.json({
      choices: [
        {
          message: {
            tool_calls: [
              { function: { name: "getRoutineEvidence", arguments: "{" } },
            ],
          },
        },
      ],
    });
  if (body.tools) {
    const name = body.tools[0].function.name;
    const args =
      name === "previewEntry"
        ? { kind: "routine", date: "2026-11-18", fields: { studyMinutes: 90 } }
        : { start: "2026-11-18", end: "2026-11-18" };
    return Response.json({
      choices: [
        {
          message: {
            tool_calls: [
              { function: { name, arguments: JSON.stringify(args) } },
            ],
          },
        },
      ],
    });
  }
  if (latest === "Study cancellation fixture") {
    const encoder = new TextEncoder();
    let timer;
    let completed = false;
    const markAborted = () => {
      const path = process.env.ROUTINEOS_FIXTURE_ABORT_FILE;
      if (path && !completed) writeFileSync(path, "aborted");
    };
    return new Response(
      new ReadableStream({
        start(controller) {
          const first = JSON.stringify({
            choices: [{ delta: { content: "study\n" } }],
          });
          controller.enqueue(encoder.encode("data: " + first + "\n\n"));
          timer = setTimeout(() => {
            completed = true;
            controller.enqueue(encoder.encode("data: [DONE]\n\n"));
            controller.close();
          }, 20000);
          init.signal.addEventListener(
            "abort",
            () => {
              clearTimeout(timer);
              markAborted();
              try {
                controller.error(
                  new DOMException("Synthetic stream cancelled", "AbortError"),
                );
              } catch {
                /* Stream already closed. */
              }
            },
            { once: true },
          );
        },
        cancel() {
          clearTimeout(timer);
          markAborted();
        },
      }),
      { headers: { "Content-Type": "text/event-stream" } },
    );
  }
  const data = [
    "study\n",
    "unsupported fake statistic 99999\n",
    "sleep\n",
    "habits\n",
  ]
    .map(
      (content) =>
        "data: " +
        JSON.stringify({ choices: [{ delta: { content } }] }) +
        "\n\n",
    )
    .join("");
  return new Response(data + "data: [DONE]\n\n", {
    headers: { "Content-Type": "text/event-stream" },
  });
};
