'use strict';
function empty(k) { return emptyArt(k === 'nolikes' ? 'likes' : k === 'nochats' ? 'chats' : 'calm', esc(t(k))); }

VIEWS.likes = function () {
  var tab = state.likesTab === 'sent' ? 'sent' : 'in';
  function pill(k, label) { return '<button type="button" class="chip' + (tab === k ? ' on' : '') + '" data-lt="' + k + '" aria-pressed="' + (tab === k) + '">' + esc(t(label)) + '</button>'; }
  page('<h1>' + esc(t('likes')) + '</h1><div class="seg likeseg">' + pill('in', 'likesyou') + pill('sent', 'senttab') + '</div><div id="list">' + ((tab === 'in' ? 'likes' : 'sent') in cache ? '' : skeletonHtml(1)) + '</div>', 'likes');
  var seq = state.nav;
  on('[data-lt]', function (b) { state.likesTab = b.getAttribute('data-lt'); if (state.likesTab !== tab) { go('likes'); } });
  if (tab === 'sent') {
    guard(function () { return fresh('sent', api.sentLikes, function (list) {
      if (seq !== state.nav) { return; }
      $('#list').innerHTML = !list.length ? emptyArt('likes', esc(t('nosent'))) : '<p class="muted center sentsub">' + esc(t('sentsub')) + '</p><div class="grid">' + list.map(function (x, i) {
        var p = x.person;
        return '<button type="button" class="pcard sentcard" data-s="' + i + '"><img alt="" src="' + esc(p.thumb_url || 'icon.svg') + '"><span class="senttag' + (x.rose ? ' rose' : '') + '">' + (x.rose ? ROSE : icon('heart', 'fill')) + '</span>' +
          '<span class="info"><b>' + esc(p.name) + ', ' + esc(p.age) + (p.is_verified ? badge() : '') + '</b>' + (x.note ? '<span class="sentnote" dir="auto">' + esc(x.note) + '</span>' : '') + '<span class="sentat">' + esc(ago(x.at)) + '</span></span></button>';
      }).join('') + '</div>';
      on('[data-s]', function (el) { openPerson(list[Number(el.getAttribute('data-s'))].person, true); });
    }); });
    return;
  }
  guard(function () { return fresh('likes', api.likes, function (d) {
    if (seq !== state.nav) { return; }
    var tiles = d.blurs.slice(0, 6).map(function (b, i) {
      var pic = /^data:image\//.test(b || '') ? '<img class="blur" alt="" src="' + esc(b) + '">' : '<div class="blur">' + NOPHOTO + '</div>';
      return '<button type="button" class="pcard locked">' + pic + (d.roses && d.roses[i] ? '<span class="rosetag">' + ROSE + '</span>' : '') + (d.notes && d.notes[i] ? '<span class="lnote locknote">' + icon('chat') + esc(t('hasnote')) + '</span>' : '') + '<span class="lockic">' + icon('lock') + '</span><span class="nm"></span><span class="lk">' + esc(t('likedyou')) + '</span></button>';
    }).join('');
    $('#list').innerHTML = !d.count ? empty('nolikes') : art('likes') + '<div class="card spread"><b>' + esc(t(d.count === 1 ? 'onelike' : 'manylikes', { n: d.count })) + '</b><button class="btn hot" id="un">' + esc(t('seewho')) + '</button></div><div class="grid">' + tiles + '</div>';
    on('#un,.locked', function () { sheet('<div class="spread"><h2>Premium</h2>' + closeBtn() + '</div>' + art('likes') + '<p class="center">' + esc(t('premiumtext')) + '</p>'); });
  }); });
};

VIEWS.chats = function () {
  page('<h1>' + esc(t('chats')) + '</h1><div id="list">' + ('matches' in cache ? '' : skeletonHtml(1)) + '</div>', 'chats');
  var seq = state.nav;
  function load() { return fresh('matches', api.matches, function (list) {
    if (seq !== state.nav) { return; }
    $('#list').innerHTML = list.length ? list.map(function (m, i) {
      var line = m.last ? (m.last.mine ? t('you') + ': ' : '') + m.last.body : t('saynew');
      return '<div class="card chatrow' + (m.unread ? ' unread' : '') + '" data-i="' + i + '"><img class="av" alt="" src="' + esc(m.person.thumb_url || 'icon.svg') + '"><div class="who2"><b>' + esc(m.person.name) + ', ' + esc(m.person.age) + '</b><span><bdi>' + esc(line) + '</bdi></span></div><div class="msgmeta">' + (m.last ? '<small>' + esc(ago(m.last.at)) + '</small>' : '') + (m.unread ? '<i class="udot" aria-label="' + esc(t('unreadL')) + '"></i>' : '') + '</div></div>';
    }).join('') : empty('nochats');
    on('[data-i]', function (el) { var m = list[Number(el.getAttribute('data-i'))]; m.unread = false; go('chat', m); });
  }); }
  guard(load);
  state.timer = setInterval(function () { if (!document.hidden) { load().catch(function () {}); } }, 8000);
};

