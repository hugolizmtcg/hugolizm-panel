// Çevrimdışı destek. Uygulama dosyaları ve veriler ÖNCE AĞDAN alınır (her zaman güncel sürüm);
// internet yoksa önbellekteki kopya kullanılır. Kart resimleri önbellekten (değişmezler).
const SURUM = "hugolizm-v25";
const KABUK = ["./", "index.html", "css/app.css", "js/app.js", "js/veri.js", "js/katalog.js", "js/kur.js", "js/ses.js", "js/bulut.js", "js/tara.js", "js/gecmis.js", "js/graded.js", "manifest.webmanifest", "icons/logo.png", "icons/icon-192.png"];
self.addEventListener("install", e => {
  e.waitUntil(caches.open(SURUM).then(c => c.addAll(KABUK.map(u => new Request(u, { cache: "reload" })))));
  self.skipWaiting();
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== SURUM && x !== "hugolizm-resim").map(x => caches.delete(x)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET") return;
  if (u.origin === location.origin) {
    e.respondWith(fetch(e.request, { cache: "no-cache" }).then(r => { if (r.ok) { const c = r.clone(); caches.open(SURUM).then(x => x.put(e.request, c)); } return r; })
      .catch(() => caches.match(e.request, { ignoreSearch: true })));
  } else if (u.hostname.includes("tcgplayer-cdn")) {
    e.respondWith(caches.open("hugolizm-resim").then(c => c.match(e.request).then(r => r || fetch(e.request).then(n => { c.put(e.request, n.clone()); return n; }))));
  }
});
