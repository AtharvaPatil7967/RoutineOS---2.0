const windows = new Map<string, { expires: number; count: number }>();
export function rateLimit(key: string, limit: number, duration: number) {
  const now = Date.now();
  if (windows.size > 1000)
    for (const [id, hit] of windows) if (hit.expires <= now) windows.delete(id);
  let hit = windows.get(key);
  if (!hit || hit.expires <= now) {
    hit = { expires: now + duration, count: 0 };
    windows.set(key, hit);
  }
  if (++hit.count <= limit) return null;
  return Response.json(
    { error: "Too many requests. Please try again shortly." },
    {
      status: 429,
      headers: { "Retry-After": String(Math.ceil((hit.expires - now) / 1000)) },
    },
  );
}
