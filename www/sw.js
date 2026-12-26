const CACHE = 'flama-v16';
const ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './assets/icon-192.png',
  './assets/icon-512.png',
  './css/styles.css',
  './js/engine/adaptation.js',
  './js/config.js',
  './js/core/dates.js',
  './js/core/volume-helpers.js',
  './js/core/state.js',
  './js/engine/shifts.js',
  './js/engine/program.js',
  './js/engine/schemes.js',
  './js/engine/metcons.js',
  './js/engine/workout.js',
  './js/engine/load.js',
  './js/engine/biometrics.js',
  './js/ui/today.js',
  './js/ui/calendar.js',
  './js/ui/records.js',
  './js/ui/wellness.js',
  './js/ui/biometrics-dashboard.js',
  './js/ui/load-view.js',
  './js/ui/settings.js',
  './js/ui/session.js',
  './js/ui/navigation.js',
  './js/native/health.js',
  './js/cloud/firebase.js',
  './js/ui/theme.js',
  './js/main.js'
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)));
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (e) => {
  e.respondWith(
    caches.match(e.request).then((r) => r || fetch(e.request).then((res) => {
      if (res.ok && e.request.method === 'GET') {
        const clone = res.clone();
        caches.open(CACHE).then((c) => c.put(e.request, clone));
      }
      return res;
    }))
  );
});