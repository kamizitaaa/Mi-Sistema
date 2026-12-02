/* Service Worker for Mis Notas.
 *
 * - Installs: saves the app "shell" (main pages, manifest and icons) so the app opens without internet.
 * - Pages: network first (always the newest version), cache when offline.
 * - Own files (JS, fonts, images): cache first, then they are updated in the background.
 * - Supabase and other sites are never cached here. Notes are cached by the app itself.
 *
 * Change CACHE_VERSION when you publish a new version, so old files are removed.
 */
const CACHE_VERSION = 'v1';
const CACHE_NAME = `mis-notas-${CACHE_VERSION}`;

const SHELL_URLS = ['/', '/login', '/manifest.json', '/images/icon-192-new.png', '/images/icon-512-new.png'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      // One by one, so a missing file does not break the whole install.
      .then((cache) => Promise.all(SHELL_URLS.map((url) => cache.add(url).catch(() => undefined))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) => Promise.all(names.filter((name) => name !== CACHE_NAME).map((name) => caches.delete(name))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Only our own GET requests. Supabase (another domain) goes straight to the network.
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (url.pathname === '/sw.js') return;

  if (request.mode === 'navigate') {
    event.respondWith(networkFirstPage(request));
    return;
  }
  event.respondWith(cacheFirst(event, request));
});

async function networkFirstPage(request) {
  const cache = await caches.open(CACHE_NAME);
  try {
    const response = await fetch(request);
    if (response.ok) cache.put(request, response.clone());
    return response;
  } catch {
    // Offline: same page if we have it, otherwise the main page (the app chooses the screen by itself).
    return (await cache.match(request)) || (await cache.match('/')) || Response.error();
  }
}

async function cacheFirst(event, request) {
  const cache = await caches.open(CACHE_NAME);
  const cached = await cache.match(request);

  const update = fetch(request)
    .then((response) => {
      if (response.ok) cache.put(request, response.clone());
      return response;
    })
    .catch(() => undefined);

  if (cached) {
    // Show the saved file now and refresh it in the background.
    event.waitUntil(update);
    return cached;
  }
  return (await update) || Response.error();
}
