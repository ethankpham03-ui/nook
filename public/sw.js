const CACHE = 'nook-shell-' + (self.nookBuild?.version || 'development');
const OFFLINE_URL = '/';
const ICONS = [
  '/favicon.ico',
  '/icon.png',
  '/apple-icon.png',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/icon-maskable-512.png',
];
const APP_SHELL = [
  OFFLINE_URL,
  '/manifest.webmanifest',
  ...ICONS,
  '/fonts/1ftv-wolfers-regular.otf',
  '/fonts/1ftv-coolvetica-condensed-rg.otf',
  '/fonts/geist-regular.ttf',
  ...(self.nookBuild?.assets || []),
];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(APP_SHELL.map((url) => new Request(url, { cache: 'reload' })));
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((key) =>
      key.startsWith('nook-shell-') && key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;

  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .catch(async () => (await caches.open(CACHE)).match(OFFLINE_URL)),
    );
    return;
  }

  const { pathname } = new URL(request.url);
  if (APP_SHELL.includes(pathname)) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      // Manifest icons and file-based metadata append versions to the same files.
      return await cache.match(request, { ignoreSearch: ICONS.includes(pathname) }) || fetch(request);
    })());
  }
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const destination = new URL(event.notification.data?.url || '/#focus', self.location.origin).href;
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async (windowClients) => {
      const existingClient = windowClients.find((client) => new URL(client.url).origin === self.location.origin);
      if (existingClient) {
        if ('navigate' in existingClient) await existingClient.navigate(destination);
        return existingClient.focus();
      }
      return self.clients.openWindow(destination);
    }),
  );
});
