'use strict';
/* only for showing notifications and opening the app when one is tapped */
self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then(function (list) { return list.length ? list[0].focus() : self.clients.openWindow('./'); }));
});
