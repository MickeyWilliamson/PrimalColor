/**
 * Primal Color — Offline-Ready Progressive Web App Service Worker
 * Serves precached core app modules atomically from the active CACHE_NAME (so an
 * open tab never mixes module versions across deploys) and uses CACHE_NAME-scoped
 * network-first fallback for non-core assets so the game plays seamlessly offline.
 */

const CACHE_NAME = 'primal-color-v3-49-workshop-shelf';

const CORE_ASSETS = [
  './',
  './index.html',
  './styles.css',
  './paper.css',
  './studio.css',
  './src/render/paperUI.js',
  './src/render/titleOrbit.js',
  './src/render/towerArt.js',
  './assets/brand/twist-pattern.svg',
  './assets/brand/twist-solid.svg',
  './manifest.webmanifest',
  './assets/audio/manifest.json',
  './assets/brand/manifest.json',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './icons/apple-touch-icon-180.png',
  './src/config.js',
  './src/main.js',
  './src/ui/arenaCarousel.js',
  './src/audio/synthAudio.js',
  './src/input/pointerController.js',
  './src/input/builderController.js',
  './src/net/transport.js',
  './src/net/peerTransport.js',
  './src/net/localTransport.js',
  './src/net/mpSession.js',
  './src/render/canvasRenderer.js',
  './src/render/builderRenderer.js',
  './src/render/particles.js',
  './src/sim/ai.js',
  './src/sim/combat.js',
  './src/sim/customMaps.js',
  './src/sim/gameSim.js',
  './src/sim/maps.js',
  './src/sim/progress.js',
  './src/sim/steering.js',
  './src/sim/tutorial.js',
  './src/ui/arenaBuilderUI.js',
  './src/ui/builderWorkspace.js',
  './src/input/wallHandles.js',
  './src/sim/remix.js',
  './src/sim/reinforcement.js',
  './src/dev/matchStats.js',
  './src/dev/playLog.js',
  './src/dev/playDashboard.js',
  './src/dev/balanceMetrics.js',
  './src/dev/towerProfiles.js',
  './src/dev/workshop.js',
  './src/dev/presetShelf.js',
  './src/dev/balanceLab.css',
  './src/dev/balanceLab.js',
  './src/dev/balanceEngine.js',
  './src/dev/balanceWorker.js',
  './src/dev/spectator.js',
];

const CORE_ASSET_URLS = new Set(
  CORE_ASSETS.map((path) => {
    const u = new URL(path, self.location.href);
    return u.origin + u.pathname;
  })
);

function matchCurrentCache(req) {
  return caches.open(CACHE_NAME).then((cache) => cache.match(req));
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) =>
        cache.addAll(CORE_ASSETS.map((path) => new Request(path, { cache: 'reload' })))
      )
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith('primal-color-') && key !== CACHE_NAME)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) {
    // Never cache live WebRTC signaling traffic (PeerJS cloud / STUN / TURN)
    if (url.hostname.includes('peerjs.com') || url.pathname.includes('/peerjs')) {
      return;
    }
    // Allow Google Fonts or CDN library assets to pass through with scoped cache fallback
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => matchCurrentCache(req))
    );
    return;
  }

  // Never cache live Worker API requests
  if (url.pathname.startsWith('/api/')) {
    return;
  }

  // Precached core app shell & ES modules: serve atomically from this worker's own
  // CACHE_NAME so an open tab never mixes half-old / half-new JS modules across deploys.
  const normalizedUrl = url.origin + url.pathname;
  if (CORE_ASSET_URLS.has(normalizedUrl)) {
    const cacheKey = req.mode === 'navigate' ? new Request(normalizedUrl) : req;
    event.respondWith(
      matchCurrentCache(cacheKey).then((cached) => {
        if (cached) return cached;
        return fetch(req, { cache: 'no-cache' })
          .then((res) => {
            if (res && res.ok) {
              const copy = res.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(cacheKey, copy)).catch(() => {});
            }
            return res;
          })
          .catch(() =>
            req.mode === 'navigate'
              ? matchCurrentCache('./index.html').then((fallback) => fallback || Response.error())
              : Response.error()
          );
      })
    );
    return;
  }

  // Other same-origin assets: network-first with CACHE_NAME-scoped offline fallback
  event.respondWith(
    fetch(req, { cache: 'no-cache' })
      .then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, copy)).catch(() => {});
        }
        return res;
      })
      .catch(() =>
        matchCurrentCache(req).then((cached) => {
          if (cached) return cached;
          if (req.mode === 'navigate') {
            return matchCurrentCache('./index.html').then((fallback) => fallback || Response.error());
          }
          return Response.error();
        })
      )
  );
});
