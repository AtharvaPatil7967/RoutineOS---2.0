import { createHmac } from "node:crypto";

export function computeConnection(env: NodeJS.ProcessEnv = process.env) {
  const base = env.ROUTINEOS_COMPUTE_URL;
  const key = env.ROUTINEOS_COMPUTE_TOKEN;
  if (
    !base ||
    !key ||
    !/^[a-f0-9]{64}$/.test(key) ||
    new Set(key).size < 10 ||
    key === env.JWT_SECRET
  )
    throw Error("disabled");
  if (env.ROUTINEOS_COMPUTE_MODE === "hosted") {
    const host = env.ROUTINEOS_COMPUTE_HOST;
    if (
      !host ||
      !/^[a-z0-9][a-z0-9-]{0,61}[a-z0-9]\.(onrender\.com|up\.railway\.app)$/.test(
        host,
      ) ||
      base !== "https://" + host ||
      env.ROUTINEOS_SCOPED_DB !== "1" ||
      env.NODE_TLS_REJECT_UNAUTHORIZED === "0"
    )
      throw Error("disabled");
    return { base, key };
  }
  if (
    env.VERCEL ||
    (env.ROUTINEOS_COMPUTE_MODE && env.ROUTINEOS_COMPUTE_MODE !== "local") ||
    !/^http:\/\/127\.0\.0\.1:[1-9]\d{3,4}$/.test(base)
  )
    throw Error("disabled");
  const dbUrl = new URL(env.DATABASE_URL ?? "");
  if (
    dbUrl.hostname !== "127.0.0.1" ||
    !["/routineos_test", "/postgres"].includes(dbUrl.pathname) ||
    dbUrl.search ||
    dbUrl.protocol !== "postgresql:"
  )
    throw Error("local only");
  return { base, key };
}

export async function computeRequest(
  path: string,
  body?: string,
  grant?: string,
) {
  const { base, key } = computeConnection();
  if (
    !/^[a-z]+(?:\/[a-z]+)?$/.test(path) ||
    (body && Buffer.byteLength(body) > 2_000_000)
  )
    throw Error("invalid request");
  const result = await fetch(base + "/internal/v1/" + path, {
    method: body ? "POST" : "GET",
    body,
    redirect: "error",
    cache: "no-store",
    signal: AbortSignal.timeout(4000),
    headers: {
      Authorization: "Bearer " + key,
      "Content-Type": "application/json",
      "Accept-Encoding": "identity",
      ...(grant
        ? {
            "X-Model-Grant": createHmac("sha256", key)
              .update("forecast:" + grant)
              .digest("hex"),
          }
        : {}),
    },
  });
  if (
    !result.ok ||
    !result.body ||
    result.headers.get("content-type")?.split(";")[0] !== "application/json" ||
    Number(result.headers.get("content-length")) > 4_000_000
  ) {
    await result.body?.cancel();
    throw Error("service");
  }
  const reader = result.body.getReader();
  let size = 0;
  const chunks: Uint8Array[] = [];
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > 4_000_000) {
      await reader.cancel();
      throw Error("service");
    }
    chunks.push(value);
  }
  return JSON.parse(Buffer.concat(chunks).toString("utf8")) as unknown;
}
