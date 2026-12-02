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
  try {
    if (response.url && new URL(response.url).origin !== self.location.origin) return false;
  } catch {
    return false;
  }
  const cacheControl = response.headers.get('cache-control') || '';
  if (/no-store|private/i.test(cacheControl)) return false;
  const rawLength = response.headers.get('content-length');
  if (!rawLength) return false;
  const length = Number(rawLength);
  return Number.isFinite(length) && length > 0 && length <= MAX_ASSET_BYTES;
}

async function trimCache(cache) {
  const requests = await cache.keys();
  const entries = [];
  let totalBytes = 0;

  // Read cache metadata sequentially to avoid allocating many response clones at once.
  for (const request of requests) {
    const response = await cache.match(request);
    const rawLength = response?.headers.get('content-length');
    const parsedLength = rawLength ? Number(rawLength) : 0;
    const bytes = Number.isFinite(parsedLength) && parsedLength > 0
      ? Math.min(parsedLength, MAX_ASSET_BYTES)
      : 256 * 1024;
    entries.push({ request, bytes });
    totalBytes += bytes;
  }

  let removeCount = Math.max(0, entries.length - MAX_CACHE_ENTRIES);
  for (const entry of entries) {
    if (removeCount === 0 && totalBytes <= MAX_CACHE_BYTES) break;
    await cache.delete(entry.request);
    totalBytes = Math.max(0, totalBytes - entry.bytes);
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
        if (isCacheable(response)) {
          try {
            const cache = await caches.open(CACHE_NAME);
            await cache.put('/index.html', response.clone());
            await trimCache(cache);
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

  // Cache-first avoids a network request on every cached asset read, reducing
  // mobile radio wakeups, background CPU work and unnecessary battery/thermal load.
  event.respondWith((async () => {
    try {
      const cache = await caches.open(CACHE_NAME);
      const cached = await cache.match(request);
      if (cached) return cached;
      return await fetchAndCache(request, cache);
    } catch {
      try {
        return await fetch(request);
      } catch {
        return new Response('', { status: 504, statusText: 'Offline asset unavailable' });
      }
    }
  })());
});
