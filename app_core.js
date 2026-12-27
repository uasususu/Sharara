'use strict';
var lang = 'en';
try { lang = localStorage.getItem('lang') === 'ar' ? 'ar' : 'en'; } catch (e) {}
var state = { user: null, me: null, chip: 'foryou', search: '', verifiedOnly: false, timer: null, nav: 0 };
var VIEWS = {};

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
  a.style.animation = 'none'; void a.offsetWidth; a.style.animation = '';
  on('[data-nav]', function (b) { go(b.getAttribute('data-nav')); });
  if (active) { lxNavGlide(); }
}
function go(name, arg) {
  clearInterval(state.timer);
  state.nav++;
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

/* shrink pictures before upload (also strips location data from the file) */
async function shrink(file) {
  var bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
  var k = Math.min(1, 1200 / Math.max(bmp.width, bmp.height));
  var c = document.createElement('canvas');
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  return new Promise(function (res, rej) { c.toBlob(function (b) { if (b) { res(b); } else { rej(new Error('image')); } }, 'image/jpeg', 0.8); });
}
function pickFile(capture, done) {
  var i = document.createElement('input');
  i.type = 'file'; i.accept = 'image/*';
  if (capture) { i.setAttribute('capture', 'user'); }
  i.onchange = function () { if (i.files[0]) { guard(async function () { await done(await shrink(i.files[0])); }); } };
  i.click();
}

/* signed in but the database said no: say why instead of leaving a dead screen */
function bootFail(e) {
  page(emptyArt('calm', esc(t('noprofile')) + '<br><bdi>' + esc(e && e.message) + '</bdi>') + '<button class="btn wide" id="rt">' + esc(t('retry')) + '</button><button class="btn ghost wide" id="out">' + esc(t('logout')) + '</button>');
  on('#rt', boot);
  on('#out', async function () { await guard(api.logout); state.user = state.me = null; go('auth'); });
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
  } catch (e) { console.error(e); if (state.user) { bootFail(e); } else { go('auth'); toast(t('error') + ' (' + e.message + ')'); } }
}
window.addEventListener('DOMContentLoaded', boot);
