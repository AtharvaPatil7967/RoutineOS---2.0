// Validate the local release profile before creating any network clients.
export function validate(env) {
  const bad = (name) => {
    throw new Error("Invalid local release configuration: " + name);
  };
  if (
    env.VERCEL ||
    env.ROUTINEOS_ENV === "staging" ||
    env.ROUTINEOS_ISOLATED_DEMO === "1" ||
    env.AI_EXTERNAL_ENABLED === "1" ||
    env.OPENAI_API_KEY ||
    env.GEMINI_API_KEY
  )
    bad("isolation");
  if (!env.DATABASE_URL || env.DATABASE_URL !== env.DIRECT_URL) bad("database");
  let db;
  try {
    db = new URL(env.DATABASE_URL);
  } catch {
    bad("database");
  }
  if (
    db.protocol !== "postgresql:" ||
    db.hostname !== "127.0.0.1" ||
    !db.port ||
    db.search ||
    db.hash ||
    db.pathname !== "/postgres" ||
    db.username !== "routineos_local" ||
    !db.password
  )
    bad("database");
  const port = env.ROUTINEOS_COMPUTE_URL?.match(
    /^http:\/\/127\.0\.0\.1:([1-9]\d{3,4})$/,
  )?.[1];
  if (!port || Number(port) < 1024 || Number(port) > 65535) bad("compute URL");
  for (const name of ["JWT_SECRET", "ROUTINEOS_COMPUTE_TOKEN"]) {
    const v = env[name];
    if (!v || !/^[0-9a-f]{64}$/.test(v) || new Set(v).size < 10) bad(name);
  }
  if (
    new Set([env.JWT_SECRET, env.ROUTINEOS_COMPUTE_TOKEN, db.password]).size !==
    3
  )
    bad("separate secrets");
}
