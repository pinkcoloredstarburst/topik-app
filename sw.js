// Offline copy of the app. VERSION and FILES are written by tools/stamp.mjs.
const VERSION = "071581dd40";
const FILES = [
  "./",
  "index.html",
  "manifest.webmanifest",
  "TopikWidget.js",
  "css/app.css",
  "js/app.js",
  "js/speech.js",
  "js/store.js",
  "js/streak.js",
  "data/manifest.json",
  "data/words-1.json",
  "icons/icon-180.png",
  "icons/icon-192.png",
  "icons/icon-512.png"
];
const CACHE = "gam-" + VERSION;

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE)
    .then(c => c.addAll(FILES.map(f => new Request(f, { cache: "reload" }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith("gam-") && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;
  const wanted = e.request.mode === "navigate" ? "./" : e.request;
  e.respondWith(caches.open(CACHE).then(c => c.match(wanted, { ignoreSearch: true })).then(hit => hit || fetch(e.request)));
});
