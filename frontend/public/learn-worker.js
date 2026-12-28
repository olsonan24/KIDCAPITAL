// Public app shell and immutable educational assets only.
const bucket = "kidcapital-lessons-v1";
const publicPages = new Set(["/", "/practice", "/game"]);
const publicAssets =
  /^\/(?:static\/(?:js|css|media)\/[^/]+\.(?:js|css|woff2?)|logo\.svg|stand(?:-wide)?\.svg|manifest\.json|icon-\d+\.png)$/;
self.addEventListener("install", (event) =>
  event.waitUntil(
    (async () => {
      const cache = await caches.open(bucket);
      const shell = await fetch("/", {
        credentials: "omit",
        cache: "no-store",
      });
      if (
        !shell.ok ||
        !shell.headers.get("content-type")?.includes("text/html")
      )
        throw Error("No shell");
      const body = await shell.clone().text();
      const assets = [
        ...body.matchAll(/(?:href|src)="(\/static\/(?:js|css)\/[^"]+)"/g),
      ]
        .map((m) => m[1])
        .filter((x) => publicAssets.test(x));
      if (!assets.length) throw Error("No public assets");
      await cache.addAll(
        [...assets, "/logo.svg", "/stand-wide.svg", "/manifest.json"].map(
          (path) => new Request(path, { credentials: "omit" }),
        ),
      );
      await cache.put("/", shell);
    })(),
  ),
);
self.addEventListener("activate", (event) =>
  event.waitUntil(
    (async () => {
      for (const k of await caches.keys())
        if (k.startsWith("kidcapital-lessons-") && k !== bucket)
          await caches.delete(k);
      await self.clients.claim();
    })(),
  ),
);
self.addEventListener("fetch", (event) => {
  const req = event.request,
    url = new URL(req.url);
  if (
    req.method !== "GET" ||
    url.origin !== self.location.origin ||
    req.headers.has("authorization")
  )
    return;
  if (req.mode === "navigate" && publicPages.has(url.pathname)) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(bucket);
        try {
          const response = await fetch(req);
          if (!response.ok) throw Error("offline");
          if (
            url.pathname === "/" &&
            !url.search &&
            response.headers.get("content-type")?.includes("text/html")
          ) {
            const copy = response.clone(),
              text = await copy.clone().text();
            const assets = [
              ...text.matchAll(/(?:href|src)="(\/static\/(?:js|css)\/[^"]+)"/g),
            ]
              .map((m) => m[1])
              .filter((x) => publicAssets.test(x));
            if (
              assets.length &&
              (await Promise.all(assets.map((x) => cache.match(x)))).every(
                Boolean,
              )
            )
              await cache.put("/", copy);
          }
          return response;
        } catch {
          return (await cache.match("/")) || Response.error();
        }
      })(),
    );
    return;
  }
  if (url.search || !publicAssets.test(url.pathname)) return;
  event.respondWith(
    (async () => {
      const cache = await caches.open(bucket),
        hit = await cache.match(req);
      if (hit && url.pathname.startsWith("/static/")) return hit;
      try {
        const res = await fetch(req);
        if (
          res.ok &&
          res.type === "basic" &&
          !res.redirected &&
          !res.headers.get("content-type")?.includes("html")
        )
          await cache.put(req, res.clone());
        return res;
      } catch {
        return hit || Response.error();
      }
    })(),
  );
});
