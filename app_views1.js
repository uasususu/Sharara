'use strict';
VIEWS.auth = function () {
  var creating = false, C = window.CONFIG;
  var links = [['TERMS_URL', 'terms'], ['PRIVACY_URL', 'privacy']].filter(function (x) { return C[x[0]]; })
    .map(function (x) { return '<button type="button" data-l="' + x[0] + '">' + esc(t(x[1])) + '</button>'; }).join(' &amp; ');
  page('<div class="auth"><img class="logo" src="icon.svg" alt="">' + art('hero') + '<h1>' + esc(t('tagline')) + '</h1><p class="muted" style="margin:0 auto 26px;max-width:290px">' + esc(t('sub')) + '</p>' +
    '<div class="float"><label for="em">' + esc(t('email')) + '</label><input type="email" id="em" autocomplete="email" placeholder="you@example.com"></div>' +
    '<div class="float" style="margin-top:10px"><label for="pw">' + esc(t('password')) + '</label><input type="password" id="pw" autocomplete="current-password" placeholder="••••••••"></div>' +
    '<button class="btn wide" id="go">' + esc(t('login')) + '</button><button class="btn link wide" id="sw">' + esc(t('newhere')) + '</button>' +
    '<p class="fine">' + esc(t('agree')) + ' ' + links + '</p><p><button class="chip" id="ln">' + esc(t('language')) + '</button></p></div>');
  on('[data-l]', function (b) { location.href = C[b.getAttribute('data-l')]; });
  on('#ln', function () { setLang(lang === 'ar' ? 'en' : 'ar'); go('auth'); });
  on('#sw', function () {
    creating = !creating;
    $('#go').textContent = t(creating ? 'signup' : 'login');
    $('#sw').textContent = t(creating ? 'haveacc' : 'newhere');
    $('#pw').autocomplete = creating ? 'new-password' : 'current-password';
  });
  async function submit() {
    var email = $('#em').value.trim(), pw = $('#pw').value, b = $('#go');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { lxShake($('#em').parentNode); return; }
    if (!pw || (creating && pw.length < 8)) { lxShake($('#pw').parentNode); toast(t('shortpw')); return; }
    b.disabled = true;
    var r;
    try { r = await (creating ? api.signup(email, pw) : api.login(email, pw)); }
    catch (e) {
      var m = String(e && e.message);
      if (/invalid login/i.test(m)) { lxShake([$('#em').parentNode, $('#pw').parentNode]); }
      toast(/invalid login/i.test(m) ? t('badlogin') : /already registered/i.test(m) ? t('taken') : t('error') + ' (' + m + ')');
      b.disabled = false; return;
    }
    if (!r.session) { b.disabled = false; toast(t('confirmon')); return; }
    boot();
  }
  on('#go', submit);
  $('#pw').addEventListener('keydown', function (e) { if (e.key === 'Enter') { submit(); } });
};

function field(id, label, value, type) { return '<label for="' + id + '">' + esc(t(label)) + '</label><input id="' + id + '" type="' + (type || 'text') + '" value="' + esc(value) + '" maxlength="120">'; }
function choice(id, opts, selected) {
  return '<div class="row" id="' + id + '">' + opts.map(function (o) { return '<button type="button" class="chip' + (o[0] === selected ? ' on' : '') + '" data-v="' + o[0] + '">' + esc(t(o[1])) + '</button>'; }).join('') + '</div>';
}
function bindChoice(id, root) { on('#' + id + ' .chip', function (c) { $$('#' + id + ' .chip', root).forEach(function (x) { x.classList.toggle('on', x === c); }); }, root); }
function chosen(id) { var c = $('#' + id + ' .chip.on'); return c ? c.getAttribute('data-v') : null; }
function seekingKey(list) { return !list || list.length > 1 ? 'all' : list[0]; }
function seekingList(k) { return k === 'all' ? window.CONFIG.GENDERS.slice() : [k]; }
var SEEK = [['woman', 'women'], ['man', 'men'], ['all', 'everyone']];
var RELIGIONS = [['muslim', 'rel_muslim'], ['christian', 'rel_christian'], ['other', 'rel_other']];
var SAME_FAITH = [['same', 'samefaith'], ['any', 'anyfaith']];
function factTags(p) {
  return (p.religion ? '<span class="chip">' + esc(t('rel_' + p.religion)) + '</span>' : '') + (p.height_cm ? '<span class="chip"><bdi>' + esc(p.height_cm) + ' ' + esc(t('cm')) + '</bdi></span>' : '');
}

