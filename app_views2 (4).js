'use strict';
function empty(k) { return '<p class="muted center" style="margin-top:48px">' + esc(t(k)) + '</p>'; }

VIEWS.likes = function () {
  page('<h1>' + esc(t('likes')) + '</h1><div id="list">' + skeletonHtml(1) + '</div>', 'likes');
  var seq = state.nav;
  guard(async function () {
    var d = await api.likes();
    if (seq !== state.nav) { return; }
    var tiles = '';
    if (d.premium) { tiles = d.people.map(card).join(''); }
    /* free users never receive names or photos: these blurred tiles are drawn here, not from real pictures */
    else {
      var tones = [['#c9a58c', '#6e4f43'], ['#8fa9b8', '#3f5563'], ['#b9a27e', '#5f5138'], ['#a9b095', '#4d573f']];
      for (var i = 0; i < Math.min(d.count, 6); i++) {
        var c = tones[i % 4];
        var art = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 400" preserveAspectRatio="xMidYMid slice"><rect width="300" height="400" fill="' + c[0] + '"/><circle cx="150" cy="150" r="66" fill="#efd0b6"/><path d="M40 400c0-230 220-230 220 0" fill="' + c[1] + '"/></svg>');
        tiles += '<div class="tile"><div class="pcard locked"><img class="blur" alt="" src="' + art + '"><span class="nm"></span><span class="lk">' + esc(t('likedyou')) + '</span></div><span class="fav">' + icon('heart', 'fill') + '</span></div>';
      }
    }
    $('#list').innerHTML = '<div class="card boost"><b>' + esc(t('sparks', { r: d.roses, b: d.boosts })) + '</b><button class="btn" id="bs">' + icon('bolt') + esc(t('boost')) + '</button></div>' +
      (d.count ? '<div class="grid">' + tiles + '</div>' : empty('nolikes'));
    on('#bs', function () { toast(t('soon')); });
    if (d.premium) { bindCards($('#list'), d.people); } else { on('.locked', function () { toast(t('locked', { n: d.count })); }); }
  });
};

VIEWS.chats = function () {
  page('<h1>' + esc(t('chats')) + '</h1><div id="list">' + skeletonHtml(1) + '</div>', 'chats');
  var seq = state.nav;
  guard(async function () {
    var list = await api.matches();
    if (seq !== state.nav) { return; }
    $('#list').innerHTML = list.length ? list.map(function (m, i) {
      return '<div class="card" data-i="' + i + '" style="display:flex;gap:12px;align-items:center;cursor:pointer"><img class="av" alt="" src="' + esc(m.person.thumb_url || 'icon.svg') + '"><b>' + esc(m.person.name) + ', ' + esc(m.person.age) + '</b></div>';
    }).join('') : empty('nochats');
    on('[data-i]', function (el) { go('chat', list[Number(el.getAttribute('data-i'))]); });
  });
};

VIEWS.chat = function (m) {
  var p = m.person;
  page('<div class="chathead"><button class="plain" id="bk" aria-label="back">' + icon('back') + '</button><img class="av s" alt="" src="' + esc(p.thumb_url || 'icon.svg') + '">' +
    '<div style="flex:1"><b style="display:flex;align-items:center;gap:5px">' + esc(p.name) + ', ' + esc(p.age) + (p.is_verified ? badge() : '') + '</b>' + (isLive(p) ? '<div class="muted" style="font-size:12px"><i class="live"></i>' + esc(t('activenow')) + '</div>' : '') + '</div>' +
    '<button class="plain" id="mo" aria-label="more">' + icon('more') + '</button></div>' +
    '<div class="msgs" id="ms"></div><div class="composer"><input id="tx" maxlength="1000" placeholder="' + esc(t('type')) + '"><button class="btn hot round" id="sd" aria-label="send">' + icon('send', 'fill') + '</button></div>');
  var seq = state.nav, last = '';
  function day(d) { var x = new Date(d); return x.toDateString() === new Date().toDateString() ? t('today') : x.toLocaleDateString(lang, { day: 'numeric', month: 'short' }); }
  async function load() {
    var list = await api.messages(m.id);
    var key = JSON.stringify(list);
    if (seq !== state.nav || key === last) { return; }
    last = key;
    var prev = '';
    $('#ms').innerHTML = list.map(function (x, i) {
      var head = day(x.at), sep = head !== prev ? '<div class="day">' + esc(head) + '</div>' : '';
      prev = head;
      return sep + '<div class="bub' + (x.mine ? ' me' : '') + '"><div class="msg">' + esc(x.body) + '</div><div class="time">' + esc(new Date(x.at).toLocaleTimeString(lang, { hour: 'numeric', minute: '2-digit' })) + (x.mine && x.read && i === list.length - 1 ? ' • ' + esc(t('read')) : '') + '</div></div>';
    }).join('');
    window.scrollTo(0, document.body.scrollHeight);
  }
  guard(load);
  state.timer = setInterval(function () { if (!document.hidden) { load().catch(function () {}); } }, 4000);
  var busy = false;
  async function send() {
    var v = $('#tx').value.trim();
    if (!v || busy) { return; }
    busy = true;
    if (await guard(function () { return api.send(m.id, v); })) { $('#tx').value = ''; await guard(load); }
    busy = false;
  }
  on('#sd', send);
  $('#tx').addEventListener('keydown', function (e) { if (e.key === 'Enter') { send(); } });
  on('#bk', function () { go('chats'); });
  on('#mo', function () {
    var safe = safetyButtons(p, function () { go('chats'); });
    var s = sheet('<div class="spread"><h2>' + esc(p.name) + '</h2>' + closeBtn() + '</div>' + safe.html);
    safe.bind(s);
  });
};

