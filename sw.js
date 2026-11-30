/* EchoDeck 오프라인 지원
   - 온라인: 항상 최신 파일을 받아 오고 캐시에 저장
   - 오프라인(또는 응답이 4초 넘게 없을 때): 캐시에 저장된 파일로 실행 */
const CACHE = "echodeck-cache-v1";
const CORE = ["./", "index.html", "manifest.json", "icon-192.png", "icon-512.png", "apple-touch-icon.png"];

self.addEventListener("install", event => {
  event.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

function fromCache(request) {
  return caches.match(request, { ignoreSearch: true }).then(hit => {
    if (hit) return hit;
    if (request.mode === "navigate") return caches.match("index.html");
    return Response.error();
  });
}

self.addEventListener("fetch", event => {
  const req = event.request;
  if (req.method !== "GET" || new URL(req.url).origin !== self.location.origin) return; // 사전·YouTube 등 외부 요청은 그대로 둠

  event.respondWith(new Promise(resolve => {
    let settled = false;
    const done = res => { if (!settled) { settled = true; resolve(res); } };
    const timer = setTimeout(() => fromCache(req).then(res => { if (res && res.type !== "error") done(res); }), 4000);
    fetch(req).then(res => {
      clearTimeout(timer);
      if (res && res.ok) {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(req, copy));
      }
      done(res);
    }).catch(() => {
      clearTimeout(timer);
      fromCache(req).then(done);
    });
  }));
});
