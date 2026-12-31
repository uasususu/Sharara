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

  /* chat background: fine line icons over a soft coral and pink glow */
  var I={
  heart:'<path d="M19 14c1.5-1.5 3-3.200 3-5.5A5.500 5.500 0 0 0 16.500 3c-1.8 0-3 .5-4.500 2-1.5-1.500-2.700-2-4.500-2A5.500 5.500 0 0 0 2 8.500c0 2.300 1.500 4 3 5.500l7 7z"/>',
  coffee:'<path d="M10 2v2M14 2v2M6 2v2M16 8a1 1 0 0 1 1 1v8a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V9a1 1 0 0 1 1-1h14a4 4 0 1 1 0 8h-1"/>',
  music:'<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
  gift:'<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7M7.500 8a2.500 2.500 0 0 1 0-5C11 3 12 8 12 8s1-5 4.500-5a2.500 2.500 0 0 1 0 5"/>',
  star:'<path d="M12 3l2.800 5.700 6.200.9-4.500 4.400 1.100 6.200L12 17.300l-5.600 2.900 1.100-6.200L3 9.600l6.200-.9z"/>',
  moon:'<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9z"/>',
  camera:'<path d="M14.500 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3z"/><circle cx="12" cy="13" r="3"/>',
  send:'<path d="M22 2L11 13M22 2l-7 20-4-9-9-4z"/>',
  chat:'<path d="M7.900 20A9 9 0 1 0 4 16.100L2 22z"/>',
  pin:'<path d="M20 10c0 5-8 12-8 12s-8-7-8-12a8 8 0 0 1 16 0z"/><circle cx="12" cy="10" r="3"/>',
  book:'<path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2zM22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>',
  plane:'<path d="M17.800 19.200L16 11l3.500-3.500C21 6 21.500 4 21 3c-1-.5-3 0-4.500 1.500L13 8 4.800 6.200c-.5-.1-.9.1-1.100.5l-.3.5c-.2.500-.1 1 .3 1.300L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.500 5.300c.3.400.8.500 1.300.3l.5-.2c.4-.3.6-.7.5-1.200z"/>',
  icecream:'<path d="M7 11l4.100 10.400a1 1 0 0 0 1.800 0L17 11M17 7A5 5 0 0 0 7 7M17 7a2 2 0 0 1 0 4H7a2 2 0 0 1 0-4"/>',
  sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.900 4.900l1.400 1.400M17.700 17.700l1.400 1.400M2 12h2M20 12h2M6.300 17.700l-1.400 1.400M19.100 4.900l-1.400 1.400"/>',
  pizza:'<path d="M15 11h.01M11 15h.01M16 16h.01M2 16l20 6-6-20A20 20 0 0 0 2 16M5.700 17.100a17 17 0 0 1 11.4-11.4"/>',
  spark:'<path d="M12 3l1.9 5.8a2 2 0 0 0 1.3 1.3L21 12l-5.8 1.9a2 2 0 0 0-1.3 1.3L12 21l-1.9-5.800a2 2 0 0 0-1.3-1.300L3 12l5.800-1.900a2 2 0 0 0 1.300-1.300z"/>'};
  var K=Object.keys(I);
  function tile(ink){var k=K,C=6,S=50;let g='';
   for(let r=0;r<6;r++)for(let c=0;c<C;c++){const n=k[(r*7+c*3+Math.floor(c/2))%k.length],x=c*S+(r%2?S/2:0)+((r*13+c*7)%9)-4,y=r*S+((c*11+r*5)%11)-5,a=((r*37+c*53)%60)-30,z=(c+r)%3?0.92:0.78;
    for(const dx of [0,-300])for(const dy of [0,-300,300])g+=`<g transform="translate(${x+25+dx} ${y+25+dy}) rotate(${a}) scale(${z}) translate(-12 -12)">${I[n]}</g>`;
    g+=`<circle cx="${(x+50)%300}" cy="${(y+48+300)%300}" r="1.3"/>`;}
   return 'url("data:image/svg+xml,'+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="300" height="300" fill="none" stroke="${ink}" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round">${g}</svg>`)+'")'}
  var css = document.createElement('style');
  css.textContent = [
    'body:has(.chathead)::before{content:"";position:fixed;inset:0;z-index:-1;pointer-events:none;background:' + tile('#8a5a44') + ';opacity:.17}',
    'html[data-theme=dark] body:has(.chathead)::before{background-image:' + tile('#f3d9cc') + ';opacity:.075}',
    'body:has(.chathead)::after{content:"";position:fixed;inset:0;z-index:-1;pointer-events:none;background:radial-gradient(90% 55% at 100% 8%,rgba(217,105,79,.22),transparent 70%),radial-gradient(90% 55% at 0% 92%,rgba(196,90,150,.17),transparent 70%)}',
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