/* full-screen selfie check; falls back to the phone's camera app if live camera is not allowed */
function openVerify() {
  var d = document.createElement('div');
  d.className = 'cam';
  d.innerHTML = '<div><span class="lab">' + esc(t('photover')) + '</span><br><br><span class="lab">' + esc(t('pose')) + '</span></div><div class="oval"><video autoplay playsinline muted></video></div><div>' + esc(t('frame')) + '</div>' +
    '<div><button type="button" class="shutter" id="ts" aria-label="' + esc(t('take')) + '">' + icon('camera') + '</button><div>' + esc(t('take')) + '</div><button class="btn link" id="cx" style="color:#bbb">' + esc(t('cancel')) + '</button></div>';
  document.body.appendChild(d);
  var stream = null, seq = state.nav, v = $('video', d);
  function stop() { if (stream) { stream.getTracks().forEach(function (x) { x.stop(); }); stream = null; } }
  function close() { stop(); d.remove(); }
  var watch = setInterval(function () { if (!d.isConnected || seq !== state.nav) { clearInterval(watch); close(); } }, 500);
  if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
    navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false }).then(function (s) {
      if (!d.isConnected) { s.getTracks().forEach(function (x) { x.stop(); }); return; }
      stream = s; v.srcObject = s;
    }).catch(function () {});
  }
  async function done(blob) { await api.verify(blob, 'touch_nose'); close(); toast(t('sent')); }
  on('#cx', close, d);
  on('#ts', function () {
    if (!stream || !v.videoWidth) { pickFile(true, done); return; }
    var c = document.createElement('canvas');
    c.width = v.videoWidth; c.height = v.videoHeight;
    c.getContext('2d').drawImage(v, 0, 0);
    c.toBlob(function (b) { if (b) { guard(function () { return done(b); }); } }, 'image/jpeg', 0.8);
  }, d);
}

VIEWS.profile = function () {
  var m = state.me;
  function fieldRow(k, html) { return '<div class="field"><small>' + esc(t(k)) + '</small>' + html + '</div>'; }
  page('<div class="spread"><h1>' + esc(t('profile')) + '</h1><button class="plain" id="st" style="margin-bottom:10px" aria-label="' + esc(t('settings')) + '">' + icon('gear') + '</button></div>' +
    '<div class="grid pgrid" id="ph"></div><button class="btn wide verifybtn" id="vf">' + icon('camera') + '<span>' + esc(m.is_verified ? t('verified') : t('verify')) + (m.is_verified ? '' : '<small>' + esc(t('getbadge')) + '</small>') + '</span></button>' +
    '<div class="card" id="ed" style="cursor:pointer;padding:2px 14px">' + fieldRow('nameL', '<bdi>' + esc(m.name) + ', ' + esc(ageFrom(m.birthdate)) + '</bdi>') + fieldRow('bio', esc(m.bio)) + '<div id="prm"></div></div>', 'profile');
  var seq = state.nav;
  async function photos() {
    var d = await api.details(state.user.id);
    if (seq !== state.nav) { return; }
    $('#ph').innerHTML = d.photos.map(function (x) { return '<div class="pcard"><img alt="" src="' + esc(x.url) + '"></div>'; }).join('') +
      (d.photos.length < 6 ? '<button type="button" class="pcard add" id="ad">' + icon('plus') + esc(t('addphoto')) + '</button>' : '');
    var q = d.prompts[0];
    $('#prm').innerHTML = q ? fieldRow('promptL', '<b>' + esc(q.question) + '</b><div>' + esc(q.answer) + '</div>') : '';
    on('#ad', function () { pickFile(false, async function (b) { await api.addPhoto(b, d.photos.length); state.me = await api.me(); await photos(); }); });
  }
  guard(photos);
  on('#ed', function () { go('setup'); });
  on('#vf', function () { if (!m.is_verified) { openVerify(); } });
  on('#st', function () { go('settings'); });
};

