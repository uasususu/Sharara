'use strict';
var lang = 'en';
try { lang = localStorage.getItem('lang') === 'ar' ? 'ar' : 'en'; } catch (e) {}
var state = { user: null, me: null, chip: 'foryou', search: '', verifiedOnly: false, timer: null, nav: 0 };
var VIEWS = {};
var cache = {};
/* show what we already have at once, then repaint only if the server says something changed */
async function fresh(key, fetch, paint) {
  var store = cache, had = key in store, old = had ? JSON.stringify(store[key]) : null;
  if (had) { paint(store[key]); }
  var got = await fetch();
  if (store !== cache) { return; }
  store[key] = got;
  if (!had || JSON.stringify(got) !== old) { paint(got); }
}
function forget() { cache = {}; }
function theme() {
  var saved = null;
  try { saved = localStorage.getItem('theme'); } catch (e) {}
  return saved || (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
}
function setTheme(v) {
  if (v) { try { localStorage.setItem('theme', v); } catch (e) {} }
  var now = v || theme();
  document.documentElement.dataset.theme = now;
  var meta = document.querySelector('meta[name=theme-color]');
  if (!meta) { meta = document.createElement('meta'); meta.name = 'theme-color'; document.head.appendChild(meta); }
  meta.content = now === 'dark' ? '#151312' : '#f8f4ee';
}
setTheme();
document.addEventListener('contextmenu', function (e) { if (!e.target.closest('input,textarea')) { e.preventDefault(); } });
document.addEventListener('gesturestart', function (e) { e.preventDefault(); });
/* notifications: shown by this phone while the app is open or still running in the background */
function notifyOn() { try { return localStorage.getItem('notify') === '1' && window.Notification && Notification.permission === 'granted'; } catch (e) { return false; } }
var notifyTimer = null, notified = null;
function startNotify() {
  clearInterval(notifyTimer);
  if (!notifyOn() || !navigator.serviceWorker) { return; }
  navigator.serviceWorker.register('sw.js').catch(function () {});
  notified = new Date().toISOString();
  notifyTimer = setInterval(async function () {
    if (!state.me || !notifyOn()) { return; }
    try {
      var news = (await api.activity()).filter(function (n) { return !n.read_at && new Date(n.created_at) > new Date(notified); });
      if (!news.length) { return; }
      notified = news[0].created_at;
      var reg = await navigator.serviceWorker.ready;
      reg.showNotification(window.CONFIG.APP_NAME, { body: t('n_' + news[0].type), icon: 'icon-192.png', tag: news[0].type });
    } catch (e) {}
  }, 30000);
}

function $(s, r) { return (r || document).querySelector(s); }
function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); }
function t(k, v) {
  var s = (window.I18N[lang] || {})[k] || window.I18N.en[k] || k;
  Object.keys(v || {}).forEach(function (x) { s = s.replace('{' + x + '}', v[x]); });
  return s;
}
function toast(m) {
  $$('.toast').forEach(function (x) { x.remove(); });
  var d = document.createElement('div'); d.className = 'toast'; d.textContent = m; document.body.appendChild(d);
  setTimeout(function () { d.remove(); }, 3200);
}
async function guard(fn) { try { var r = await fn(); return r === undefined || r === null ? true : r; } catch (e) { console.error(e); toast(t('error') + (e && e.message ? ' (' + e.message + ')' : '')); return null; } }
function on(sel, fn, root) { $$(sel, root).forEach(function (el) { el.addEventListener('click', function () { fn(el); }); }); }

function setLang(l) {
  lang = l;
  try { localStorage.setItem('lang', l); } catch (e) {}
  document.documentElement.lang = l;
  document.documentElement.dir = l === 'ar' ? 'rtl' : 'ltr';
}