VIEWS.chat = function (m) {
  var p = m.person;
  page('<div class="chathead"><button class="plain" id="bk" aria-label="back">' + icon('back') + '</button><img class="av s" alt="" src="' + esc(p.thumb_url || 'icon.svg') + '">' +
    '<div style="flex:1"><b style="display:flex;align-items:center;gap:5px">' + esc(p.name) + ', ' + esc(p.age) + (p.is_verified ? badge() : '') + '</b>' + (isLive(p) ? '<div class="muted" style="font-size:12px"><i class="live"></i>' + esc(t('activenow')) + '</div>' : '') + '</div>' +
    '<button class="plain" id="mo" aria-label="more">' + icon('more') + '</button></div>' +
    '<div class="msgs" id="ms"></div><div class="composer chatbar"><div class="cbox"><input id="tx" maxlength="1000" dir="auto" placeholder="' + esc(t('type')) + '">' +
    '<div class="recline" id="rl" hidden><i></i><span id="rt">0:00</span></div><div class="cbar">' +
    '<button type="button" class="cbtn" id="cp" aria-label="' + esc(t('m_photo')) + '">' + icon('plus') + '</button>' +
    '<button type="button" class="cbtn" id="rx" aria-label="' + esc(t('m_cancel')) + '" hidden>' + icon('x') + '</button><span class="grow"></span>' +
    '<button type="button" class="cbtn" id="mic" aria-label="' + esc(t('m_voice')) + '">' + icon('mic') + '</button>' +
    '<button type="button" class="btn hot round" id="sd" aria-label="send">' + icon('send', 'fill') + '</button></div></div></div>');
  var seq = state.nav, last = null;
  function day(d) { var x = new Date(d); return x.toDateString() === new Date().toDateString() ? t('today') : x.toLocaleDateString(lang, { day: 'numeric', month: 'short' }); }
  var ck = 'chat:' + m.id, waiting = [], store = cache;
  var quiet = null, heardCount = null;
  var isTyping = false;
  /* a bubble with three dots under the last message */
  function dots() {
    var old = $('#ty');
    if (old) { old.remove(); }
    if (isTyping && $('#ms')) { $('#ms').insertAdjacentHTML('beforeend', '<div class="bub" id="ty" role="status" aria-label="' + esc(t('typing')) + '"><div class="msg typing"><i></i><i></i><i></i></div></div>'); }
  }
  function showTyping(on) {
    if (seq !== state.nav) { return; }
    var atEnd = window.innerHeight + window.scrollY >= document.body.scrollHeight - 140;
    clearTimeout(quiet);
    if (on) { quiet = setTimeout(function () { showTyping(false); }, 3500); }
    if (on === isTyping) { return; }
    isTyping = on;
    dots();
    if (on && atEnd) { window.scrollTo(0, document.body.scrollHeight); }
  }
  var typer = api.typing(m.id, function () { showTyping(true); });
  var rec = recorder(function (blob, secs) { sendFile('voice', blob, secs); }, function (s) {
    if (seq !== state.nav) { return; }
    var on_ = s !== null;
    $('#tx').hidden = on_; $('#cp').hidden = on_; $('#mic').hidden = on_; $('#rl').hidden = !on_; $('#rx').hidden = !on_;
    $('#rt').textContent = clock(s || 0) + ' / ' + clock(VOICE_MAX);
  });
  state.leave = function () { clearTimeout(quiet); typer.stop(); rec.end(); voiceStop(); };
  $('#tx').addEventListener('input', function () { if ($('#tx').value) { typer.ping(); } });
  async function load() {
    var list = await api.messages(m.id);
    var key = JSON.stringify(list);
    if (store !== cache || seq !== state.nav || key === last) { return; }
    last = key;
    var theirs = list.filter(function (x) { return !x.mine; }).length;
    if (heardCount !== null && theirs > heardCount) { isTyping = false; clearTimeout(quiet); }
    heardCount = theirs;
    cache[ck] = list;
    draw(list.concat(waiting));
  }
  function draw(list) {
    var prev = '', first = !$('#ms').firstChild, atEnd = window.innerHeight + window.scrollY >= document.body.scrollHeight - 140;
    var TAIL = '<svg class="tail" viewBox="0 0 8 13" aria-hidden="true"><path d="M8 0H1C0 0-.3 1 .5 1.8L8 11z"/></svg>';
    var TICK = '<svg class="tick" viewBox="0 0 18 12" aria-hidden="true"><path d="M1 6.5l3.5 3.5L12 2"/></svg>';
    var TICK2 = '<svg class="tick read" viewBox="0 0 18 12" aria-hidden="true"><path d="M1 6.5l3.5 3.5L12 2M9 10l.2.2L17 2"/></svg>';
    var WAIT = '<svg class="tick" viewBox="0 0 12 12" aria-hidden="true"><circle cx="6" cy="6" r="5"/><path d="M6 3v3l2 1.500"/></svg>';
    var who = null;
    $('#ms').innerHTML = !list.length ? emptyArt('wave', esc(t('sayhi', { n: p.name }))) : list.map(function (x) {
      var head = day(x.at), sep = head !== prev ? '<div class="day"><span>' + esc(head) + '</span></div>' : '';
      var start = !!sep || who !== !!x.mine;
      prev = head; who = !!x.mine;
      var meta = '<span class="msgmeta"><bdi>' + esc(new Date(x.at).toLocaleTimeString(lang, { hour: 'numeric', minute: '2-digit' })) + '</bdi>' + (x.mine ? (x.pending ? WAIT : x.read ? TICK2 : TICK) : '') + '</span>';
      return sep + '<div class="bub' + (x.mine ? ' me' : '') + (start ? ' start' : '') + '"><div class="msg">' + (start ? TAIL : '') + (x.kind ? mediaHtml(x) : '<span dir="auto">' + esc(x.body) + '</span>') + meta + '</div></div>';
    }).join('');
    mediaBind($('#ms'));
    dots();
    if (first || atEnd) { window.scrollTo(0, document.body.scrollHeight); }
  }
  if (cache[ck]) { draw(cache[ck]); }
  guard(load);
  state.timer = setInterval(function () { if (!document.hidden) { load().catch(function () {}); } }, 4000);
  var queue = Promise.resolve();
  function send() {
    var v = $('#tx').value.trim();
    if (!v) { return; }
    var mine = { body: v, mine: true, read: false, pending: true, at: new Date().toISOString() };
    waiting.push(mine);
    $('#tx').value = '';
    $('#tx').focus();
    draw((cache[ck] || []).concat(waiting));
    window.scrollTo(0, document.body.scrollHeight);
    queue = queue.then(async function () {
      var sent = await guard(function () { return api.send(m.id, v); });
      var list = sent ? await api.messages(m.id).catch(function () { return null; }) : null;
      waiting.splice(waiting.indexOf(mine), 1);
      if (list) { cache[ck] = list; last = JSON.stringify(list); }
      if (seq !== state.nav) { return; }
      if (!sent && !$('#tx').value) { $('#tx').value = v; }
      draw((cache[ck] || []).concat(waiting));
    });
  }
  function sendFile(kind, blob, secs) {
    var mine = { kind: kind, secs: secs, local: kind === 'photo' ? URL.createObjectURL(blob) : null, mine: true, ok: false, read: false, pending: true, at: new Date().toISOString() };
    waiting.push(mine);
    if (seq === state.nav) { draw((cache[ck] || []).concat(waiting)); window.scrollTo(0, document.body.scrollHeight); }
    queue = queue.then(async function () {
      var sent = await guard(async function () { await api.sendMedia(m.id, kind, blob, secs); });
      var list = sent ? await api.messages(m.id).catch(function () { return null; }) : null;
      waiting.splice(waiting.indexOf(mine), 1);
      if (list) { cache[ck] = list; last = JSON.stringify(list); }
      if (seq !== state.nav) { return; }
      draw((cache[ck] || []).concat(waiting));
    });
  }
  on('#sd', function () { if (rec.active()) { rec.send(); } else { send(); } });
  on('#mic', function () { rec.start(); });
  on('#rx', function () { rec.cancel(); });
  on('#cp', function () { pickFile(false, function (b) { sendFile('photo', b); }, 150000); });
  $('#tx').addEventListener('keydown', function (e) { if (e.key === 'Enter') { send(); } });
  on('#bk', function () { go('chats'); });
  on('#mo', function () {
    var safe = safetyButtons(p, function () { go('chats'); });
    var s = sheet('<div class="spread"><h2>' + esc(p.name) + '</h2>' + closeBtn() + '</div><button type="button" class="btn ghost wide" id="um">' + esc(t('unmatch')) + '</button>' + safe.html);
    safe.bind(s);
    /* press and hold, because the messages are deleted for both */
    lxHold($('#um', s), async function () {
      var b = $('#um', s);
      b.disabled = true;
      if (await guard(function () { return api.unmatch(m.id); })) { forget(); s.remove(); go('chats'); toast(t('unmatched')); } else { b.disabled = false; }
    });
  });
};