/* sign-up and edit share one form */
VIEWS.setup = function () {
  var m = state.me || {};
  var max = new Date(); max.setFullYear(max.getFullYear() - 18);
  var picked = (m.interests || []).filter(function (k) { return INTERESTS.indexOf(k) >= 0; });
  page((state.me ? '<button class="plain" id="bk" aria-label="back">' + icon('back') + '</button>' : '') + (state.me ? '' : art('hello')) + '<h1>' + esc(t('about')) + '</h1>' + field('nm', 'name', m.name).replace('maxlength="120"', 'maxlength="40"') + field('bd', 'birth', m.birthdate, 'date') + cityField('ct', 'city', m.city) +
    '<label>' + esc(t('gender')) + '</label>' + choice('gn', window.CONFIG.GENDERS.map(function (g) { return [g, g]; }), m.gender) +
    '<label>' + esc(t('seeking')) + '</label>' + choice('sk', SEEK, m.interested_in ? seekingKey(m.interested_in) : null) +
    '<label>' + esc(t('religion')) + '</label>' + choice('rl', RELIGIONS, m.religion) +
    '<label>' + esc(t('showme')) + '</label>' + choice('sr', SAME_FAITH, m.same_religion === false ? 'any' : 'same') +
    '<label for="ht">' + esc(t('height')) + '</label><input id="ht" type="number" inputmode="numeric" min="130" max="230" placeholder="170" value="' + esc(m.height_cm || '') + '">' +
    '<label for="bi">' + esc(t('bio')) + '</label><textarea id="bi" rows="3" maxlength="300">' + esc(m.bio) + '</textarea><small class="count" id="bic">' + String(m.bio || '').length + '/300</small>' +
    '<label for="wk">' + esc(t('workL')) + '</label><input id="wk" maxlength="60" dir="auto" placeholder="' + esc(t('workph')) + '" value="' + esc(m.work || '') + '">' +
    '<label for="sy">' + esc(t('studyL')) + '</label><input id="sy" maxlength="60" dir="auto" placeholder="' + esc(t('studyph')) + '" value="' + esc(m.study || '') + '">' +
    '<small class="muted">' + esc(t('workhint')) + '</small>' +
    '<label>' + esc(t('pick5')) + '</label><div class="picks" id="it">' + INTERESTS.map(function (k) { return '<button type="button" class="chip itag' + (picked.indexOf(k) >= 0 ? ' on' : '') + '" data-k="' + k + '" aria-pressed="' + (picked.indexOf(k) >= 0) + '">' + interestIcon(k) + esc(interestName(k)) + '</button>'; }).join('') + '</div>' +
    '<button class="btn wide" id="sv">' + esc(t('continue')) + '</button>' + (state.me ? '' : '<button class="btn link wide" id="so">' + esc(t('logout')) + '</button>'));
  on('#so', async function () { await guard(api.logout); state.user = null; go('auth'); });
  $('#bd').max = max.toISOString().slice(0, 10);
  $('#bd').min = (new Date().getFullYear() - 100) + '-01-01';
  bindChoice('gn'); bindChoice('sk'); bindChoice('rl'); bindChoice('sr');
  if (state.me) { $('#bd').disabled = true; }
  on('#bk', function () { go('profile'); });
  on('#it [data-k]', function (c) {
    var k = c.getAttribute('data-k'), i = picked.indexOf(k);
    if (i >= 0) { picked.splice(i, 1); } else if (picked.length >= 5) { lxShake(c); toast(t('max5')); return; } else { picked.push(k); }
    c.classList.toggle('on', i < 0);
    c.setAttribute('aria-pressed', i < 0);
  });
  $('#bi').addEventListener('input', function () { $('#bic').textContent = this.value.length + '/300'; });
  on('#sv', async function (b) {
    var d = { name: $('#nm').value.trim(), birthdate: $('#bd').value, city: $('#ct').value, bio: $('#bi').value.trim(), work: $('#wk').value.trim() || null, study: $('#sy').value.trim() || null,
      interests: picked.slice(), gender: chosen('gn'), religion: chosen('rl'), same_religion: chosen('sr') === 'same',
      height_cm: $('#ht').value ? Number($('#ht').value) : null };
    var sk = chosen('sk');
    var bad = [];
    if (d.name.length < 2) { bad.push('#nm'); }
    if (!d.birthdate) { bad.push('#bd'); }
    if (!d.city) { bad.push('#ct'); }
    if (!d.gender) { bad.push('#gn'); }
    if (!sk) { bad.push('#sk'); }
    if (!d.religion) { bad.push('#rl'); }
    if (d.height_cm !== null && !(d.height_cm >= 130 && d.height_cm <= 230 && d.height_cm % 1 === 0)) { bad.push('#ht'); }
    var LINK = /@|https?:|www\.|\.(com|net|org|me)([^a-z]|$)|[0-9]{7,}/i;
    var links = [['#wk', d.work], ['#sy', d.study]].filter(function (x) { return LINK.test(x[1] || ''); }).map(function (x) { return x[0]; });
    if (bad.length) { lxShake(bad); toast(t('fill')); return; }
    if (links.length) { lxShake(links); toast(t('nolinks')); return; }
    if (ageFrom(d.birthdate) < 18) { lxShake('#bd'); toast(t('underage')); return; }
    if (!state.me && !(ageFrom(d.birthdate) <= 100)) { lxShake('#bd'); toast(t('badyear')); return; }
    d.interested_in = seekingList(sk);
    b.disabled = true;
    var ok = await guard(async function () {
      await api.saveMe(d); forget();
      state.me = await api.me();
    });
    if (ok) { go('profile'); toast(t('saved')); } else { b.disabled = false; }
  });
};

