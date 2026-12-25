/* My Day Service Worker — FCM / Web Push Notifications & Safe Offline Shell */
const CACHE_NAME = 'my-day-shell-v2';

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(['./manifest.webmanifest', './icon.svg'])).catch(() => undefined)
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('push', (event) => {
  if (!event.data) return;

  let payload = {
    title: 'My Day',
    body: 'لديك عادات غير مكتملة اليوم.',
    url: './',
    tag: 'my-day-reminder',
  };

  try {
    const parsed = event.data.json();
    const notif = parsed.notification || parsed;
    payload = {
      title: notif.title || payload.title,
      body: notif.body || payload.body,
      url: (parsed.fcmOptions && parsed.fcmOptions.link) || parsed.url || payload.url,
      tag: notif.tag || payload.tag,
    };
  } catch {
    payload.body = event.data.text();
  }

  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      icon: './pwa-192x192.png',
      badge: './pwa-192x192.png',
      tag: payload.tag || 'my-day-reminder',
      renotify: false,
      dir: 'rtl',
      lang: 'ar',
      data: { url: payload.url || './' },
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || './';

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
      for (const client of windowClients) {
        if ('focus' in client) {
          client.navigate(targetUrl).catch(() => undefined);
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
      return undefined;
    })
  );
});
