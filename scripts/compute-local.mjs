import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { resolve } from "node:path";
import { existsSync } from "node:fs";
import { waitForChild } from "./local-processes.mjs";
import { createServer } from "node:net";

export async function startCompute(env, port) {
  const python =
    process.env.ROUTINEOS_PYTHON ||
    resolve("scratch/phase3-venv/Scripts/python.exe");
  if (
    !existsSync(python) ||
    !Number.isInteger(port) ||
    port < 1024 ||
    port > 65535
  )
    throw Error("Check the isolated Python interpreter and port.");
  const probe = createServer();
  await new Promise((ok, fail) =>
    probe.once("error", fail).listen(port, "127.0.0.1", ok),
  );
  await new Promise((ok) => probe.close(ok));
  const key = randomBytes(32).toString("hex"),
    base = "http://127.0.0.1:" + port;
  const worker = {
    ROUTINEOS_COMPUTE_TOKEN: key,
    ROUTINEOS_COMPUTE_PORT: String(port),
    PYTHONDONTWRITEBYTECODE: "1",
    ROUTINEOS_PARENT_PIPE: "1",
  };
  for (const name of ["SystemRoot", "WINDIR", "TEMP", "TMP", "PATH"])
    if (process.env[name]) worker[name] = process.env[name];
  const child = spawn(python, ["-B", "main.py"], {
    env: worker,
    cwd: resolve("intelligence-service"),
    windowsHide: true,
    stdio: ["pipe", "ignore", "pipe"],
  });
  let failed = false;
  child.on("error", () => {
    failed = true;
  });
  child.stderr.resume();
  const stop = async () => {
    if (!child.pid || child.exitCode !== null || child.signalCode !== null)
      return;
    const exited = waitForChild(child);
    child.stdin.end();
    await exited;
  };
  try {
    for (let i = 0; i < 120 && !failed && child.exitCode === null; i++) {
      const ready = await fetch(base + "/internal/v1/readiness", {
        headers: { Authorization: "Bearer " + key },
        signal: AbortSignal.timeout(800),
        redirect: "error",
      }).catch(() => null);
      if (ready?.ok && (await ready.json()).status === "ready") {
        env.ROUTINEOS_COMPUTE_URL = base;
        env.ROUTINEOS_COMPUTE_TOKEN = key;
        console.log("Private computation ready on loopback port " + port);
        return { stop, port };
      }
      await new Promise((r) => setTimeout(r, 150));
    }
    throw Error(
      "Private computation failed to start. Check requirements and port.",
    );
  } catch (e) {
    await stop();
    throw e;
  }
}