var ROSE = '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 13c-3.5 0-6-2.3-6-6V4l3 2 3-3 3 3 3-2v3c0 3.7-2.5 6-6 6zM12 13v8M12 18c-1-2-3-3-5-3 0 2 2 4 5 3zM9 9c1 1.5 5 1.5 6-1"/></svg>';
function card(p) {
  var sub = esc(cityName(p.city)) + (p.distance_km != null ? ' • <bdi>' + Math.max(1, Math.round(p.distance_km)) + ' ' + esc(t('km')) + '</bdi>' : '');
  return '<div class="tile"><button type="button" class="pcard" data-p="' + esc(p.id) + '">' + (p.thumb_url ? '<img loading="lazy" alt="" src="' + esc(p.thumb_url) + '">' : NOPHOTO) +
    '<span class="info"><b>' + esc(p.name) + ', ' + esc(p.age) + (p.is_verified ? badge() : '') + '</b>' + (p.is_online ? '<i class="live"></i>' : '') + sub + '</span></button>' +
    '<button type="button" class="fav heart" data-f="' + esc(p.id) + '" aria-label="' + esc(t('like')) + '">' + icon('heart') + '</button></div>';
}
function bindCards(root, rows) {
  var find = function (id) { return rows.filter(function (p) { return p.id === id; })[0]; };
  on('[data-p]', function (el) { openPerson(find(el.getAttribute('data-p'))); }, root);
  on('[data-f]', async function (b) {
    var p = find(b.getAttribute('data-f'));
    b.disabled = true; b.innerHTML = icon('heart', 'fill'); lxHeartBurst(b);
    var seq = state.nav, el = b.closest('.tile') || b.parentNode;
    /* the card leaves straight away; it comes back only if the server refuses */
    setTimeout(function () { if (seq === state.nav) { el.style.display = 'none'; } }, 450);
    var r = await guard(function () { return api.like(p.id, 'like'); });
    if (r === null) { seq = -1; el.style.display = ''; b.disabled = false; b.innerHTML = icon('heart'); return; }
    Object.keys(cache).forEach(function (k) { if (k.indexOf('feed:') === 0) { cache[k] = cache[k].filter(function (x) { return x.id !== p.id; }); } });
    /* redraw first (only if nothing is left), or it would wipe the match screen */
    if (seq === state.nav) { el.remove(); if (!$('.tile', root)) { go('discover'); } }
    if (typeof r === 'string') { delete cache.matches; showMatch(r, p); }
  }, root);
}
function askedLocation() { try { return localStorage.getItem('loc:' + state.user.id) !== null; } catch (e) { return true; } }
function filters() {
  var m = state.me;
  return { interested_in: m.interested_in, same_religion: !!m.same_religion, min_age: Math.max(18, m.min_age || 18), max_age: m.max_age || 50, max_distance_km: m.max_distance_km || 50, min_height: m.min_height || null, max_height: m.max_height || null };
}