var POSES = { 'Look slightly left': 'pose_left', 'Look slightly right': 'pose_right', 'Touch your nose': 'pose_nose', 'Hold up 2 fingers': 'pose_two' };
/* selfie check: tips, camera, waiting screen, result. The request id is remembered on this phone. */
function vkey(k) { return k + ':' + state.me.id; }
function vget(k) { try { return localStorage.getItem(vkey(k)); } catch (e) { return null; } }
function vset(k, v) { try { if (v === null) { localStorage.removeItem(vkey(k)); } else { localStorage.setItem(vkey(k), v); } } catch (e) {} }
function vscreen(name, title, body, button, action) {
  var old = document.querySelector('.vscreen');
  if (old) { old.remove(); }
  var d = document.createElement('div');
  d.className = 'vscreen';
  d.setAttribute('role', 'dialog');
  d.innerHTML = '<button type="button" class="btn ghost round vx" aria-label="close">' + icon('x') + '</button><div class="vbody">' + art(name) + '<h2>' + esc(t(title)) + '</h2>' + body + '</div><button type="button" class="btn hot wide vgo">' + esc(t(button)) + '</button>';
  document.body.appendChild(d);
  var seq = state.nav, watch = setInterval(function () { if (!d.isConnected || seq !== state.nav) { clearInterval(watch); d.remove(); } }, 500);
  on('.vx', function () { d.remove(); }, d);
  on('.vgo', function () { d.remove(); if (action) { action(); } }, d);
}
function waitingScreen() { vscreen('waiting', 'vwait', '<p class="muted">' + esc(t('vwaittext')) + '</p>', 'gotit'); }
function approvedScreen() { vset('vseen', '1'); vscreen('approved', 'vok', '<p class="muted">' + esc(t('voktext')) + '</p>', 'vdone'); }
function tipsScreen() {
  var tips = ['vtip1', 'vtip2', 'vtip3', 'vtip4'].map(function (k) { return '<li>' + badge() + '<span>' + esc(t(k)) + '</span></li>'; }).join('');
  vscreen('turn', 'photover', '<ul class="tips">' + tips + '</ul>', 'vstart', showCamera);
}
/* shows the waiting, approved or try-again screen; asked = the person tapped the button */
async function checkVerify(asked) {
  var id = vget('vreq');
  if (!id) { return false; }
  var r = await api.verification(id);
  if (!r) { return false; }
  if (r.status === 'approved') {
    if (!vget('vseen')) { state.me = await api.me(); approvedScreen(); return true; }
    return false;
  }
  if (r.status === 'rejected') {
    if (asked || !vget('vno')) { vset('vno', '1'); vscreen('retry', 'vno', '<p class="muted">' + esc(t('vnotext')) + '</p>', 'retry', tipsScreen); return true; }
    return false;
  }
  if (r.status === 'pending' && Date.now() - new Date(r.created_at).getTime() < 86400000) {
    if (asked) { waitingScreen(); }
    return asked;
  }
  return false;
}
function openVerify() {
  guard(async function () {
    if (!(await api.photos()).some(function (x) { return x.position === 0; })) { toast(t('needphoto')); return; }
    if (!(await checkVerify(true))) { tipsScreen(); }
  });
}
/* one request is reused for a few minutes, so reopening the camera does not use up a daily try */
async function getRequest() {
  var saved = null;
  try { saved = JSON.parse(vget('vtry')); } catch (e) {}
  if (saved && Date.now() - saved.at < 480000) { return saved.req; }
  var req = await api.startVerify();
  vset('vtry', JSON.stringify({ req: req, at: Date.now() }));
  return req;
}
function showCamera() {
  var req = null, first = null;
  var d = document.createElement('div');
  d.className = 'cam';
  d.innerHTML = '<div><span class="lab">' + esc(t('photover')) + '</span><br><br><span class="lab" id="pose">…</span></div><div class="oval"><video autoplay playsinline muted></video></div><div>' + esc(t('frame')) + '</div><div class="camerr" hidden></div>' +
    '<div><button type="button" class="shutter" id="ts" aria-label="' + esc(t('take')) + '">' + icon('camera') + '</button><div>' + esc(t('take')) + '</div><button class="btn link" id="cx" style="color:#bbb">' + esc(t('cancel')) + '</button></div>';
  document.body.appendChild(d);
  var stream = null, seq = state.nav, v = $('video', d);
  function stop() { if (stream) { stream.getTracks().forEach(function (x) { x.stop(); }); stream = null; } }
  function close() { stop(); d.remove(); }
  var watch = setInterval(function () { if (!d.isConnected || seq !== state.nav) { clearInterval(watch); close(); } }, 500);
  /* the database is only asked once the camera has answered, so a blocked camera costs nothing */
  var asking = null;
  function ready() {
    if (!asking) {
      asking = getRequest().then(function (r) {
        req = r;
        step();
      }).catch(function (e) {
        close();
        toast(/tomorrow/.test((e && e.message) || '') ? t('vlimit') : t('error') + ' (' + e.message + ')');
      });
    }
    return asking;
  }
  function noCamera(e) {
    var box = $('.camerr', d), name = (e && e.name) || 'unsupported';
    ready();
    d.classList.add('noc');
    box.hidden = false;
    box.innerHTML = esc(t('camblocked')) + (name === 'NotAllowedError' ? '<br><br>' + esc(t('camhelp')) : '') + ' <bdi>(' + esc(name) + ')</bdi><br><button type="button" class="btn hot" id="pc">' + esc(t('phonecam')) + '</button>';
    on('#pc', function () { if (req) { pickFile(true, done, SELFIE_LIMIT); } }, box);
  }
  if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
    var slow = setTimeout(function () { if (d.isConnected && !stream) { noCamera({ name: 'NoAnswer' }); } }, 9000);
    navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false }).then(function (s) {
      clearTimeout(slow);
      if (!d.isConnected) { s.getTracks().forEach(function (x) { x.stop(); }); return; }
      stream = s; v.srcObject = s;
      d.classList.remove('noc');
      $('.camerr', d).hidden = true;
      var p = v.play();
      if (p && p.catch) { p.catch(function () {}); }
      ready();
    }).catch(function (e) { clearTimeout(slow); noCamera(e); });
  } else { noCamera(); }
  function step() {
    $('#pose', d).textContent = first ? (POSES[req.pose] ? t(POSES[req.pose]) : req.pose) : t('pose_straight');
  }
  async function done(shot) {
    if (!first) { first = shot; step(); toast(t('nowturn')); return; }
    var both = await shrink(await joinShots(first, shot), SELFIE_LIMIT);
    try { await api.sendSelfie(req.selfie_path, both); }
    catch (e) { first = null; step(); throw e; }
    vset('vtry', null);
    vset('vreq', req.request_id); vset('vseen', null); vset('vno', null);
    close(); waitingScreen();
  }
  on('#cx', close, d);
  on('#ts', function () {
    if (!req) { return; }
    if (!stream || !v.videoWidth) { pickFile(true, done, SELFIE_LIMIT); return; }
    var c = document.createElement('canvas');
    c.width = v.videoWidth; c.height = v.videoHeight;
    c.getContext('2d').drawImage(v, 0, 0);
    c.toBlob(function (b) { if (b) { guard(async function () { await done(b); }); } }, 'image/webp', 0.9);
  }, d);
}

