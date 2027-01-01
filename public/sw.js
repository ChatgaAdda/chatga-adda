const CACHE_NAME = 'chatga-adda-v109';
const ASSETS_TO_CACHE = new Array(
  '/',
  '/index.html',
  '/style.css',
  '/core.js',
  '/manifest.json',
  '/logo-192.png',
  '/logo-512.png',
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
  '/games/tug.js',
  '/games/tankbattle.js',
  '/games/brickblast.js',
  '/games/moneygrabber.js',
  '/games/fruitduel.js',
  '/games/pool.js',
  '/games/blockfit.js',
  '/games/basketball.js',
  '/games/archery.js',
  '/games/darts.js',
  '/games/bowling.js',
  '/games/flappybird.js',
  '/games/airhockey.js',
  '/games/carrompro.js',
  '/games/knifehit.js',
  '/games/connect4.js',
  '/games/cyberpong.js',
  '/games/towerstack.js',
  '/games/dotboxes.js',
  '/games/memoryflip.js',
  '/games/penaltykick.js'
);

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      Promise.allSettled(ASSETS_TO_CACHE.map((url) => cache.add(url).catch(() => null)))
    )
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
      fetch(event.request).catch(() =>
        new Response('window.io = undefined;', {
          status: 200,
          headers: { 'Content-Type': 'application/javascript' }
        })
      )
    );
    return;
  }
  if (url.pathname.startsWith('/api/') || url.pathname === '/ping') return;
    if (event.request.mode === 'navigate') {
    event.respondWith(caches.match('/index.html').then((cached) => cached || fetch(event.request)));
    return;
  }
  event.respondWith(
    caches.match(event.request, { ignoreSearch: true }).then((cached) => {
      const fetchPromise = fetch(event.request)
        .then((response) => {
          if (response && response.status === 200) {
            const clone = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
          }
          return response;
        })
        .catch(() => cached || caches.match('/index.html'));
      return cached || fetchPromise;
    })
  );
});
