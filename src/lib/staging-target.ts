const projectRef = /^[a-z0-9]{20}$/;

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
  for (const key of ["DATABASE_URL", "DIRECT_URL"]) {
    if (supabaseProject(env[key]) !== staging) {
      throw new Error(
        key + " must target the configured staging Supabase project.",
      );
    }
  }
}