/* a confirm step, so a stray tap never deletes anything */
function removeSheet(list, id) {
  var photo = list.filter(function (x) { return String(x.id) === id; })[0];
  var s = sheet('<div class="spread"><h2>' + esc(t('removeq')) + '</h2>' + closeBtn() + '</div><img class="rmpic" alt="" src="' + esc(photo.url) + '">' +
    (photo.position === 0 && state.me.is_verified ? '<p class="muted center">' + esc(t('rmverified')) + '</p>' : '') +
    (photo.position !== 0 ? (state.me.is_verified ? '<p class="muted center">' + esc(t('mainverified')) + '</p>' : '') + '<button type="button" class="btn wide" id="mk">' + esc(t('makemain')) + '</button>' : '') +
    '<button type="button" class="btn hot wide" id="yes">' + esc(t('removephoto')) + '</button><button type="button" class="btn link wide" data-close>' + esc(t('cancel')) + '</button>');
  on('#mk', async function (b) {
    b.disabled = true;
    if (await guard(function () { return api.setMainPhoto(photo.id); })) { s.remove(); forget(); state.me = await api.me(); go('profile'); toast(t('saved')); } else { b.disabled = false; }
  }, s);
  lxHold($('#yes', s), function () {
    var b = $('#yes', s);
    b.disabled = true;
    guard(async function () {
      var next = null, others = list.filter(function (x) { return x !== photo; });
      if (photo.position === 0) {
        for (var i = 0; i < others.length && !next; i++) {
          var blob = await fetch(others[i].url).then(function (r) { return r.ok ? r.blob() : null; }).catch(function () { return null; });
          if (blob && (await hasFace(blob))) { next = others[i]; }
        }
      }
      await api.removePhoto(photo, next);
      s.remove();
      forget();
      state.me = await api.me();
      if (photo.position === 0 && !next && others.length) { toast(t('rmnomain')); }
      go('profile');
    }).then(function (ok) { if (!ok) { b.disabled = false; } });
  });
}

