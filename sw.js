// Service worker: önce ağ (3 sn zaman aşımı), olmazsa önbellek.
// Böylece plan.json değişiklikleri hemen gelir, internet yokken de uygulama açılır.
// Kod değişince VERSION'ı artır (js/meta.js içindeki APP_VERSION ile aynı).

const VERSION = '2.0.0';
const CACHE = 'futbol-plan-' + VERSION;
const ASSETS = [
  './',
  'index.html',
  'manifest.webmanifest',
  'css/app.css',
  'data/plan.json',
  'data/quotes.json',
  'js/app.js',
  'js/meta.js',
  'js/ui.js',
  'js/dates.js',
  'js/store.js',
  'js/engine.js',
  'js/chart.js',
  'js/views/today.js',
  'js/views/week.js',
  'js/views/session.js',
  'js/views/plan.js',
  'js/views/stats.js',
  'js/views/journal.js',
  'js/views/settings.js',
  'icons/icon-180.png',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((c) => c.addAll(ASSETS.map((u) => new Request(u, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('futbol-plan-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

async function networkFirst(req) {
  const cache = await caches.open(CACHE);
  // HTTP önbelleğini her seferinde doğrula: eski ve yeni modüller karışmasın
  const fresh = req.mode === 'navigate' ? fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' }) : fetch(new Request(req, { cache: 'no-cache' }));
  const net = fresh.then((res) => {
    if (res && res.ok && res.type === 'basic') cache.put(req, res.clone());
    return res;
  });
  net.catch(() => {});
  try {
    return await Promise.race([net, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 3000))]);
  } catch {
    const hit =
      (await cache.match(req, { ignoreSearch: true })) ||
      (req.mode === 'navigate' ? (await cache.match('./')) || (await cache.match('index.html')) : null);
    return hit || net;
  }
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  event.respondWith(networkFirst(req));
});
