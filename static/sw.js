// @ts-nocheck — service-worker script; the checker applies DOM lib types here, but this file
// runs in ServiceWorkerGlobalScope. Behavior is covered by src/lib/service-worker/sw.test.ts.
const CACHE_NAME = 'tandem-shell-v2';
const SHELL_ASSETS = ['/', '/login', '/activities', '/requests', '/right-now'];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(SHELL_ASSETS)));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))))
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (url.pathname === '/api' || url.pathname.startsWith('/api/')) {
    return;
  }

  if (event.request.method !== 'GET') {
    return;
  }

  event.respondWith(caches.match(event.request).then((cached) => cached || fetch(event.request)));
});

self.addEventListener('push', (event) => {
  const fallback = { title: 'Tandem', body: '', data: {} };
  let data = fallback;
  try {
    const parsed = event.data?.json();
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      data = {
        title: typeof parsed.title === 'string' ? parsed.title : fallback.title,
        body: typeof parsed.body === 'string' ? parsed.body : fallback.body,
        data: typeof parsed.data === 'object' && parsed.data !== null ? parsed.data : {}
      };
    } else if (parsed !== undefined) {
      data = {
        ...fallback,
        body: event.data?.text() ?? ''
      };
    }
  } catch {
    data = {
      ...fallback,
      body: event.data?.text() ?? ''
    };
  }

  event.waitUntil(
    self.registration.showNotification(data.title, {
      body: data.body,
      icon: '/icons/icon-192.png',
      badge: '/icons/icon-192.png',
      data: data.data ?? {},
      tag: data.data?.type ?? 'tandem',
      renotify: true
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  const data = event.notification.data ?? {};
  const url = data.tab === 'activities' ? '/activities' : data.scheduleId ? '/requests' : '/';

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        const sameOrigin =
          client.url === self.location.origin || client.url.startsWith(`${self.location.origin}/`);
        if (sameOrigin && 'focus' in client) {
          if ('navigate' in client) {
            client.navigate(url);
          }
          return client.focus();
        }
      }
      return self.clients.openWindow(url);
    })
  );
});