VIEWS.profile = function () {
  var m = state.me;
  function fieldRow(k, html) { return '<div class="field"><small>' + esc(t(k)) + '</small>' + html + '</div>'; }
  page('<div class="spread"><h1>' + esc(t('profile')) + '</h1><button class="plain" id="st" style="margin-bottom:10px" aria-label="' + esc(t('settings')) + '">' + icon('gear') + '</button></div>' +
    (m.thumb_url ? '' : '<p class="muted" id="np">' + esc(t('needphoto2')) + '</p>') + '<div class="grid pgrid" id="ph"></div><button class="btn wide verifybtn" id="vf">' + icon('camera') + '<span>' + esc(m.is_verified ? t('verified') : t('verify')) + (m.is_verified ? '' : '<small>' + esc(t('getbadge')) + '</small>') + '</span></button>' +
    '<button type="button" class="btn ghost wide" id="bo" hidden></button><div class="card" id="ed" style="cursor:pointer;padding:2px 14px">' + fieldRow('nameL', '<bdi>' + esc(m.name) + ', ' + esc(ageFrom(m.birthdate)) + '</bdi>') + fieldRow('bio', esc(m.bio)) + (m.work ? fieldRow('workL', '<bdi>' + esc(m.work) + '</bdi>') : '') + (m.study ? fieldRow('studyL', '<bdi>' + esc(m.study) + '</bdi>') : '') + (m.religion || m.height_cm ? fieldRow('basics', '<div class="row">' + factTags(m) + '</div>') : '') + ((m.interests || []).length ? fieldRow('myinterests', '<div class="picks">' + interestTags(m.interests) + '</div>') : '') + '</div><div id="sg"></div><h4>' + esc(t('promptsL')) + '</h4><div id="prs"></div>', 'profile');
  var seq = state.nav;
  function photos() { return fresh('photos', api.photos, function (list) {
    if (seq !== state.nav) { return; }
    $('#ph').innerHTML = list.map(function (x) { return '<button type="button" class="pcard" data-ph="' + esc(x.id) + '" aria-label="' + esc(t('removephoto')) + '"><img alt="" src="' + esc(x.url) + '">' + (x.checked === false ? '<span class="chk">' + esc(t('checking')) + '</span>' : '') + '<span class="rm">' + icon('x', 'sm') + '</span></button>'; }).join('') +
      (list.length < 4 ? '<button type="button" class="pcard add" id="ad">' + icon('plus') + esc(t('addphoto')) + '</button>' : '');
    if (list.length && $('#np')) { $('#np').hidden = true; }
    on('[data-ph]', function (el) { removeSheet(list, el.getAttribute('data-ph')); }, $('#ph'));
    on('#ad', function () { pickFile(false, async function (b) { var used = list.map(function (x) { return x.position; }); if (!(await hasFace(b))) { toast(t('noface')); return; } await api.addPhoto(b, [0, 1, 2, 3].filter(function (n) { return used.indexOf(n) < 0; })[0]); state.me = await api.me(); await photos(); }); });
  }); }
  guard(photos);
  function paintSong() {
    var box = $('#sg');
    if (seq !== state.nav || !box) { return; }
    stopSong();
    var changed = function (song) { state.me.song = song; paintSong(); };
    box.innerHTML = m.song ? songCard(m.song) + '<div class="songact"><button type="button" class="btn ghost" id="sgc">' + esc(t('changesong')) + '</button><button type="button" class="btn ghost" id="sgr">' + esc(t('removesong')) + '</button></div>'
      : '<button type="button" class="btn ghost wide" id="sgc">' + icon('plus', 'sm') + ' ' + esc(t('addsong')) + '</button>';
    if (m.song) { bindSong(box, m.song); }
    on('#sgc', function () { songSheet(function (song) { m.song = song; changed(song); toast(t('saved')); }); }, box);
    on('#sgr', async function (b) { b.disabled = true; if (await guard(function () { return api.setSong(null); })) { m.song = null; changed(null); } else { b.disabled = false; } }, box);
  }
  paintSong();
  function paintBoost(x) {
    var b = $('#bo');
    if (seq !== state.nav || !b) { return; }
    b.hidden = false;
    var until = x.boost_until && new Date(x.boost_until);
    var on = !!until && until > new Date();
    b.disabled = on || !x.boosts;
    b.classList.toggle('boosting', on);
    b.innerHTML = icon('bolt') + '<span>' + esc(on ? t('boostedfor', { n: Math.max(1, Math.round((until - Date.now()) / 60000)) }) : x.boosts ? t('boost') : t('noboost')) + '</span>';
  }
  guard(async function () {
    paintBoost(await api.extras());
    lxHold($('#bo'), async function () {
      var b = $('#bo');
      b.disabled = true;
      if (await guard(api.boost)) { lxRose('bolt'); var x = await api.extras(); if (seq === state.nav) { go('profile'); } } else { b.disabled = false; }
    });
  });
  function prompts() { return fresh('prompts', api.prompts, function (list) {
    if (seq !== state.nav) { return; }
    $('#prs').innerHTML = list.map(function (x, i) { return '<button type="button" class="card prompt" data-pi="' + i + '"><small>' + esc(promptName(x.question)) + '</small><bdi>' + esc(x.answer) + '</bdi></button>'; }).join('') +
      (list.length < 3 ? '<button type="button" class="btn ghost wide" id="pa">' + icon('plus', 'sm') + ' ' + esc(t('addprompt')) + '</button>' : '');
    on('[data-pi]', function (el) { promptSheet(list, list[Number(el.getAttribute('data-pi'))]); }, $('#prs'));
    on('#pa', function () { promptSheet(list, null); }, $('#prs'));
  }); }
  guard(prompts);
  guard(async function () { await checkVerify(false); });
  on('#ed', function () { go('setup'); });
  on('#vf', function () { if (!m.is_verified) { openVerify(); } });
  on('#st', function () { go('settings'); });
};

