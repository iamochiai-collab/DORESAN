// ===== オフライン用（電波がなくても「1台を回して遊ぶ」が使えるように）=====
// ネットがあるときは毎回あたらしいファイルを取りにいき、取れないときだけ保存しておいたものを使います。
const CACHE = "doresan-v4";
// まだ無い絵（あとから入れる予定のもの）も書いてあります。無いものは飛ばします。
const FILES = [
  "./", "index.html", "style.css", "app.js", "art.js", "themes.js", "firebase-config.js", "manifest.json",
  "img/logo.png", "img/hero.png", "img/online.png", "img/pass.png", "img/bingo.png",
  "img/favicon.png", "img/icon-192.png", "img/icon-512.png", "img/apple-touch-icon.png",
  "img/av/av-01.png",
  "img/av/av-02.png",
  "img/av/av-03.png",
  "img/av/av-04.png",
  "img/av/av-05.png",
  "img/av/av-06.png",
  "img/av/av-07.png",
  "img/av/av-08.png",
  "img/av/av-09.png",
  "img/av/av-10.png",
  "img/av/av-11.png",
  "img/av/av-12.png",
  "img/av/av-13.png",
  "img/av/av-14.png",
  "img/av/av-15.png",
  "img/av/av-16.png",
  "img/av/av-17.png",
  "img/av/av-18.png",
  "img/av/av-19.png",
  "img/av/av-20.png",
  "img/av/av-21.png",
  "img/av/av-22.png",
  "img/av/av-23.png",
  "img/av/av-24.png",
  "img/av/av-25.png",
  "img/av/av-26.png",
  "img/av/av-27.png",
  "img/av/av-28.png",
  "img/av/av-29.png",
  "img/av/av-30.png",
  "img/av/av-31.png",
  "img/av/av-32.png",
];
const EXTERNAL = [
  "https://fonts.googleapis.com/css2?family=Dela+Gothic+One&family=Zen+Maru+Gothic:wght@500;700;900&display=swap",
  "https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js",
  "https://www.gstatic.com/firebasejs/10.12.2/firebase-database-compat.js"
];
self.addEventListener("install", e => {
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    await Promise.all(FILES.map(f => c.add(f).catch(() => {})));
    await Promise.all(EXTERNAL.map(u => fetch(u, {mode:"no-cors"}).then(r => c.put(u, r)).catch(() => {})));
    self.skipWaiting();
  })());
});
self.addEventListener("activate", e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});
const withTimeout = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), ms))]);
self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin === location.origin) {
    // 自分のファイル：まずネット、だめなら保存したもの
    e.respondWith((async () => {
      const c = await caches.open(CACHE);
      try {
        const r = await withTimeout(fetch(req), 4000);
        if (r && r.ok) c.put(req, r.clone());
        return r;
      } catch (_) {
        const hit = await c.match(req, {ignoreSearch:true}) || (req.mode === "navigate" ? await c.match("./") : null);
        return hit || Response.error();
      }
    })());
  } else if (/fonts\.(googleapis|gstatic)\.com|gstatic\.com\/firebasejs/.test(url.href)) {
    // 文字の形・Firebase の部品：保存したものがあればそれを使う
    e.respondWith((async () => {
      const c = await caches.open(CACHE);
      const hit = await c.match(req);
      if (hit) return hit;
      try { const r = await fetch(req); c.put(req, r.clone()); return r; } catch (_) { return Response.error(); }
    })());
  }
});
