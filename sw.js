
const CACHE = "alyssa-shell-v2";

const FILES = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./icon.svg",
  "./icon-192.png",
  "./icon-512.png"
];

// Install the updated application cache.
self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(FILES);
    await self.skipWaiting();
  })());
});

// Remove only previous Alyssa caches.
self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();

    await Promise.all(
      keys
        .filter(key =>
          key.startsWith("alyssa-shell-") &&
          key !== CACHE
        )
        .map(key => caches.delete(key))
    );

    await self.clients.claim();
  })());
});

// Handle only GET requests belonging to this app.
self.addEventListener("fetch", event => {
  if (event.request.method !== "GET") return;

  const url = new URL(event.request.url);
  const scopePath = new URL(self.registration.scope).pathname;

  // IMPORTANT: Never intercept external requests.
  if (url.origin !== self.location.origin) return;

  if (!url.pathname.startsWith(scopePath)) return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE);

    // Always check the network for the latest webpage.
    if (event.request.mode === "navigate") {
      try {
        const response = await fetch(event.request, {
          cache: "no-cache"
        });

        if (response.ok) {
          await cache.put(
            event.request,
            response.clone()
          );
        }

        return response;
      } catch {
        return (
          await cache.match(event.request) ||
          await cache.match("./index.html") ||
          Response.error()
        );
      }
    }

    // Use cached assets when available.
    const cached = await cache.match(event.request);

    if (cached) return cached;

    try {
      const response = await fetch(event.request);

      if (response.ok) {
        await cache.put(event.request, response.clone());
      }

      return response;
    } catch {
      return Response.error();
    }
  })());
});
