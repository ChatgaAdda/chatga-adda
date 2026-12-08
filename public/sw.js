const CACHE_NAME = 'chatga-adda-v30-final';
const ASSETS_TO_CACHE = new Array(
  '/',
  '/index.html',
  '/style.css',
  '/core.js',
  '/manifest.json',
  '/pwa-icon-192.png',
  '/pwa-icon-512.png',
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
);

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

  if (url.pathname.startsWith('/socket.io')) {
    event.respondWith(
      fetch(event.request).catch(() => {
        return new Response('window.io = undefined;', {
          status: 200,
          headers: { 'Content-Type': 'application/javascript' }
        });
      })
    );
    return;
  }

  if (url.pathname.startsWith('/api/') || url.pathname === '/ping') {
    return;
  }

  event.respondWith(
    caches.match(event.request).then((cached) => {
      const networkFetch = fetch(event.request).then((response) => {
        if (response && response.status === 200) {
          const clone = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
        }
        return response;
      }).catch(() => cached || caches.match('/index.html'));

      return cached || networkFetch;
    })
  );
});
