// Server-only decision. A public build flag or a demo email alone is insufficient.
export function isolatedDemo(env: NodeJS.ProcessEnv = process.env) {
  if (
    env.NODE_ENV !== "development" ||
    env.ROUTINEOS_ISOLATED_DEMO !== "1" ||
    !env.DATABASE_URL ||
    env.DATABASE_URL !== env.DIRECT_URL
  )
    return false;
  try {
    const db = new URL(env.DATABASE_URL);
    return (
      db.protocol === "postgresql:" &&
      db.hostname === "127.0.0.1" &&
      !!db.port &&
      db.username === "routineos_local" &&
      db.pathname === "/postgres" &&
      !db.search &&
      !db.hash
    );
  } catch {
    return false;
  }
}
