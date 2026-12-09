const CACHE_NAME = "mirror-x-shell-v2";
const APP_SHELL = new URL("./", self.registration.scope).href;
const MANIFEST_URL = new URL("manifest.webmanifest", APP_SHELL).href;

// Only cache same-origin static assets. Never cache API/data requests,
// personalized responses, service-worker scripts, or non-200 responses.
function isCacheableStaticAsset(request, url) {
  if (request.method !== "GET" || url.origin !== self.location.origin) return false;
  if (url.search || url.pathname.endsWith("/sw.js")) return false;

  return /\.(?:js|css|svg|png|jpe?g|webp|ico|woff2?|ttf|otf|webmanifest)$/i.test(url.pathname);
}

function mayStoreResponse(response) {
  if (!response || !response.ok || response.status !== 200 || response.type !== "basic") return false;
  const cacheControl = (response.headers.get("Cache-Control") || "").toLowerCase();
  if (/(?:^|,)\s*(?:no-store|private)(?:\s|,|$)/.test(cacheControl)) return false;
  if (response.headers.has("Set-Cookie")) return false;
  return true;
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll([APP_SHELL, MANIFEST_URL]))
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    Promise.all([
      caches.keys().then((keys) =>
        Promise.all(keys
          .filter((key) => key.startsWith("mirror-x-") && key !== CACHE_NAME)
          .map((key) => caches.delete(key)))
      ),
      self.clients.claim()
    ])
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // The app shell is the only HTML document stored for offline navigation.
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (mayStoreResponse(response)) {
            const copy = response.clone();
            event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.put(APP_SHELL, copy)));
          }
          return response;
        })
        .catch(async () => (await caches.match(APP_SHELL)))
    );
    return;
  }

  if (!isCacheableStaticAsset(request, url)) return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(request);

    try {
      const response = await fetch(request);
      if (mayStoreResponse(response)) {
        await cache.put(request, response.clone());
      }
      return response;
    } catch (error) {
      if (cached) return cached;
      throw error;
    }
  })());
});
