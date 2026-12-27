const cacheName = "routineos-public-v3";
const offlinePage = "/offline.html";
const assets = ["/icon.svg", "/icon-192.png", "/icon-512.png", offlinePage];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(cacheName).then((cache) => cache.addAll(assets)));
});
self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter(
            (key) =>
              (key.startsWith("routineos-icons-") ||
                key.startsWith("routineos-public-")) &&
              key !== cacheName,
          )
          .map((key) => caches.delete(key)),
      );
      await self.clients.claim();
    })(),
  );
});
self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== "GET" || url.origin !== self.location.origin)
    return;
  if (event.request.mode === "navigate" && !url.pathname.startsWith("/api/")) {
    event.respondWith(
      fetch(event.request).catch(async () => {
        const cache = await caches.open(cacheName);
        return (await cache.match(offlinePage)) ?? Response.error();
      }),
    );
  } else if (!url.search && assets.includes(url.pathname)) {
    event.respondWith(
      caches.open(cacheName).then(async (cache) => {
        return (await cache.match(url.pathname)) ?? fetch(event.request);
      }),
    );
  }
});
