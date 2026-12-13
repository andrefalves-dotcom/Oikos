/* Radar de viagem — service worker: abre offline com a última cotação */
const VERSION = 'radar-1.2.1';
const SHELL = [
  './', './index.html', './css/styles.css', './manifest.webmanifest',
  './core.js', './views.js', './exemplo.js', './app.js',
  './icons/icon.svg', './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png',
];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
const staleWhileRevalidate = async (req) => {
  const cache = await caches.open(VERSION);
  const cached = await cache.match(req, { ignoreSearch: req.mode === 'navigate' });
  const net = fetch(req).then((res) => { if (res && (res.ok || res.type === 'opaque')) cache.put(req, res.clone()); return res; }).catch(() => null);
  return cached || (await net) || (req.mode === 'navigate' ? cache.match('./index.html') : Response.error());
};
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const cacheable = url.origin === self.location.origin || /fonts\.(googleapis|gstatic)\.com$/.test(url.hostname);
  if (!cacheable) return; // Apps Script, clima e fotos sempre pela rede
  e.respondWith(staleWhileRevalidate(req));
});
