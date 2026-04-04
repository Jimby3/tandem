const CACHE_NAME = 'tandem-v1';
const urlsToCache = ['/'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(urlsToCache))
  );
});

self.addEventListener('fetch', (event) => {
  event.respondWith(
    caches.match(event.request).then((response) => response || fetch(event.request))
  );
});

self.addEventListener('push', (event) => {
  let payload = {};
  try {
    payload = event.data?.json?.() || {};
  } catch {
    payload = {};
  }
  const title = payload.title || 'Tandem update';
  const options = {
    body: payload.message || 'You have a new notification in Tandem.',
    data: {
      url: payload.url || '/requests',
      notificationId: payload.notificationId || null,
      relatedActivityId: payload.relatedActivityId || null,
      relatedScheduleId: payload.relatedScheduleId || null,
    },
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', (event) => {
  const targetUrl = event.notification?.data?.url || '/requests';
  event.notification?.close?.();

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      const matchingClient = clientList.find((client) => {
        try {
          const clientUrl = new URL(client.url);
          const desiredUrl = new URL(targetUrl, self.location?.origin || client.url);
          return clientUrl.pathname === desiredUrl.pathname;
        } catch {
          return false;
        }
      });

      if (matchingClient?.focus) {
        return matchingClient.focus();
      }

      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }

      return undefined;
    })
  );
});