VIEWS.settings = function () {
  function row(id, ic, k, side, extra) { return '<button type="button" class="rowbtn" id="' + id + '"' + (extra || '') + '>' + ic + '<span class="grow">' + esc(t(k)) + '</span>' + (side === undefined ? '<span class="side">' + icon('chevron', 'sm') + '</span>' : side) + '</button>'; }
  function group(k, rows) { return '<div class="group"><h4>' + esc(t(k)) + '</h4>' + rows + '</div>'; }
  var u = state.user, sw = '<span class="sw"></span>';
  page('<div class="head"><button class="btn white round" id="bk" aria-label="back">' + icon('back') + '</button><h1>' + esc(t('settings')) + '</h1></div>' +
    group('g_account', row('emrow', icon('mail'), 'emailL', '<bdi class="side">' + esc(u.email) + '</bdi>') +
      row('pv', icon('shield'), 'photover', state.me.is_verified ? '<span class="pill">' + badge() + esc(t('verified')) + '</span>' : undefined) + row('ln', icon('globe'), 'language')) +
    group('g_privacy2', row('on', icon('eye'), 'online', sw, ' role="switch" aria-checked="' + showOnline() + '"') +
      row('lc', icon('globe'), 'uselocation', sw, ' role="switch" aria-checked="' + locationOn() + '"')) +
    group('g_app', row('dk', icon('moon'), 'darkmode', sw, ' role="switch" aria-checked="' + (theme() === 'dark') + '"') +
      row('hx', icon('bolt'), 'vibration', sw, ' role="switch" aria-checked="' + lxHaptics() + '"') +
      '<button type="button" class="rowbtn" id="nt" role="switch" aria-checked="' + notifyOn() + '">' + icon('bell') + '<span class="grow">' + esc(t('notifs')) + '</span>' + sw + '</button>') +
    group('g_safety', row('bl', icon('ban'), 'blockedlist') + row('sf', icon('shield'), 'safety') + (window.CONFIG.TERMS_URL ? row('tm', icon('help'), 'terms') : '') + (window.CONFIG.PRIVACY_URL ? row('pp', icon('shield'), 'privacy') : '') + (window.CONFIG.SUPPORT_EMAIL ? row('hp', icon('help'), 'help') : '')) +
    '<div id="adm"></div><button class="btn ghost wide" id="lo">' + esc(t('logout')) + '</button><button class="btn link wide" id="dl" style="color:#c2372b">' + esc(t('delete')) + '</button>', 'profile');
  on('#bk', function () { go('profile'); });
  var here = state.nav;
  api.isAdmin().then(function (yes) {
    if (!yes || here !== state.nav) { return; }
    $('#adm').innerHTML = group('g_admin', row('rp', icon('ban'), 'reports'));
    on('#rp', openReports, $('#adm'));
  }).catch(function () {});
  on('#dk', function (b) { var v = b.getAttribute('aria-checked') !== 'true'; b.setAttribute('aria-checked', v); lxThemeWipe(function () { setTheme(v ? 'dark' : 'light'); }); });
  on('#hx', function (b) {
    var v = b.getAttribute('aria-checked') !== 'true';
    b.setAttribute('aria-checked', v);
    lxHaptics(v);
    if (v) { lxBuzz(60); }
  });
  on('#nt', function (b) {
    var v = b.getAttribute('aria-checked') !== 'true';
    if (v && (!window.Notification || !navigator.serviceWorker)) { toast(t('notifno')); return; }
    b.setAttribute('aria-checked', v);
    guard(async function () {
      if (v && (await Notification.requestPermission()) !== 'granted') { b.setAttribute('aria-checked', false); toast(t('notifblocked')); return; }
      try { await (v ? enablePush(true) : disablePush()); }
      catch (e) { b.setAttribute('aria-checked', !v); throw e; }
    });
  });
  on('#pv', function () { if (!state.me.is_verified) { openVerify(); } });
  on('#ln', function () { setLang(lang === 'ar' ? 'en' : 'ar'); startNotify(); go('settings'); });
  /* off = the app stops saving your "last active" time, so you no longer show as online */
  on('#on', function (b) {
    var v = b.getAttribute('aria-checked') !== 'true';
    b.setAttribute('aria-checked', v);
    try { localStorage.setItem('online', v ? '1' : '0'); } catch (e) {}
    if (v) { api.active(); }
  });
  on('#lc', async function (b) {
    var v = b.getAttribute('aria-checked') !== 'true';
    b.setAttribute('aria-checked', v);
    if (v) { if (!(await locationStart())) { b.setAttribute('aria-checked', false); } return; }
    if (await guard(api.clearLocation)) { setLocationFlag('0'); forget(); } else { b.setAttribute('aria-checked', true); }
  });
  on('#tm', function () { location.href = window.CONFIG.TERMS_URL; });
  on('#pp', function () { location.href = window.CONFIG.PRIVACY_URL; });
  on('#hp', function () { location.href = 'mailto:' + window.CONFIG.SUPPORT_EMAIL; });
  on('#sf', function () { sheet('<div class="spread"><h2>' + esc(t('safety')) + '</h2>' + closeBtn() + '</div><p>' + esc(t('safetytext')) + '</p>'); });
  on('#bl', function () {
    guard(async function () {
      var list = await api.blocked();
      var s = sheet('<div class="spread"><h2>' + esc(t('blockedlist')) + '</h2>' + closeBtn() + '</div>' + (list.length ? list.map(function (p) {
        return '<div class="card spread"><span>' + esc(t('blockedperson')) + ' • ' + esc(new Date(p.created_at).toLocaleDateString(lang)) + '</span><button class="chip" data-u="' + esc(p.blocked_id) + '">' + esc(t('unblock')) + '</button></div>';
      }).join('') : empty('none')));
      on('[data-u]', async function (b) { if (await guard(function () { return api.unblock(b.getAttribute('data-u')); })) { forget(); b.closest('.card').remove(); } }, s);
    });
  });
  on('#lo', async function () { await disablePush().catch(function () {}); await guard(api.logout); state.user = state.me = null; go('auth'); });
  on('#dl', function () {
    var s = sheet('<div class="bigic">' + icon('trash') + '</div><h2 class="center">' + esc(t('delq')) + '</h2><p class="center muted">' + esc(t('deltext')) + '</p><button class="btn hot wide" id="yes">' + esc(t('delyes')) + '</button><button class="btn soft wide" data-close>' + esc(t('cancel')) + '</button>');
    lxHold($('#yes', s), async function () {
      var b = $('#yes', s);
      b.disabled = true;
      if (await guard(api.remove)) { await disablePush().catch(function () {}); await guard(api.logout); state.user = state.me = null; go('auth'); } else { b.disabled = false; }
    }, 1600);
  });
};

