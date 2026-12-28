const projectRef = /^[a-z0-9]{20}$/;

function verifyNeon(env: Record<string, string | undefined>, host: string) {
  if (
    !/^ep-[a-z0-9-]+\.(?:[a-z0-9-]+\.)?ap-southeast-1\.aws\.neon\.tech$/.test(
      host,
    ) ||
    host.split(".")[0].endsWith("-pooler") ||
    env.ROUTINEOS_SCOPED_DB !== "1" ||
    env.ROUTINEOS_ENV !== "staging" ||
    env.VERCEL_ENV === "production"
  ) {
    throw Error("Invalid Neon staging endpoint or isolation settings.");
  }
  for (const key of ["DATABASE_URL", "DIRECT_URL"]) {
    const pooled = key === "DATABASE_URL";
    const endpoint = pooled ? host.replace(".", "-pooler.") : host;
    const options =
      "sslmode=require&sslaccept=strict&connection_limit=1" +
      (pooled ? "&pgbouncer=true" : "");
    // Only accept the canonical runtime DSN. Reject duplicate parameters,
    // socket overrides and parser differences before Prisma sees the URL.
    const value = env[key] ?? "";
    if (
      !/^postgresql:\/\/routineos_runtime:[A-Za-z0-9_-]{32,128}@/.test(value) ||
      value.slice(value.indexOf("@")) !== `@${endpoint}:5432/neondb?${options}`
    ) {
      throw Error(key + " must use the pinned Neon staging runtime.");
    }
  }
}

function supabaseProject(connection: string | undefined) {
  if (!connection) return null;
  try {
    const url = new URL(connection);
    if (url.protocol !== "postgresql:" && url.protocol !== "postgres:")
      return null;
    for (const key of ["host", "hostaddr", "socket", "service"]) {
      if (url.searchParams.has(key)) return null;
    }
    const direct = /^db\.([a-z0-9]{20})\.supabase\.co$/.exec(url.hostname);
    if (direct) return direct[1];
    if (/^[a-z0-9-]+\.pooler\.supabase\.com$/.test(url.hostname)) {
      const ref = decodeURIComponent(url.username).split(".").at(-1);
      return ref && projectRef.test(ref) ? ref : null;
    }
  } catch {
    // Invalid connection strings fail closed without logging their contents.
  }
  return null;
}

export function verifyStagingTarget(env: Record<string, string | undefined>) {
  const {
    ROUTINEOS_STAGING_PROJECT_REF: staging,
    ROUTINEOS_PRODUCTION_PROJECT_REF: production,
  } = env;
  if (
    !staging ||
    !production ||
    !projectRef.test(staging) ||
    !projectRef.test(production) ||
    staging === production
  ) {
    throw new Error(
      "Configure distinct staging and production Supabase project refs.",
    );
  }
  if (env.ROUTINEOS_NEON_STAGING_HOST !== undefined) {
    return verifyNeon(env, env.ROUTINEOS_NEON_STAGING_HOST);
  }
  for (const key of ["DATABASE_URL", "DIRECT_URL"]) {
    if (supabaseProject(env[key]) !== staging) {
      throw new Error(
        key + " must target the configured staging Supabase project.",
      );
    }
  }
}