VIEWS.discover = function () {
  page('<div class="spread"><h1>' + esc(t('discover')) + '</h1><div class="row" style="align-items:center;margin-bottom:12px"><button class="btn round" id="fl" style="width:36px;height:36px" aria-label="' + esc(t('filters')) + '">' + icon('sliders') + '</button>' +
    '<button class="plain" id="ac" aria-label="' + esc(t('activity')) + '">' + icon('heart') + '</button></div></div>' +
    '<div class="search">' + icon('search') + '<input id="q" type="search" placeholder="' + esc(t('search')) + '" value="' + esc(state.search) + '"></div>' +
    '<div class="chips">' + ['foryou', 'recent', 'picks'].map(function (c) { return '<button class="chip' + (state.chip === c ? ' on' : '') + '" data-c="' + c + '">' + esc(t(c)) + '</button>'; }).join('') + '</div>' +
    (locationOn() || askedLocation() ? '' : '<div class="card spread" id="locask"><span class="grow">' + esc(t('locask')) + '</span><button class="chip" id="locyes">' + esc(t('turnon')) + '</button><button class="plain" id="locno" aria-label="close">' + icon('x', 'sm') + '</button></div>') +
    '<div id="list">' + skeletonHtml(2) + '</div>', 'discover');
  var seq = state.nav, rows = [], asked = 0, wait = null;
  var FEED = { foryou: 'for_you', recent: 'recent', picks: 'top_picks' };
  function paint() {
    var out = rows.filter(function (p) { return !state.verifiedOnly || p.is_verified; });
    var l = $('#list'), filtered = rows.length || state.search;
    l.innerHTML = out.length ? '<div class="grid">' + out.map(card).join('') + '</div>' : emptyArt('search', esc(t(filtered ? 'nofit' : 'empty'))) + (filtered ? '' : '<button class="btn hot wide" id="inv">' + esc(t('invite')) + '</button>');
    bindCards(l, out);
    on('#inv', invite, l);
  }
  function load() {
    var mine = ++asked;
    var feed = FEED[state.chip], q = searchKey(state.search);
    guard(function () { return fresh('feed:' + feed + ':' + q, function () { return api.discover(feed, q); }, function (got) {
      if (seq !== state.nav || mine !== asked) { return; }
      rows = got;
      paint();
    }); });
  }
  load();
  guard(async function () {
    var acts = await api.activity();
    if (seq === state.nav && acts.some(function (n) { return !n.read_at; })) { $('#ac').insertAdjacentHTML('beforeend', '<i class="dot"></i>'); }
  });
  $('#q').addEventListener('input', function () { state.search = this.value; clearTimeout(wait); wait = setTimeout(load, 350); });
  on('[data-c]', function (c) { state.chip = c.getAttribute('data-c'); $$('[data-c]').forEach(function (x) { x.classList.toggle('on', x === c); }); load(); });
  on('#fl', openFilters);
  on('#locyes', async function () { setLocationFlag('0'); if (await locationStart()) { go('discover'); } });
  on('#locno', function () { setLocationFlag('0'); $('#locask').remove(); });
  on('#ac', function () {
    guard(async function () {
      var list = await api.activity();
      api.seenActivity().catch(function () {});
      $$('#ac .dot').forEach(function (x) { x.remove(); });
      /* no faces here on purpose: showing who liked you would give away the paid feature */
      var s = sheet('<div class="spread"><h2>' + esc(t('activity')) + '</h2>' + closeBtn() + '</div>' + (list.length ? list.map(function (n) {
        return '<div class="act"><span class="who">' + icon(n.type === 'message' ? 'chat' : 'heart', 'fill') + '</span><div style="flex:1">' + esc(t('n_' + n.type)) + '<div class="muted">' + esc(ago(n.created_at)) + '</div></div>' + (n.read_at ? '' : '<i class="live" style="background:var(--accent2)"></i>') + '</div>';
      }).join('') : emptyArt('bell', esc(t('noactivity')))) + '<button class="btn wide" id="see">' + esc(t('seeliked')) + '</button>');
      on('#see', function () { go('likes'); }, s);
    });
  });
};
async function invite() {
  var url = location.origin + location.pathname;
  try {
    if (navigator.share) { await navigator.share({ title: window.CONFIG.APP_NAME, text: t('invitetext'), url: url }); }
    else { await navigator.clipboard.writeText(url); toast(t('copied')); }
  } catch (e) { /* share sheet closed */ }
}
/* the database stores English words, so translate an Arabic search for a city or interest */
function searchKey(text) {
  var s = text.trim().toLowerCase();
  if (!s || lang !== 'ar') { return s; }
  var hit = INTERESTS.concat(CITIES).filter(function (k) { return (INTERESTS.indexOf(k) >= 0 ? interestName(k) : cityName(k)).indexOf(s) >= 0; })[0];
  return hit || s;
}
function ago(d) {
  var m = Math.max(1, Math.round((Date.now() - new Date(d).getTime()) / 60000));
  var f = new Intl.RelativeTimeFormat(lang, { numeric: 'always', style: 'short' });
  return m < 60 ? f.format(-m, 'minute') : m < 1440 ? f.format(-Math.round(m / 60), 'hour') : f.format(-Math.round(m / 1440), 'day');
}

