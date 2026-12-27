'use strict';
/* Notifications through Firebase. The library is only loaded once someone turns them on. */
var PUSH_LIB = 'https://www.gstatic.com/firebasejs/10.14.1/', pushLib = null;
function loadScript(src) {
  return new Promise(function (res, rej) {
    var s = document.createElement('script');
    s.src = src; s.onload = res; s.onerror = function () { s.remove(); rej(new Error('offline')); };
    document.head.appendChild(s);
  });
}
function notifyOn() { try { return localStorage.getItem('notify') === '1' && window.Notification && Notification.permission === 'granted'; } catch (e) { return false; } }
async function pushToken() {
  if (!pushLib) {
    pushLib = loadScript(PUSH_LIB + 'firebase-app-compat.js').then(function () { return loadScript(PUSH_LIB + 'firebase-messaging-compat.js'); })
      .then(function () { firebase.initializeApp(window.CONFIG.FIREBASE); }).catch(function (e) { pushLib = null; throw e; });
  }
  await pushLib;
  await navigator.serviceWorker.register('sw.js');
  var reg = await navigator.serviceWorker.ready;
  return firebase.messaging().getToken({ vapidKey: window.CONFIG.VAPID_KEY, serviceWorkerRegistration: reg });
}
async function enablePush() {
  var token = await pushToken();
  await api.savePush(token, lang);
  localStorage.setItem('notify', '1');
  localStorage.setItem('pushtoken', token);
}
async function disablePush() {
  var token = null;
  try { token = localStorage.getItem('pushtoken'); localStorage.setItem('notify', '0'); localStorage.removeItem('pushtoken'); } catch (e) {}
  if (token) { await api.removePush(token); }
}
/* tokens change now and then, so save the current one each time the app opens */
function startNotify() { if (notifyOn() && navigator.serviceWorker) { enablePush().catch(function (e) { console.warn(e); }); } }