VIEWS.settings = function () {
  function row(id, ic, k, side, extra) { return '<button type="button" class="rowbtn" id="' + id + '"' + (extra || '') + '>' + ic + '<span class="grow">' + esc(t(k)) + '</span>' + (side === undefined ? '<span class="side">' + icon('chevron', 'sm') + '</span>' : side) + '</button>'; }
  function group(k, rows) { return '<div class="group"><h4>' + esc(t(k)) + '</h4>' + rows + '</div>'; }
  var u = state.user, sw = '<span class="sw"></span>';
  page('<div class="head"><button class="btn white round" id="bk" aria-label="back">' + icon('back') + '</button><h1>' + esc(t('settings')) + '</h1></div>' +
    group('g_account', row('emrow', u.provider === 'google' ? gIcon : icon('mail'), 'emailL', '<bdi class="side">' + esc(u.email) + '</bdi>') +
      row('pv', icon('shield'), 'photover', state.me.is_verified ? '<span class="pill">' + badge() + esc(t('verified')) + '</span>' : undefined) + row('ln', icon('globe'), 'language')) +
    group('g_privacy', row('on', icon('eye'), 'online', sw, ' role="switch" aria-checked="' + showOnline() + '"') +
      row('pn', icon('bell'), 'alerts', '<span class="tag">' + esc(t('soon')) + '</span>')) +
    group('g_safety', row('bl', icon('ban'), 'blockedlist') + row('sf', icon('shield'), 'safety') + row('hp', icon('help'), 'help')) +
    '<button class="btn ghost wide" id="lo">' + esc(t('logout')) + '</button><button class="btn link wide" id="dl" style="color:#c2372b">' + esc(t('delete')) + '</button>', 'profile');
  on('#bk', function () { go('profile'); });
  on('#pv', function () { if (!state.me.is_verified) { openVerify(); } });
  on('#ln', function () { setLang(lang === 'ar' ? 'en' : 'ar'); go('settings'); });
  /* off = the app stops saving your "last active" time, so you no longer show as online */
  on('#on', function (b) {
    var v = b.getAttribute('aria-checked') !== 'true';
    b.setAttribute('aria-checked', v);
    try { localStorage.setItem('online', v ? '1' : '0'); } catch (e) {}
    if (v) { api.active(); }
  });
  on('#pn', function () { toast(t('soon')); });
  on('#hp', function () { if (window.CONFIG.SUPPORT_EMAIL) { location.href = 'mailto:' + window.CONFIG.SUPPORT_EMAIL; } else { toast(t('soon')); } });
  on('#sf', function () { sheet('<div class="spread"><h2>' + esc(t('safety')) + '</h2>' + closeBtn() + '</div><p>' + esc(t('safetytext')) + '</p>'); });
  on('#bl', function () {
    guard(async function () {
      var list = await api.blocked();
      var s = sheet('<div class="spread"><h2>' + esc(t('blockedlist')) + '</h2>' + closeBtn() + '</div>' + (list.length ? list.map(function (p) {
        return '<div class="card spread"><span>' + esc(p.name) + '</span><button class="chip" data-u="' + esc(p.id) + '">' + esc(t('unblock')) + '</button></div>';
      }).join('') : empty('none')));
      on('[data-u]', async function (b) { if (await guard(function () { return api.unblock(b.getAttribute('data-u')); })) { b.closest('.card').remove(); } }, s);
    });
  });
  on('#lo', async function () { await guard(api.logout); state.user = state.me = null; go('auth'); });
  on('#dl', function () {
    var s = sheet('<div class="bigic">' + icon('trash') + '</div><h2 class="center">' + esc(t('delq')) + '</h2><p class="center muted">' + esc(t('deltext')) + '</p><button class="btn hot wide" id="yes">' + esc(t('delyes')) + '</button><button class="btn soft wide" data-close>' + esc(t('cancel')) + '</button>');
    on('#yes', async function (b) {
      b.disabled = true;
      if (await guard(api.remove)) { await guard(api.logout); state.user = state.me = null; go('auth'); } else { b.disabled = false; }
    }, s);
  });
};