function openFilters() {
  var f = filters(), on1 = state.verifiedOnly;
  function r(id, val, min, max, label) { return '<input type="range" id="' + id + '" aria-label="' + esc(t(label)) + '" min="' + min + '" max="' + max + '" value="' + val + '">'; }
  var hi = Math.max(60, f.max_age);
  var s = sheet('<div class="spread"><h2>' + esc(t('filters')) + '</h2>' + closeBtn() + '</div>' +
    '<div class="card"><label style="margin-top:0">' + esc(t('seeking')) + '</label>' + choice('fs', SEEK, seekingKey(f.interested_in)).replace('class="row"', 'class="seg"') + '</div>' +
    '<div class="card"><div class="spread"><b>' + esc(t('agerange')) + '</b><bdi class="tag" id="agv"></bdi></div><div class="dual"><span class="track"></span><span class="on" id="fillbar"></span>' + r('a1', f.min_age, 18, hi, 'agemin') + r('a2', f.max_age, 18, hi, 'agemax') + '</div></div>' +
    '<div class="card"><div class="spread"><b>' + esc(t('heightf')) + '</b><bdi class="tag" id="htv"></bdi></div><div class="dual"><span class="track"></span><span class="on" id="hfill"></span>' + r('h1', f.min_height || 130, 130, 230, 'height') + r('h2', f.max_height || 230, 130, 230, 'height') + '</div></div>' +
    (locationOn() ? '<div class="card"><div class="spread"><b>' + esc(t('distance')) + '</b><bdi class="tag" id="dsv"></bdi></div><input type="range" class="one" id="ds" aria-label="' + esc(t('distance')) + '" min="5" max="500" step="5" value="' + f.max_distance_km + '"></div>' : '') +
    '<button type="button" class="card rowbtn" id="sf2" role="switch" aria-checked="' + f.same_religion + '" style="border:1px solid var(--border)"><span class="grow"><b>' + esc(t('samefaith')) + '</b></span><span class="sw"></span></button>' +
    '<button type="button" class="card rowbtn" id="vo" role="switch" aria-checked="' + on1 + '" style="border:1px solid var(--border)"><span class="grow"><b>' + esc(t('verifiedonly')) + '</b></span><span class="sw"></span></button>' +
    '<button class="btn wide" id="ap">' + esc(t('apply')) + '</button>');
  bindChoice('fs', s);
  function paint() {
    var a = Number($('#a1', s).value), b = Number($('#a2', s).value), lo = Math.min(a, b), up = Math.max(a, b);
    $('#agv', s).textContent = lo + ' – ' + up;
    $('#fillbar', s).style.left = ((lo - 18) / (hi - 18) * 100) + '%';
    $('#fillbar', s).style.right = (100 - (up - 18) / (hi - 18) * 100) + '%';
  }
  function tall() {
    var a = Number($('#h1', s).value), b = Number($('#h2', s).value), lo = Math.min(a, b), up = Math.max(a, b);
    $('#htv', s).textContent = lo === 130 && up === 230 ? t('anyheight') : lo + ' – ' + up + ' ' + t('cm');
    $('#hfill', s).style.left = (lo - 130) + '%';
    $('#hfill', s).style.right = (230 - up) + '%';
  }
  [$('#a1', s), $('#a2', s)].forEach(function (x) { x.addEventListener('input', paint); });
  [$('#h1', s), $('#h2', s)].forEach(function (x) { x.addEventListener('input', tall); });
  tall();
  function far() { var x = $('#ds', s); $('#dsv', s).textContent = x.value + ' ' + t('km'); x.style.setProperty('--p', (x.value - 5) / 495 * 100 + '%'); }
  if ($('#ds', s)) { $('#ds', s).addEventListener('input', far); far(); }
  paint();
  on('#sf2', function (b) { b.setAttribute('aria-checked', b.getAttribute('aria-checked') !== 'true'); }, s);
  on('#vo', function (b) { b.setAttribute('aria-checked', b.getAttribute('aria-checked') !== 'true'); }, s);
  on('#ap', async function () {
    var a = Number($('#a1', s).value), b = Number($('#a2', s).value);
    var h1 = Number($('#h1', s).value), h2 = Number($('#h2', s).value), hl = Math.min(h1, h2), hu = Math.max(h1, h2);
    var nf = { min_height: hl > 130 ? hl : null, max_height: hu < 230 ? hu : null, same_religion: $('#sf2', s).getAttribute('aria-checked') === 'true', interested_in: seekingList(chosen('fs')), min_age: Math.min(a, b), max_age: Math.max(a, b), max_distance_km: $('#ds', s) ? Number($('#ds', s).value) : f.max_distance_km };
    state.verifiedOnly = $('#vo', s).getAttribute('aria-checked') === 'true';
    if (await guard(function () { return api.saveFilters(nf); })) { Object.assign(state.me, nf); forget(); go('discover'); }
  }, s);
}

var REPORT_KINDS = ['fake', 'harassment', 'scam', 'nude', 'underage', 'other'];
function safetyButtons(p, after) {
  return { html: '<div class="row" style="margin-top:14px;justify-content:center"><button class="chip" data-rep>' + esc(t('report')) + '</button><button class="chip" data-blk>' + esc(t('block')) + '</button></div><div data-repbox></div>',
    bind: function (s) {
      lxHold($('[data-blk]', s), async function () { if (await guard(function () { return api.block(p.id); })) { forget(); toast(t('blocked')); s.remove(); after(); } });
      on('[data-rep]', function () {
        var box = $('[data-repbox]', s);
        var kind = '';
        box.innerHTML = '<label>' + esc(t('reason')) + '</label><div class="row" style="flex-wrap:wrap">' +
          REPORT_KINDS.map(function (k) { return '<button type="button" class="chip" data-k="' + k + '">' + esc(t('rk_' + k)) + '</button>'; }).join('') +
          '</div><textarea rows="3" maxlength="500" placeholder="' + esc(t('moredetail')) + '"></textarea><button type="button" class="btn wide" data-send>' + esc(t('report')) + '</button>';
        on('[data-k]', function (c) { kind = c.getAttribute('data-k'); $$('[data-k]', box).forEach(function (x) { x.classList.toggle('on', x === c); }); }, box);
        on('[data-send]', async function () {
          var v = $('textarea', box).value.trim();
          if (!kind) { lxShake($('.row', box)); return; }
          if (kind === 'other' && v.length < 5) { lxShake($('textarea', box)); return; }
          if (await guard(function () { return api.report(p.id, v || window.I18N.en['rk_' + kind], kind); })) { box.innerHTML = ''; toast(t('reported')); }
        }, box);
      }, s);
    } };
}

