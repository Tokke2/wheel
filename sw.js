/**
 * BACKSTAGE WHEELS — LÄTTVIKTIG PWA SERVICE WORKER (sw.js)
 */

const CACHE_NAME = "backstage-wheels-pwa-v37";
const CORE_ASSETS = [
  "./",
  "./index.html",
  "./css/style.css",
  "./js/config.js",
  "./js/lightbox.js",
  "./js/app.js",
  "./js/i18n.js",
  "./gastfoto.html",
  "./manifest.webmanifest",
  "./bilder/app-icon-192.png",
  "./bilder/app-icon-512.png"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// SJÄLVÄKANDE (hård regel): klienten kan be service workern rensa hela cachen
// (t.ex. efter upprepade fel) -> nästa sidladdning hämtar allt färskt från nätet.
// Uppdatering lyckades -> gamla cache-backuper raderas (activate ovan gör samma sak).
self.addEventListener("message", (event) => {
  if (event.data === "SELF_HEAL_CLEAR_CACHE") {
    event.waitUntil(
      caches
        .keys()
        .then((keys) => Promise.all(keys.map((k) => caches.delete(k))))
        .then(() => self.skipWaiting())
        .then(() => self.clients.claim())
    );
  }
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);
  if (
    url.pathname.includes("/bw-admin") ||
    url.pathname.includes("bw-admin.html") ||
    url.pathname.includes("/api/") ||
    url.pathname.endsWith(".php")
  ) {
    return;
  }

  event.respondWith(
    fetch(req)
      .then((networkRes) => {
        if (networkRes && networkRes.status === 200 && url.origin === self.location.origin) {
          const clone = networkRes.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, clone));
        }
        return networkRes;
      })
      .catch(() =>
        // SJÄLVÄKANDE OFFLINE-RESERV: nätverk + cache misslyckades -> rensa
        // cachen (troligen korrupt/gammal) och visa enkel offline-sida.
        caches
          .match(req)
          .then((hit) => {
            if (hit) return hit;
            return caches.keys().then((keys) => Promise.all(keys.map((k) => caches.delete(k)))).then(() =>
              new Response(
                "<!DOCTYPE html><html lang=\"sv\"><head><meta charset=\"UTF-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\"><title>Offline – Backstage Wheels</title></head><body style=\"background:#090a0f;color:#f8fafc;font-family:sans-serif;display:grid;place-items:center;min-height:100vh;margin:0\"><div style=\"text-align:center;max-width:420px;padding:24px\"><h1>📡 Ingen anslutning</h1><p style=\"color:#cbd5e1\">Appen rensade sin cache för att läka sig själv. Anslut till internet och ladda om sidan.</p><button onclick=\"location.reload()\" style=\"padding:12px 22px;background:#f97316;color:#fff;border:none;border-radius:6px;font-weight:bold;cursor:pointer\">🔄 Försök igen</button></div></body></html>",
                { status: 503, headers: { "Content-Type": "text/html; charset=utf-8" } }
              )
            );
          })
      )
  );
});
