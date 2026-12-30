/*
 * The service worker: keeps the whole game on the device, so it opens and plays with no internet.
 * `scripts/offline.mjs` puts the two values below in place when the site is built.
 */
const VERSION = '__VERSION__';
/** Every file of the site, as [address, checksum]. */
const FILES = __FILES__;

const PREFIX = 'chesshire-';
const CACHE = PREFIX + VERSION;

self.addEventListener('install', (event) => {
  event.waitUntil(save());
});

/** All or nothing: a file that is missing or from another version fails the checksum, and the next visit tries again. */
async function save() {
  const cache = await caches.open(CACHE);
  await cache.addAll(FILES.map(([url, integrity]) => new Request(url, { integrity, cache: 'no-cache' })));
  await self.skipWaiting();
}

self.addEventListener('activate', (event) => {
  event.waitUntil(takeOver());
});

async function takeOver() {
  // A page that is still open may need files of the version before, so that one stays.
  const others = (await caches.keys()).filter((key) => key.startsWith(PREFIX) && key !== CACHE);
  await Promise.all(others.slice(0, -1).map((key) => caches.delete(key)));
  await self.clients.claim();
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return;
  event.respondWith(answer(request));
});

async function answer(request) {
  const cache = await caches.open(CACHE);
  const url = new URL(request.url);
  const home = request.mode === 'navigate' && /\/(index\.html)?$/.test(url.pathname);
  return (await cache.match(home ? './' : request, { ignoreSearch: true }))
    ?? (await caches.match(request))
    ?? fetch(request);
}