/* one shared player; it stops as soon as what started it leaves the screen */
var songAudio = null, songOwner = null;
function stopSong() {
  if (songAudio) { songAudio.pause(); }
  if (songOwner) { songOwner.classList.remove('playing'); songOwner = null; }
}
function playSong(url, owner) {
  var again = songOwner === owner;
  stopSong();
  if (again) { return; }
  if (!songAudio) {
    songAudio = new Audio();
    songAudio.addEventListener('ended', stopSong);
    /* never more than 30 seconds, even if Apple sends a longer clip */
    songAudio.addEventListener('timeupdate', function () { if (songOwner && (songAudio.currentTime >= 30 || !songOwner.isConnected)) { stopSong(); } });
    document.addEventListener('visibilitychange', function () { if (document.hidden) { stopSong(); } });
  }
  songOwner = owner;
  owner.classList.add('playing');
  songAudio.src = url;
  songAudio.play().catch(function () { stopSong(); toast(t('songwait')); });
}
var XBADGE = '<i class="xbadge" aria-label="explicit">E</i>';
function appleLine(url) {
  return '<div class="apple"><a href="' + esc(url) + '" target="_blank" rel="noopener"><img src="apple-music-badge.svg" alt="Listen on Apple Music" height="40"></a><small>provided courtesy of iTunes</small></div>';
}
function songCard(s) {
  return '<div class="songcard"><small>' + esc(t('mysong')) + '</small><div class="songrow"><button type="button" class="vinyl" aria-label="' + esc(t('playsong')) + '"><img alt="" src="' + esc(s.art) + '"></button>' +
    '<div class="songtext"><div class="mq" dir="auto"><span><b>' + esc(s.t) + '</b><b aria-hidden="true">' + esc(s.t) + '</b></span></div><div class="artist">' + (s.x ? XBADGE : '') + '<bdi>' + esc(s.a) + '</bdi></div></div>' +
    '<div class="eq" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i></div></div>' + appleLine(s.url) + '</div>';
}
function bindSong(box, s) {
  var card = $('.songcard', box), mq = $('.mq', box);
  if (mq.firstChild.firstChild.offsetWidth > mq.clientWidth) { mq.classList.add('long'); }
  on('.vinyl', function () { playSong(s.preview, card); }, box);
}
function songSheet(done) {
  var s = sheet('<div class="spread"><h2>' + esc(t('picksong')) + '</h2>' + closeBtn() + '</div><input id="sq" type="search" maxlength="60" dir="auto" autocomplete="off" placeholder="' + esc(t('searchsong')) + '"><div class="songlist" id="sl"></div><button type="button" class="btn hot wide" id="su" disabled>' + esc(t('usesong')) + '</button><div id="sa"><div class="apple"><small>provided courtesy of iTunes</small></div></div>');
  var timer = null, asked = 0, found = [], picked = null;
  function note(text, pic) { $('#sl', s).innerHTML = (pic ? art(pic) : '') + '<p class="muted" style="text-align:center">' + esc(text) + '</p>'; }
  function list(groups) {
    found = []; picked = null; $('#su', s).disabled = true; $('#sa', s).innerHTML = '<div class="apple"><small>provided courtesy of iTunes</small></div>';
    $('#sl', s).innerHTML = groups.map(function (g) {
      return (g[0] ? '<h4 class="songhead">' + esc(t(g[0])) + '</h4>' : '') + g[1].map(function (x) { var i = found.push(x) - 1; return '<button type="button" class="songopt" data-i="' + i + '"><img alt="" src="' + esc(x.art) + '"><span class="songtext"><b dir="auto">' + esc(x.t) + '</b><span class="artist">' + (x.x ? XBADGE : '') + '<bdi>' + esc(x.a) + '</bdi></span></span><span class="eq" aria-hidden="true"><i></i><i></i><i></i><i></i></span></button>'; }).join('');
    }).join('');
    on('.songopt', function (b) {
      picked = found[Number(b.getAttribute('data-i'))];
      $$('.songopt', s).forEach(function (o) { o.classList.toggle('on', o === b); });
      $('#su', s).disabled = false;
      $('#sa', s).innerHTML = appleLine(picked.url);
      playSong(picked.preview, b);
    }, s);
  }
  /* shown while the box is empty; either source may fail without hiding the other */
  var ideas = Promise.all([api.suggestedSongs().catch(function () { return []; }), api.trendingSongs().catch(function () { return []; })]).then(function (r) {
    var seen = {};
    return [['sg_foryou', r[0].filter(function (x) { return x.kind === 'foryou'; }).map(function (x) { return x.song; })],
      ['sg_popular', r[0].filter(function (x) { return x.kind === 'popular'; }).map(function (x) { return x.song; })],
      ['sg_trending', r[1]]].map(function (g) { return [g[0], g[1].filter(function (x) { if (seen[x.url]) { return false; } seen[x.url] = 1; return true; }).slice(0, 10)]; }).filter(function (g) { return g[1].length; });
  });
  function showIdeas(n) { ideas.then(function (g) { if (n === asked && s.isConnected) { stopSong(); list(g); } }); }
  function search() {
    var term = $('#sq', s).value.trim(), n = ++asked;
    if (term.length < 2) { showIdeas(n); return; }
    api.searchSongs(term).then(function (rows) {
      if (n !== asked) { return; }
      stopSong();
      if (!rows.length) { picked = null; $('#su', s).disabled = true; note(t('nosongs'), 'nosongs'); return; }
      list([['', rows]]);
    }).catch(function () { if (n === asked) { note(t('songwait')); } });
  }
  showIdeas(asked);
  /* search only once typing pauses: Apple limits how often one connection may ask */
  $('#sq', s).addEventListener('input', function () { clearTimeout(timer); timer = setTimeout(search, 800); });
  s.addEventListener('click', function (e) { if (e.target === s || e.target.closest('[data-close]')) { stopSong(); clearTimeout(timer); asked++; } });
  on('#su', async function (b) {
    if (!picked) { return; }
    b.disabled = true;
    if (await guard(function () { return api.setSong(picked); })) { stopSong(); s.remove(); done(picked); } else { b.disabled = false; }
  }, s);
}

