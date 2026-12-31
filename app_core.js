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
/* how deep each screen is, so the phone's back button or swipe steps back instead of leaving the app */
function level(name) {
  if (name === 'chat' || name === 'settings' || (name === 'setup' && state.me)) { return 2; }
  return name === 'likes' || name === 'chats' || name === 'profile' ? 1 : 0;
}
var here = { name: 'auth', arg: undefined }, rewinding = false;
function render(name, arg, way) {
  clearInterval(state.timer);
  if (state.leave) { state.leave(); state.leave = null; }
  state.nav++;
  if (name === 'auth') { forget(); state.chip = 'foryou'; state.search = ''; state.verifiedOnly = false; }
  $$('.sheetbg,.match,.cam,.vscreen').forEach(function (x) { x.remove(); });
  window.scrollTo(0, 0);
  here = { name: name, arg: arg };
  VIEWS[name](arg);
  var a = $('#app');
  a.classList.remove('push', 'pop');
  if (way) { void a.offsetWidth; a.classList.add(way); }
}
function go(name, arg) {
  var from = (history.state && history.state.l) || 0, to = level(name);
  render(name, arg, to > from ? 'push' : to < from ? 'pop' : '');
  if (to > from) {
    if (to - from === 2) { history.pushState({ v: name === 'chat' ? 'chats' : 'profile', l: 1 }, ''); }
    history.pushState({ v: name, l: to }, '');
  } else if (to < from) {
    rewinding = true;
    history.go(to - from);
  } else {
    history.replaceState({ v: name, l: to }, '');
  }
}
window.addEventListener('popstate', function (e) {
  var s = e.state || { v: 'discover', l: 0 };
  if (rewinding) { rewinding = false; history.replaceState({ v: here.name, l: level(here.name) }, ''); return; }
  /* back closes an open panel first */
  var open = $$('.sheetbg,.match,.cam,.vscreen');
  if (open.length) {
    open.forEach(function (x) { x.remove(); });
    history.pushState({ v: here.name, l: level(here.name) }, '');
    return;
  }
  if (level(here.name) <= s.l) { return; }
  var target = state.user ? s.v : 'auth';
  if (target === 'auth' && state.user) { target = 'discover'; }
  render(target, undefined, 'pop');
});
/* a new version was published: reload once, so nobody is stuck on an old copy */
async function checkUpdate() {
  try {
    var mine = (($('script[src*="app_core.js"]') || {}).src || '').split('?v=')[1];
    var html = await fetch('index.html', { cache: 'no-store' }).then(function (r) { return r.ok ? r.text() : ''; });
    var latest = (html.match(/app_core\.js\?v=(\d+)/) || [])[1];
    if (latest && mine && Number(latest) > Number(mine) && sessionStorage.getItem('upd') !== latest) {
      sessionStorage.setItem('upd', latest);
      location.replace('./?v=' + latest);
    }
  } catch (e) {}
}
document.addEventListener('visibilitychange', function () { if (!document.hidden) { checkUpdate(); } });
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
/* location is only used once someone turns it on; the database keeps it rounded to about 1 km */
function locationOn() { try { return localStorage.getItem('loc:' + state.user.id) === '1'; } catch (e) { return false; } }
function setLocationFlag(v) { try { localStorage.setItem('loc:' + state.user.id, v); } catch (e) {} }
function updateLocation() {
  return new Promise(function (res, rej) {
    if (!navigator.geolocation) { rej({ code: 0 }); return; }
    navigator.geolocation.getCurrentPosition(function (p) { api.setLocation(p.coords.longitude, p.coords.latitude).then(res, rej); }, rej, { timeout: 10000, maximumAge: 600000 });
  });
}
async function locationStart() {
  try { await updateLocation(); setLocationFlag('1'); forget(); return true; }
  catch (e) { toast(t(e && e.code === 1 ? 'locblocked' : 'locfail')); return false; }
}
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
/* two square shots side by side, looking straight and then turned */
async function joinShots(a, b) {
  var c = document.createElement('canvas');
  c.width = 960; c.height = 480;
  var both = [a, b];
  for (var i = 0; i < 2; i++) {
    var bmp = await createImageBitmap(both[i], { imageOrientation: 'from-image' }), side = Math.min(bmp.width, bmp.height);
    c.getContext('2d').drawImage(bmp, (bmp.width - side) / 2, (bmp.height - side) / 2, side, side, i * 480, 0, 480, 480);
  }
  return new Promise(function (res, rej) { c.toBlob(function (x) { if (x) { res(x); } else { rej(new Error(t('error'))); } }, 'image/webp', 0.85); });
}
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
  on('#out', async function () { await disablePush().catch(function () {}); await guard(api.logout); forget(); state.user = state.me = null; go('auth'); });
}
async function boot() {
  setLang(lang);
  checkUpdate();
  try {
    state.user = await api.session();
    if (!state.user) { go('auth'); return; }
    state.me = await api.me();
    if (!state.me) { go('setup'); return; }
    if (showOnline()) { api.active(); }
    go('discover');
    startNotify();
    if (locationOn()) { updateLocation().catch(function () {}); }
    /* load the other tabs early so they open instantly */
    ['likes', 'matches', 'photos'].forEach(function (k) { fresh(k, api[k], function () {}).catch(function () {}); });
  } catch (e) { console.error(e); if (state.user) { bootFail(e); } else { go('auth'); toast(t('error') + ' (' + e.message + ')'); } }
}
window.addEventListener('DOMContentLoaded', boot);
