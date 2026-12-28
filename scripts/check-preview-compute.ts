// The managed staging Preview must reach its pinned worker before publication.
// No application data, model call, database connection or browser credential.
import { setTimeout as sleep } from "node:timers/promises";
import { computeRequest } from "../src/lib/computeTransport";
const target = "routineos-intelligence-staging.onrender.com";

export async function checkPreview(
  env: Record<string, string | undefined>,
  probe: (path: string) => unknown,
  pause: (ms: number) => unknown,
) {
  if (env.VERCEL_ENV !== "preview" || env.VERCEL_GIT_COMMIT_REF !== "develop")
    return "skipped";
  if (
    env.ROUTINEOS_ENV !== "staging" ||
    env.ROUTINEOS_COMPUTE_MODE !== "hosted" ||
    env.ROUTINEOS_COMPUTE_HOST !== target ||
    env.ROUTINEOS_COMPUTE_URL !== "https://" + target ||
    env.ROUTINEOS_SCOPED_DB !== "1"
  )
    throw Error("Invalid staging compute configuration");
  for (const delay of [0, 8000, 16000, 24000]) {
    if (delay) await pause(delay);
    let response;
    try {
      response = await probe("readiness");
    } catch (error) {
      if (error instanceof Error && error.message === "disabled")
        throw Error("Invalid worker settings");
      continue;
    }
    if (
      !response ||
      typeof response !== "object" ||
      !("status" in response) ||
      response.status !== "ready" ||
      !("schemaVersion" in response) ||
      !("featureVersion" in response) ||
      response.schemaVersion !== "1" ||
      response.featureVersion !== "1.0" ||
      Object.keys(response).length !== 3
    )
      throw Error("Worker version mismatch");
    return "ready";
  }
  throw Error("Worker unavailable after bounded retries");
}

if (require.main === module) {
  checkPreview(process.env, computeRequest, sleep).then(
    (result) => console.log("Preview compute", result),
    (error) => {
      console.error("Preview compute", error.message);
      process.exitCode = 1;
    },
  );
}
