/* MUNGIL offline shell: same-origin static assets only; API and cross-origin traffic pass through. */
const CACHE_PREFIX = 'mungil-shell-';
const CACHE_NAME = 'mungil-shell-v2';
const SHELL_URLS = ['/', '/index.html'];
const MAX_CACHE_ENTRIES = 32;
const MAX_ASSET_BYTES = 2 * 1024 * 1024;
const MAX_CACHE_BYTES = 24 * 1024 * 1024;

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await cache.addAll(SHELL_URLS);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys
      .filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
      .map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});

function isStaticRequest(request) {
  return ['script', 'style', 'font', 'image', 'worker'].includes(request.destination);
}

function isCacheable(response) {
  if (!response || !response.ok || response.type === 'opaque') return false;
  const cacheControl = response.headers.get('cache-control') || '';
  if (/no-store|private/i.test(cacheControl)) return false;
  const rawLength = response.headers.get('content-length');
  if (!rawLength) return false;
  const length = Number(rawLength);
  return Number.isFinite(length) && length > 0 && length <= MAX_ASSET_BYTES;
}

async function trimCache(cache) {
  const requests = await cache.keys();
  const entries = await Promise.all(requests.map(async (request) => {
    const response = await cache.match(request);
    const rawLength = response?.headers.get('content-length');
    const length = Number(rawLength);
    return { request, bytes: Number.isFinite(length) && length > 0 ? length : 256 * 1024 };
  }));

  let totalBytes = entries.reduce((sum, entry) => sum + entry.bytes, 0);
  let removeCount = Math.max(0, entries.length - MAX_CACHE_ENTRIES);
  for (const entry of entries) {
    if (removeCount === 0 && totalBytes <= MAX_CACHE_BYTES) break;
    await cache.delete(entry.request);
    totalBytes -= entry.bytes;
    if (removeCount > 0) removeCount--;
  }
}

async function fetchAndCache(request, cache) {
  const response = await fetch(request);
  if (isCacheable(response)) {
    try {
      await cache.put(request, response.clone());
      await trimCache(cache);
    } catch {
      // Cache quota/storage failures must not break a successful network response.
    }
  }
  return response;
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const response = await fetch(request);
        if (response.ok) {
          try {
            const cache = await caches.open(CACHE_NAME);
            await cache.put('/index.html', response.clone());
          } catch {
            // Navigation remains available even when storage is unavailable.
          }
        }
        return response;
      } catch {
        return (await caches.match('/index.html')) || (await caches.match('/'));
      }
    })());
    return;
  }

  if (!isStaticRequest(request)) return;

  const cachePromise = caches.open(CACHE_NAME);
  const refreshPromise = cachePromise.then((cache) => fetchAndCache(request, cache));
  event.waitUntil(refreshPromise.then(() => undefined).catch(() => undefined));
  event.respondWith((async () => {
    const cache = await cachePromise;
    const cached = await cache.match(request);
    if (cached) return cached;
    try {
      return await refreshPromise;
    } catch {
      return new Response('', { status: 504, statusText: 'Offline asset unavailable' });
    }
  })());
});
