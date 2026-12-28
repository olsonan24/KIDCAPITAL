// Cache only this standalone, public lesson. Never intercept API or account routes.
const name = "kc-lesson-1";
self.addEventListener("install", (e) =>
  e.waitUntil(caches.open(name).then((c) => c.add("/offline.html"))),
);
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (
    e.request.mode !== "navigate" ||
    u.origin !== self.location.origin ||
    !["/", "/game", "/practice", "/offline.html"].includes(u.pathname)
  )
    return;
  e.respondWith(fetch(e.request).catch(() => caches.match("/offline.html")));
});
