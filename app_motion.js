'use strict';
/* App motion (from Luplex): tab pill glide, skeleton cards, liquid heart, hold-to-confirm, shake.
   Only transform/opacity are animated, and everything is off for reduced-motion users. */
(function () {
  var calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var css = [
    'nav button{position:relative;z-index:1}',
    'nav button[data-nav].on{background:transparent!important}',
    '.navpill{position:absolute;left:0;z-index:0;border-radius:24px;background:var(--accent2-soft);pointer-events:none;will-change:transform}',
    '.skelcard{margin:18px 0 22px}',
    '.skel{position:relative;overflow:hidden;background:var(--card2);border-radius:8px}',
    '.skel::after{content:"";position:absolute;inset:0;transform:translateX(-100%);background:linear-gradient(90deg,transparent,rgba(255,255,255,.07),transparent);animation:lxsh 1.25s linear infinite}',
    '.skimg{height:268px;border-radius:20px}',
    '.skl{height:14px;margin-top:12px}',
    '@keyframes lxsh{to{transform:translateX(100%)}}',
    'button.heart.liquid svg{animation:lxliq .62s cubic-bezier(.3,1.3,.5,1)}',
    '@keyframes lxliq{0%{transform:scale(.55)}28%{transform:scale(1.3,.78)}52%{transform:scale(.88,1.22)}78%{transform:scale(1.07,.95)}100%{transform:scale(1)}}',
    'button.heart.liquid::after{content:"";position:absolute;inset:0;border-radius:50%;border:2px solid #ff5a6a;opacity:0;pointer-events:none;animation:lxring .6s ease-out}',
    '@keyframes lxring{0%{transform:scale(.6);opacity:.8}100%{transform:scale(1.9);opacity:0}}',
    '.lxdrop{position:absolute;left:50%;top:50%;width:6px;height:6px;margin:-3px;border-radius:50%;background:#ff5a6a;pointer-events:none;animation:lxdrop .55s ease-out forwards}',
    '@keyframes lxdrop{to{transform:translate(var(--dx),var(--dy)) scale(.2);opacity:0}}',
    '.holdbtn{position:relative;overflow:hidden}',
    '.holdfill{position:absolute;inset:0;background:currentColor;opacity:.2;transform:scaleX(0);transform-origin:left;pointer-events:none}',
    '[dir=rtl] .holdfill{transform-origin:right}',
    '.holding .holdfill{transform:scaleX(1);transition:transform .9s linear}',
    '.lxshake{animation:lxshake .42s cubic-bezier(.36,.07,.19,.97);border-color:#e5484d!important}',
    '@keyframes lxshake{10%,90%{transform:translateX(-2px)}20%,80%{transform:translateX(4px)}30%,50%,70%{transform:translateX(-7px)}40%,60%{transform:translateX(7px)}}',
    '@media (prefers-reduced-motion:reduce){.skel::after,.lxshake,button.heart.liquid svg,button.heart.liquid::after,.lxdrop{animation:none}.holding .holdfill{transition:none}}'
  ].join('\n');
  var st = document.createElement('style');
  st.textContent = css;
  document.head.appendChild(st);

  var lastX = null;
  window.lxNavGlide = function () {
    var nav = document.querySelector('nav');
    var on = nav && nav.querySelector('button.on');
    if (!on) { lastX = null; return; }
    var pill = document.createElement('i');
    pill.className = 'navpill';
    pill.style.width = on.offsetWidth + 'px';
    pill.style.height = on.offsetHeight + 'px';
    pill.style.top = on.offsetTop + 'px';
    var x = on.offsetLeft;
    pill.style.transform = 'translateX(' + (lastX === null || calm ? x : lastX) + 'px)';
    nav.insertBefore(pill, nav.firstChild);
    if (lastX !== null && lastX !== x && !calm) {
      pill.getBoundingClientRect();
      pill.style.transition = 'transform .34s cubic-bezier(.3,1.25,.4,1)';
      pill.style.transform = 'translateX(' + x + 'px)';
    }
    lastX = x;
  };

  window.skeletonHtml = function (n) {
    var one = '<div class="skelcard" aria-hidden="true"><div class="skel skimg"></div><div class="skel skl" style="width:55%"></div><div class="skel skl" style="width:80%"></div><div class="skel skl" style="width:40%"></div></div>';
    var out = '';
    for (var i = 0; i < (n || 2); i++) { out += one; }
    return out;
  };

  window.lxHeartBurst = function (btn) {
    if (calm) { return; }
    btn.classList.remove('liquid');
    void btn.offsetWidth;
    btn.classList.add('liquid');
    for (var i = 0; i < 7; i++) {
      var a = (Math.PI * 2 * i) / 7 + 0.4, d = 20 + (i % 2) * 8;
      var drop = document.createElement('i');
      drop.className = 'lxdrop';
      drop.style.setProperty('--dx', Math.round(Math.cos(a) * d) + 'px');
      drop.style.setProperty('--dy', Math.round(Math.sin(a) * d) + 'px');
      btn.appendChild(drop);
    }
    setTimeout(function () {
      btn.classList.remove('liquid');
      Array.prototype.slice.call(btn.querySelectorAll('.lxdrop')).forEach(function (d) { d.remove(); });
    }, 700);
    window.lxBuzz(25);
  };

  window.lxHold = function (btn, done, ms) {
    if (!btn || btn.getAttribute('data-hold')) { return; }
    btn.setAttribute('data-hold', '1');
    btn.classList.add('holdbtn');
    var fill = document.createElement('i');
    fill.className = 'holdfill';
    btn.appendChild(fill);
    var timer = null;
    function start() {
      if (timer || btn.disabled) { return; }
      btn.classList.add('holding');
      timer = setTimeout(function () {
        timer = null;
        btn.classList.remove('holding');
        window.lxBuzz(45);
        done();
      }, ms || 900);
    }
    function stop() {
      if (!timer) { return; }
      clearTimeout(timer);
      timer = null;
      btn.classList.remove('holding');
      if (typeof toast === 'function') { toast(document.documentElement.dir === 'rtl' ? 'اضغط مطولاً للتأكيد' : 'Press and hold to confirm'); }
    }
    btn.addEventListener('pointerdown', start);
    btn.addEventListener('click', function (e) { if (e.detail === 0 && !btn.disabled) { done(); } });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (n) { btn.addEventListener(n, stop); });
    btn.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  };

  window.lxShake = function (sels) {
    var first = null;
    [].concat(sels).forEach(function (s) {
      var el = typeof s === 'string' ? document.querySelector(s) : s;
      if (!el) { return; }
      if (!first) { first = el; }
      el.classList.remove('lxshake');
      void el.offsetWidth;
      el.classList.add('lxshake');
      setTimeout(function () { el.classList.remove('lxshake'); }, 800);
    });
    if (first && first.scrollIntoView) { first.scrollIntoView({ block: 'center', behavior: calm ? 'auto' : 'smooth' }); }
    window.lxBuzz([40, 50, 40]);
  };
}());
/* ---------- Bounce at the top and bottom of Explore ---------- */
(function () {
  'use strict';
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) { return; }
  var css = document.createElement('style');
  css.textContent = 'html:has(#list),html:has(#list) body{overscroll-behavior-y:none}';
  document.head.appendChild(css);
  var el = null, x0 = 0, y0 = 0, start = null, pull = 0;
  function atTop() { return window.scrollY <= 0; }
  function atBottom() { return window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 1; }
  function release() {
    if (el && pull) {
      el.style.transition = 'transform .5s cubic-bezier(.25,1.6,.4,1)';
      el.style.transform = '';
    }
    el = null; start = null; pull = 0;
  }
  document.addEventListener('touchstart', function (e) {
    var list = document.getElementById('list');
    if (!list || e.touches.length !== 1 || !list.contains(e.target)) { el = null; return; }
    el = list; start = null; pull = 0;
    x0 = e.touches[0].clientX; y0 = e.touches[0].clientY;
  }, { passive: true });
  document.addEventListener('touchmove', function (e) {
    if (!el) { return; }
    var x = e.touches[0].clientX, y = e.touches[0].clientY;
    if (start === null) {
      var dy = y - y0;
      if (Math.abs(x - x0) > Math.abs(dy)) { if (Math.abs(x - x0) > 8) { el = null; } return; }
      if (!((dy > 0 && atTop()) || (dy < 0 && atBottom()))) { y0 = y; x0 = x; return; }
      start = y0; el.style.transition = 'none';
    }
    var d = y - start;
    pull = d * 0.35;
    if (pull > 90) { pull = 90; }
    if (pull < -90) { pull = -90; }
    if (e.cancelable) { e.preventDefault(); }
    el.style.transform = 'translateY(' + pull + 'px)';
  }, { passive: false });
  document.addEventListener('touchend', release, { passive: true });
  document.addEventListener('touchcancel', release, { passive: true });
}());
// end of bounce part 1of1 for app_motion.js
/* ---------- Feel: haptics, side-wipe theme change, live feedback, chat drawings ---------- */
(function () {
  'use strict';
  var calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  window.lxHaptics = function (v) {
    try {
      if (v !== undefined) { localStorage.setItem('haptics', v ? '1' : '0'); }
      return localStorage.getItem('haptics') !== '0';
    } catch (e) { return true; }
  };
  function buzz(p) { if (navigator.vibrate && window.lxHaptics()) { try { navigator.vibrate(p); } catch (e) { /* no haptics */ } } }
  window.lxBuzz = buzz;
  /* a light tick on everything that can be tapped */
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('button,.chatrow,[role=switch]');
    if (b && !b.disabled && !b.classList.contains('holdbtn')) { buzz(18); }
  }, true);

  /* the new theme flows in from the side behind a curved edge, and the old screen drifts away */
  window.lxThemeWipe = function (apply) {
    var root = document.documentElement;
    if (calm || !document.startViewTransition || root.classList.contains('wiping')) { apply(); return; }
    root.classList.add('wiping');
    var rtl = root.dir === 'rtl', tr = document.startViewTransition(apply);
    function wave(p) {
      var pts = [], n = 24, bulge = 34 * Math.sin(Math.PI * p);
      for (var i = 0; i <= n; i++) {
        var y = i / n, x = p * 104 - 2 + bulge * (Math.sin(Math.PI * y) - 0.6);
        x = Math.max(0, Math.min(100, x));
        pts.push((rtl ? 100 - x : x).toFixed(2) + '% ' + (y * 100).toFixed(2) + '%');
      }
      var edge = rtl ? '100%' : '0%';
      return 'polygon(' + edge + ' 0%,' + pts.join(',') + ',' + edge + ' 100%)';
    }
    var frames = [];
    for (var k = 0; k <= 20; k++) { frames.push({ clipPath: wave(k / 20), offset: k / 20 }); }
    var opts = { duration: 850, easing: 'cubic-bezier(.7,0,.2,1)', fill: 'both' };
    tr.ready.then(function () {
      root.animate(frames, Object.assign({ pseudoElement: '::view-transition-new(root)' }, opts));
      root.animate([{ transform: 'none', filter: 'brightness(1)' }, { transform: 'translateX(' + (rtl ? -14 : 14) + '%) scale(.96)', filter: 'brightness(.55)' }],
        Object.assign({ pseudoElement: '::view-transition-old(root)' }, opts));
    }, function () {});
    tr.finished.then(done, done);
    function done() { root.classList.remove('wiping'); }
  };

  /* a big rose (or bolt) floats up to show it went through */
  window.lxRose = function (kind) {
    buzz([20, 60, 40]);
    if (calm) { return; }
    var d = document.createElement('div');
    d.className = 'bigpop';
    d.innerHTML = kind ? window.icon(kind, 'fill') : '<svg viewBox="0 0 24 24"><path d="M12 13c-3.5 0-6-2.3-6-6V4l3 2 3-3 3 3 3-2v3c0 3.7-2.5 6-6 6z" fill="currentColor"/><path d="M12 13v8M12 18c-1-2-3-3-5-3 0 2 2 4 5 3z" stroke="#34b36b" stroke-width="1.6" fill="#34b36b"/></svg>';
    document.body.appendChild(d);
    setTimeout(function () { d.remove(); }, 1100);
  };

  /* fields turn green as soon as they are right; the send button wakes up when there is text */
  function ok(el) {
    if (el.id === 'em') { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(el.value.trim()); }
    if (el.id === 'pw') { return el.value.length >= 8; }
    if (el.id === 'nm') { return el.value.trim().length >= 2; }
    if (el.id === 'ht') { return +el.value >= 130 && +el.value <= 230; }
    return null;
  }
  document.addEventListener('input', function (e) {
    var el = e.target;
    if (el.id === 'tx') { var s = document.getElementById('sd'); if (s) { s.classList.toggle('ready', !!el.value.trim()); } return; }
    var v = ok(el);
    if (v === null) { return; }
    var box = el.closest('.float') || el;
    if (v && !box.classList.contains('good')) { buzz(12); }
    box.classList.toggle('good', v);
  });

  function tile(ink) {
    var p = [
      '<path d="M30 46s-14-9-14-19a8 8 0 0 1 14-5 8 8 0 0 1 14 5c0 10-14 19-14 19z"/>',
      '<path d="M108 30c-7 0-11-4-11-11V12l6 4 5-6 5 6 6-4v7c0 7-4 11-11 11zM108 30v22M108 45c-2-4-6-6-10-6 0 4 4 8 10 6z"/>',
      '<path d="M174 22h26v10a13 13 0 0 1-26 0zM200 25h4a5 5 0 0 1 0 11h-5M181 8c-3 4 3 5 0 9M191 8c-3 4 3 5 0 9"/>',
      '<path d="M36 96c2 9 13 13 13 24a13 13 0 0 1-26 0c0-6 4-9 4-15 5 2 6 6 6 8 3-4 5-10 3-17z"/>',
      '<path d="M120 104a18 14 0 1 1-8 26l-10 4 4-10a18 14 0 0 1 14-20zM108 118h.1M117 118h.1M126 118h.1"/>',
      '<path d="M162 118l24-36 24 36zM186 82l9 36M172 70a5 5 0 1 0 .1 0"/>',
      '<path d="M28 196v-30l20-5v28M28 196a6 5 0 1 1-12 0 6 5 0 0 1 12 0zM48 189a6 5 0 1 1-12 0 6 5 0 0 1 12 0z"/>',
      '<path d="M92 176h34v26H92zM89 168h40v8H89zM109 168v34M109 168c-14 2-14-16 0 0 14-16 14 2 0 0"/>',
      '<path d="M190 164a18 18 0 1 0 14 30 20 20 0 0 1-14-30zM162 166l2 5 5 2-5 2-2 5-2-5-5-2 5-2z"/>',
      '<path d="M74 70l2 5 5 2-5 2-2 5-2-5-5-2 5-2zM150 46a4 4 0 1 0 .1 0M70 150a3 3 0 1 0 .1 0M146 152l3 3m0-3l-3 3"/>'
    ].join('');
    return 'url("data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="220" height="220" fill="none" stroke="' + ink + '" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">' + p + '</svg>') + '")';
  }
  var css = document.createElement('style');
  css.textContent = [
    'body:has(.chathead)::before{content:"";position:fixed;inset:0;z-index:-1;pointer-events:none;background:' + tile('#8a5a44') + ';opacity:.13}',
    'html[data-theme=dark] body:has(.chathead)::before{background-image:' + tile('#f3d9cc') + ';opacity:.07}',
    '.btn,.chip,.rowbtn,.pcard,.fav,.chatrow,nav button{transition:transform .28s cubic-bezier(.3,1.7,.4,1),background-color .2s,border-color .2s}',
    '.btn:active,.chip:active,.fav:active,.chatrow:active,nav button:active{transform:scale(.92);transition-duration:.07s}',
    '.chip.on{animation:chipon .34s cubic-bezier(.3,1.7,.4,1)}@keyframes chipon{0%{transform:scale(.9)}}',
    '.msgs .bub:last-child{animation:bubin .28s cubic-bezier(.3,1.4,.4,1)}@keyframes bubin{from{transform:translateY(10px) scale(.96);opacity:0}}',
    '#sd{opacity:.55;transform:scale(.9)}#sd.ready{opacity:1;transform:scale(1)}#sd.ready:active{transform:scale(.85)}',
    'input.good,.float.good{border-color:#34b36b!important}',
    '.rosebtn{color:#d6336c!important}.rosetag{position:absolute;top:8px;inset-inline-start:8px;width:32px;height:32px;border-radius:50%;background:#fff;color:#d6336c;display:flex;align-items:center;justify-content:center;z-index:1}',
    '#bo.boosting{border-color:#d9694f;color:#d9694f;opacity:1}#bo[hidden]{display:none}',
    '.holding{transform:scale(.97)}',
    '.bigpop{position:fixed;left:50%;top:50%;width:130px;height:130px;margin:-65px;z-index:50;color:#d6336c;pointer-events:none;animation:bigpop 1.1s cubic-bezier(.2,1.2,.4,1) forwards}.bigpop svg{width:100%;height:100%}',
    '@keyframes bigpop{0%{transform:scale(.3);opacity:0}30%{transform:scale(1.15);opacity:1}60%{transform:scale(1)}100%{transform:translateY(-140px) scale(.9);opacity:0}}',
    'html.wiping::view-transition-old(root),html.wiping::view-transition-new(root){animation:none;mix-blend-mode:normal}',
    'html.wiping::view-transition-group(root){animation-duration:.85s}',
    '@media (prefers-reduced-motion:reduce){.btn,.chip,.msgs .bub:last-child,.chip.on{animation:none;transition:none}}'
  ].join('\n');
  document.head.appendChild(css);
}());