function nav(active) {
  return '<nav>' + [['discover', 'grid'], ['likes', 'heart'], ['chats', 'chat'], ['profile', 'user']].map(function (x) {
    return '<button type="button" data-nav="' + x[0] + '" class="' + (x[0] === active ? 'on' : '') + '" aria-label="' + esc(t(x[0])) + '">' + icon(x[1]) + '</button>';
  }).join('') + '</nav>';
}
function page(html, active) {
  var a = $('#app');
  a.innerHTML = html + (active ? nav(active) : '');
  a.style.animation = 'none';
  on('[data-nav]', function (b) { go(b.getAttribute('data-nav')); });
  if (active) { lxNavGlide(); }
}
function go(name, arg) {
  clearInterval(state.timer);
  state.nav++;
  if (name === 'auth') { forget(); }
  $$('.sheetbg,.match,.cam').forEach(function (x) { x.remove(); });
  window.scrollTo(0, 0);
  VIEWS[name](arg);
}
function sheet(html) {
  var bg = document.createElement('div');
  bg.className = 'sheetbg';
  bg.innerHTML = '<div class="sheet">' + html + '</div>';
  bg.addEventListener('click', function (e) { if (e.target === bg || e.target.closest('[data-close]')) { bg.remove(); } });
  document.body.appendChild(bg);
  return bg;
}
function showOnline() { try { return localStorage.getItem('online') !== '0'; } catch (e) { return true; } }
function isLive(p) { return !!p.last_active_at && Date.now() - new Date(p.last_active_at).getTime() < 600000; }
function badge() { return '<i class="badge">' + icon('check') + '</i>'; }
function closeBtn() { return '<button type="button" class="btn ghost round" data-close aria-label="close">' + icon('x') + '</button>'; }

/* shrink pictures to what the storage accepts: WebP under a size limit (also strips location data) */
async function shrink(file, limit) {
  var bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
  var c = document.createElement('canvas');
  for (var side = 1080; side >= 240; side = Math.round(side * 0.8)) {
    var k = Math.min(1, side / Math.max(bmp.width, bmp.height));
    c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    for (var quality = 0.8; quality >= 0.5; quality -= 0.15) {
      var b = await new Promise(function (res) { c.toBlob(res, 'image/webp', quality); });
      if (!b || b.type !== 'image/webp') { throw new Error(t('nowebp')); }
      if (b.size <= limit) { return b; }
    }
  }
  throw new Error('image too large');
}
var PHOTO_LIMIT = 100000, SELFIE_LIMIT = 60000;
function pickFile(capture, done, limit) {
  var i = document.createElement('input');
  i.type = 'file'; i.accept = 'image/*';
  if (capture) { i.setAttribute('capture', 'user'); }
  i.onchange = function () { if (i.files[0]) { guard(async function () { await done(await shrink(i.files[0], limit || PHOTO_LIMIT)); }); } };
  i.click();
}

/* signed in but the database said no: say why instead of leaving a dead screen */
function bootFail(e) {
  page(emptyArt('calm', esc(t('noprofile')) + '<br><bdi>' + esc(e && e.message) + '</bdi>') + '<button class="btn wide" id="rt">' + esc(t('retry')) + '</button><button class="btn ghost wide" id="out">' + esc(t('logout')) + '</button>');
  on('#rt', boot);
  on('#out', async function () { await guard(api.logout); forget(); state.user = state.me = null; go('auth'); });
}
async function boot() {
  setLang(lang);
  try {
    state.user = await api.session();
    if (!state.user) { go('auth'); return; }
    state.me = await api.me();
    if (!state.me) { go('setup'); return; }
    if (showOnline()) { api.active(); }
    go('discover');
    startNotify();
    /* load the other tabs early so they open instantly */
    ['likes', 'matches', 'photos'].forEach(function (k) { fresh(k, api[k], function () {}).catch(function () {}); });
  } catch (e) { console.error(e); if (state.user) { bootFail(e); } else { go('auth'); toast(t('error') + ' (' + e.message + ')'); } }
}
window.addEventListener('DOMContentLoaded', boot);