function openPerson(p, sent) {
  var safe = safetyButtons(p, function () { go(sent ? 'likes' : 'discover'); });
  var TAB = '<svg viewBox="0 0 46 136" aria-hidden="true"><path d="M46 0C46 34 2 36 2 68s44 34 44 68z"/></svg>';
  var where = esc(cityName(p.city)) + (p.distance_km != null ? ' • <bdi>' + Math.max(1, Math.round(p.distance_km)) + ' ' + esc(t('km')) + '</bdi>' : '');
  var s = sheet('<div class="pv"><div data-ph><div class="skel pvskel"></div></div>' +
    '<button type="button" class="pvclose" data-close aria-label="close">' + icon('back') + '</button>' +
    '<button type="button" class="pvtab left" data-a="pass" aria-label="' + esc(t('pass')) + '">' + TAB + '<span>' + icon('x') + '</span></button>' +
    '<button type="button" class="pvtab right heart" data-a="like" aria-label="' + esc(t('like')) + '">' + TAB + '<span>' + icon('heart', 'fill') + '</span></button>' +
    '<div class="pvinfo">' + (p.distance_km != null && p.distance_km <= 10 ? '<span class="pvnear">' + esc(t('nearby')) + '</span>' : '') +
    '<h2><span>' + esc(p.name) + ', ' + esc(p.age) + '</span>' + (p.is_verified ? badge() : '') + '</h2>' +
    '<div class="pvwhere">' + icon('pin') + '<span>' + where + '</span></div><div data-ws></div><div class="pvchips"><span data-facts></span><span data-int></span></div></div></div>' +
    '<div class="pvmore"><div data-song></div><p data-bio></p><div data-pr></div><div data-more></div>' +
    '<button type="button" class="btn ghost wide notebtn" data-note>' + icon('chat') + esc(t('addnote')) + '</button>' +
    '<button type="button" class="btn ghost rosebtn wide" data-rose>' + ROSE + esc(t('roseL')) + '</button>' + safe.html + '</div>');
  $('.sheet', s).classList.add('profile');
  /* already liked: look, report or block, nothing to send again */
  if (sent) { $$('[data-a],[data-note],[data-rose]', s).forEach(function (x) { x.remove(); }); }
  safe.bind(s);
  /* a rose is limited, so it takes a press-and-hold */
  if (!sent) { lxHold($('[data-rose]', s), function () {
    var b = $('[data-rose]', s);
    b.disabled = true;
    guard(async function () {
      var x = await api.extras();
      if (!x.roses) { b.disabled = false; lxShake(b); toast(t('noroses')); return; }
      var r = await api.like(p.id, 'rose');
      forget();
      lxRose();
      setTimeout(function () { go('discover'); if (typeof r === 'string') { showMatch(r, p); } else { toast(t('rosesent')); } }, 700);
    }).then(function (ok) { if (!ok) { b.disabled = false; } });
  }); }
  /* a like can carry a note about one photo or answer; it opens the chat if they like back */
  function writeNote(target) {
    var n = sheet('<div class="spread"><h2>' + esc(t('addnote')) + '</h2>' + closeBtn() + '</div><p class="muted">' + esc(t('notehint', { n: p.name })) + '</p><textarea id="nt" maxlength="200" rows="3" dir="auto"></textarea><button type="button" class="btn hot wide" id="ns">' + esc(t('sendlike')) + '</button>');
    on('#ns', async function (b) {
      var v = $('#nt', n).value.trim();
      if (!v) { lxShake($('#nt', n)); return; }
      b.disabled = true;
      var r = await guard(function () { return api.like(p.id, 'like', Object.assign({ comment: v }, target)); });
      if (r === null) { b.disabled = false; return; }
      forget();
      go('discover');
      if (typeof r === 'string') { showMatch(r, p); } else { toast(t('notesent')); }
    }, n);
  }
  on('[data-note]', function () { writeNote({}); }, s);
  guard(async function () {
    var d = await api.person(p.id);
    p.interests = d.profile.interests || [];
    var pics = d.photos.map(function (x) { return '<img class="hero" loading="lazy" alt="" src="' + esc(x.url) + '">'; });
    $('[data-ph]', s).innerHTML = pics[0] || art('hello');
    var BUB = sent ? '' : '<button type="button" class="notetag" aria-label="' + esc(t('addnote')) + '">' + icon('chat') + '</button>';
    $('[data-more]', s).innerHTML = d.photos.slice(1).map(function (x, i) { return '<div class="shot" data-phid="' + esc(x.id) + '">' + pics[i + 1] + BUB + '</div>'; }).join('');
    $('[data-bio]', s).textContent = d.profile.bio || '';
    if (d.profile.song) { $('[data-song]', s).innerHTML = songCard(d.profile.song); bindSong($('[data-song]', s), d.profile.song); }
    $('[data-ws]', s).innerHTML = ['work', 'study'].map(function (k) { return d.profile[k] ? '<div class="pvwhere">' + icon(k) + '<span><bdi>' + esc(d.profile[k]) + '</bdi></span></div>' : ''; }).join('');
    $('[data-facts]', s).innerHTML = factTags(d.profile);
    $('[data-int]', s).innerHTML = interestTags(p.interests);
    $('[data-pr]', s).innerHTML = (d.prompts || []).map(promptHtml).join('');
    $$('[data-pr] [data-prid]', s).forEach(function (c) { c.insertAdjacentHTML('beforeend', BUB); });
    on('.shot .notetag', function (b) { writeNote({ photo_id: b.parentNode.getAttribute('data-phid') }); }, s);
    on('.prompt .notetag', function (b) { writeNote({ prompt_id: b.parentNode.getAttribute('data-prid') }); }, s);
  });
  on('[data-a]', async function (b) {
    var a = b.getAttribute('data-a');
    b.disabled = true;
    if (a === 'like') { lxHeartBurst(b); }
    var r = await guard(function () { return a === 'pass' ? api.pass(p.id) : api.like(p.id, a); });
    if (r === null) { b.disabled = false; return; }
    forget();
    setTimeout(function () {
      go('discover');
      if (a !== 'pass' && typeof r === 'string') { showMatch(r, p); }
    }, a === 'like' ? 450 : 0);
  }, s);
}

