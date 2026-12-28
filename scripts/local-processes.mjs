import { execFile, spawn } from "node:child_process";
import { rm, realpath } from "node:fs/promises";
import { basename, dirname } from "node:path";
import { tmpdir } from "node:os";
import { promisify } from "node:util";
import EmbeddedPostgres from "embedded-postgres";

const run = promisify(execFile);

export function waitForChild(child) {
  return new Promise((resolve, reject) => {
    if (child.exitCode !== null || child.signalCode !== null) {
      resolve(child.exitCode);
      return;
    }
    child.once("error", reject).once("exit", resolve);
  });
}

export async function stopChild(child, { tree = false } = {}) {
  if (!child?.pid || child.exitCode !== null || child.signalCode !== null)
    return;
  const exited = waitForChild(child);
  if (tree && process.platform === "win32") {
    try {
      await run("taskkill.exe", ["/PID", String(child.pid), "/T", "/F"], {
        windowsHide: true,
        timeout: 10000,
      });
    } catch (error) {
      if (child.exitCode === null && child.signalCode === null) throw error;
    }
  } else child.kill("SIGTERM");
  await exited;
}

export class LocalPostgres extends EmbeddedPostgres {
  #child;
  #closing;
  #local;

  constructor(options) {
    super(options);
    this.#local = options;
  }

  async start() {
    if (process.platform !== "win32") return super.start();
    const { postgres } = await import("@embedded-postgres/windows-x64");
    const { databaseDir, port } = this.#local;
    const child = spawn(
      postgres,
      ["-D", databaseDir, "-p", String(port), "-h", "127.0.0.1"],
      { windowsHide: true, stdio: ["ignore", "ignore", "pipe"] },
    );
    this.#child = child;
    await new Promise((resolve, reject) => {
      const deadline = setTimeout(
        () => finish(new Error("Local PostgreSQL startup timed out.")),
        20000,
      );
      const exited = () =>
        finish(new Error("Local PostgreSQL exited before startup."));
      let buffer = "";
      const data = (chunk) => {
        buffer = (buffer + String(chunk)).slice(-2048);
        if (buffer.includes("database system is ready to accept connections"))
          finish();
      };
      function finish(error) {
        clearTimeout(deadline);
        child.off("error", finish).off("exit", exited);
        child.stderr.off("data", data);
        child.stderr.resume();
        if (error) reject(error);
        else resolve();
      }
      child.once("error", finish).once("exit", exited);
      child.stderr.on("data", data);
    });
  }

  async stop() {
    this.#closing ??=
      process.platform === "win32" ? this.#stopWindows() : super.stop();
    return this.#closing;
  }

  async #stopWindows() {
    const child = this.#child;
    const { databaseDir, persistent } = this.#local;
    if (child?.pid && child.exitCode === null && child.signalCode === null) {
      const { pg_ctl } = await import("@embedded-postgres/windows-x64");
      const exited = waitForChild(child);
      try {
        await run(
          pg_ctl,
          ["-D", databaseDir, "-m", "fast", "-w", "-t", "30", "stop"],
          { windowsHide: true, timeout: 35000 },
        );
      } catch (error) {
        await stopChild(child, { tree: true });
        throw error;
      }
      await exited;
    }
    if (persistent === false) {
      const dir = await realpath(databaseDir);
      if (
        dirname(dir) !== (await realpath(tmpdir())) ||
        !basename(dir).startsWith("routineos-test-")
      ) {
        throw new Error(
          "Refusing to delete a database outside an isolated test directory.",
        );
      }
      await rm(dir, { recursive: true, maxRetries: 4, retryDelay: 150 });
    }
  }
}
