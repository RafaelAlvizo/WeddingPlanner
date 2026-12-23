self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()))
self.addEventListener('push', (e) =>
  e.waitUntil(
    self.registration.showNotification('Rafa & Deyi', {
      body: 'Tienes un pendiente en tu agenda.',
      icon: '/icon-192.png',
      data: e.data?.json()?.id || '',
    }),
  ),
)
self.addEventListener('notificationclick', (e) => {
  e.notification.close()
  e.waitUntil(clients.openWindow('/?item=' + encodeURIComponent(e.notification.data)))
})