/* for the app's owner only; the database refuses everyone else */
function openReports() {
  guard(async function () {
    var got = await Promise.all([api.adminReports(), api.adminSuspended()]), list = got[0], off = got[1];
    $$('.sheetbg').forEach(function (x) { x.remove(); });
    function who(x) { return '<div style="display:flex;gap:10px;align-items:center"><img class="av" alt="" src="' + esc(x.photo || 'icon.svg') + '"><b>' + esc(x.name) + '</b></div>'; }
    var s = sheet('<div class="spread"><h2>' + esc(t('reports')) + '</h2>' + closeBtn() + '</div>' +
      (list.length ? list.map(function (r) {
        return '<div class="card">' + who(r) + '<p><b>' + esc(t('rk_' + r.kind)) + '</b>' + (r.hidden ? ' • ' + esc(t('hiddennow')) : '') + '<br><bdi>' + esc(r.reason) + '</bdi></p><div class="muted">' + esc(ago(r.created_at)) + ' • ' + esc(t('reportedby', { n: r.times })) + '</div>' +
          '<div class="row" style="margin-top:10px"><button class="chip" data-ok="' + esc(r.id) + '">' + esc(t('dismiss')) + '</button><button class="chip" data-ban="' + esc(r.id) + '">' + esc(t('suspend')) + '</button></div></div>';
      }).join('') : empty('noreports')) +
      (off.length ? '<h4>' + esc(t('suspendedlist')) + '</h4>' + off.map(function (x) { return '<div class="card spread">' + who(x) + '<button class="chip" data-un="' + esc(x.user_id) + '">' + esc(t('unsuspend')) + '</button></div>'; }).join('') : ''));
    on('[data-ok]', async function (b) { if (await guard(function () { return api.adminResolve(Number(b.getAttribute('data-ok')), false); })) { openReports(); } }, s);
    $$('[data-ban]', s).forEach(function (b) {
      lxHold(b, async function () { if (await guard(function () { return api.adminResolve(Number(b.getAttribute('data-ban')), true); })) { openReports(); } });
    });
    on('[data-un]', async function (b) { if (await guard(function () { return api.adminUnsuspend(b.getAttribute('data-un')); })) { openReports(); } }, s);
  });
}