function showMatch(id, p) {
  var d = document.createElement('div');
  d.className = 'match';
  var about = (p.interests || [])[0];
  d.innerHTML = '<h1>' + esc(t('match')) + '</h1><div>' + esc(t('both', { n: p.name })) + '</div><div class="pair"><img alt="" src="' + esc(state.me.thumb_url || 'icon.svg') + '"><img alt="" src="' + esc(p.thumb_url || 'icon.svg') + '"><i>' + icon('heart', 'fill') + '</i></div>' +
    (about ? '<div class="bubble">' + esc(t('askabout', { x: interestName(about) })) + '</div>' : '') +
    '<div class="acts"><button class="btn hot wide" data-m>' + esc(t('sendmsg')) + '</button><button class="btn link wide" data-k>' + esc(t('keep')) + '</button></div>';
  for (var i = 0; i < 26; i++) {
    var c = document.createElement('i');
    c.className = 'conf';
    c.style.left = Math.random() * 100 + '%';
    c.style.animationDelay = Math.random() * 1.2 + 's';
    c.style.opacity = 0.35 + Math.random() * 0.5;
    d.appendChild(c);
  }
  document.body.appendChild(d);
  on('[data-m]', function () { go('chat', { id: id, person: p }); }, d);
  on('[data-k]', function () { d.remove(); }, d);
}
