'use strict';
/* shows notifications and opens the app when one is tapped */
self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('push', function (e) {
  var d = {};
  try { d = e.data.json().data || {}; } catch (x) {}
  if (!d.title) { return; }
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (list) {
    if (list.some(function (c) { return c.focused; })) { return; } /* already looking at the app */
    return self.registration.showNotification(d.title, { body: d.body, icon: 'icon-192.png', badge: 'badge.png', tag: d.tag, renotify: !!d.tag, vibrate: [120, 60, 120] });
  }));
});
self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (list) { return list.length ? list[0].focus() : self.clients.openWindow('./'); }));
});