/* the database stores the English question; it is shown in the person's language */
var PROMPTS = ['pq1', 'pq2', 'pq3', 'pq4', 'pq5', 'pq6'];
function promptName(q) { var k = PROMPTS.filter(function (x) { return window.I18N.en[x] === q; })[0]; return k ? t(k) : q; }
function promptHtml(x) { return '<div class="card prompt" data-prid="' + esc(x.id || '') + '"><small>' + esc(promptName(x.question)) + '</small><bdi>' + esc(x.answer) + '</bdi></div>'; }
function promptSheet(list, old) {
  var used = list.filter(function (x) { return x !== old; }), taken = used.map(function (x) { return x.question; });
  var free = PROMPTS.map(function (k) { return window.I18N.en[k]; }).filter(function (q) { return taken.indexOf(q) < 0; });
  var own = !!old && free.indexOf(old.question) < 0;
  var picked = old ? (own ? '' : old.question) : free[0];
  var s = sheet('<div class="spread"><h2>' + esc(t('promptsL')) + '</h2>' + closeBtn() + '</div><div class="row" style="flex-wrap:wrap">' +
    free.map(function (q) { return '<button type="button" class="chip' + (q === picked ? ' on' : '') + '" data-q="' + esc(q) + '">' + esc(promptName(q)) + '</button>'; }).join('') +
    '<button type="button" class="chip' + (own ? ' on' : '') + '" data-q="">' + esc(t('ownq')) + '</button>' +
    '</div><input type="text" id="pq" maxlength="120" placeholder="' + esc(t('yourquestion')) + '" value="' + esc(own ? old.question : '') + '"' + (own ? '' : ' hidden') + '><textarea id="pan" rows="3" maxlength="250" placeholder="' + esc(t('youranswer')) + '">' + esc(old ? old.answer : '') + '</textarea><button class="btn wide" id="psv">' + esc(t('savebtn')) + '</button>' +
    (old ? '<button type="button" class="btn link wide" id="prm">' + esc(t('removeprompt')) + '</button>' : ''));
  on('[data-q]', function (c) { picked = c.getAttribute('data-q'); $$('[data-q]', s).forEach(function (x) { x.classList.toggle('on', x === c); }); $('#pq', s).hidden = !!picked; if (!picked) { $('#pq', s).focus(); } }, s);
  function after() { s.remove(); delete cache.prompts; go('profile'); }
  on('#psv', async function (b) {
    var a = $('#pan', s).value.trim(), question = picked || $('#pq', s).value.trim();
    if (!question) { lxShake($('#pq', s)); return; }
    if (!a) { lxShake($('#pan', s)); return; }
    var slot = [0, 1, 2].filter(function (n) { return !used.some(function (x) { return x.position === n; }); })[0];
    b.disabled = true;
    if (await guard(function () { return api.savePrompt(old && old.id, slot, question, a); })) { after(); } else { b.disabled = false; }
  }, s);
  if ($('#prm', s)) { lxHold($('#prm', s), async function () { if (await guard(function () { return api.removePrompt(old.id); })) { after(); } }); }
}
