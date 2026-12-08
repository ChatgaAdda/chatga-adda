const CACHE_NAME = 'chatga-adda-v22-offline';
const ASSETS_TO_CACHE = [
  '/',
  '/index.html',
  '/style.css',
  '/core.js',
  '/manifest.json',
  '/games/ludo.js',
  '/games/snake.js',
  '/games/hockey.js',
  '/games/carrom.js',
  '/games/tank.js',
  '/games/pong.js',
  '/games/penalty.js',
  '/games/dots.js',
  '/games/tictactoe.js',
  '/games/sumo.js',
  '/games/bounce.js',
  '/games/spaceimpact.js',
  '/games/brick.js',
  '/games/knife.js',
  '/games/colorswitch.js',
  '/games/flappy.js',
  '/games/memory.js',
  '/games/fruit.js',
  '/games/stack.js',
  '/games/tug.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return Promise.allSettled(
        ASSETS_TO_CACHE.map((url) => cache.add(url).catch(() => null))
      );
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.pathname.startsWith('/socket.io') || url.pathname.startsWith('/api/') || url.pathname === '/ping') {
    return;
  }

  event.respondWith(
    caches.match(event.request).then((cached) => {
      const fetchPromise = fetch(event.request).then((networkResponse) => {
        if (networkResponse && networkResponse.status === 200) {
          const clone = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
        }
        return networkResponse;
      }).catch(() => cached);

      return cached || fetchPromise;
    })
  );
});
