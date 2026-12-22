// Cache-first service worker for offline use. Bump CACHE to force an update
// (and APP_VERSION in index.html to match — it's the version users see).
const CACHE = 'time-tracker-1.8.0';
const ASSETS = ['./', './index.html', './manifest.json', './icon.svg'];

// the running app is from before v5 if one of its caches (v2–v4) is still around: activate leaves only the active version's cache
// (caches were named time-tracker-vN up to v7; since 1.8.0 they are time-tracker-<major.minor.patch>, which this never matches)
const isLegacyCache = (k) => { const m = /^time-tracker-v(\d+)$/.exec(k); return !!m && Number(m[1]) <= 4; };

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    // cache: 'reload' skips the browser's HTTP cache so a new SW never stores the previous index.html
    const c = await caches.open(CACHE);
    await c.addAll(ASSETS.map((u) => new Request(u, { cache: 'reload' })));
    // normally wait until the user taps "Reload" in the app. Pages from v4 and older can't reliably
    // show that bar (installed iPhone apps got stuck there), so take over right away for them
    if ((await caches.keys()).some(isLegacyCache)) self.skipWaiting();
  })());
});

// the page asks us to activate the new version when the user taps Reload
self.addEventListener('message', (e) => { if (e.data === 'SKIP_WAITING') self.skipWaiting(); });

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    caches.match(e.request).then((hit) =>
      hit || fetch(e.request).then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(e.request, copy)).catch(() => {});
        return res;
      }).catch(() => caches.match('./index.html'))
    )
  );
});
