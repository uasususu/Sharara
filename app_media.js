'use strict';
/* Photos and voice notes in chat. Files live in a private bucket and are opened with short-lived links. */
var MEDIA_DAYS = 30, VOICE_MAX = 60;
var mediaLinks = {};
function mediaLink(path) {
  var hit = mediaLinks[path];
  if (hit && hit.until > Date.now()) { return Promise.resolve(hit.url); }
  return api.mediaUrl(path).then(function (url) { mediaLinks[path] = { url: url, until: Date.now() + 50 * 60000 }; return url; });
}
function clock(s) { s = Math.round(s); return Math.floor(s / 60) + ':' + (s % 60 < 10 ? '0' : '') + (s % 60); }

var voice = null, voicePath = null;
function voicePaint() {
  $$('[data-voice]').forEach(function (b) {
    var mine = b.getAttribute('data-voice') === voicePath && voice && !voice.paused;
    b.classList.toggle('on', mine);
    var secs = Number(b.getAttribute('data-secs')) || 1;
    $('.vfill', b).style.width = mine ? Math.min(100, voice.currentTime / secs * 100) + '%' : '0';
    $('small', b).textContent = clock(mine ? voice.currentTime : secs);
  });
}
function voiceStop() { if (voice) { voice.pause(); } voicePath = null; voicePaint(); }
function voicePlay(path) {
  var again = voicePath === path;
  voiceStop();
  if (again) { return; }
  if (!voice) {
    voice = new Audio();
    ['timeupdate', 'playing', 'pause'].forEach(function (e) { voice.addEventListener(e, voicePaint); });
    voice.addEventListener('ended', voiceStop);
  }
  voicePath = path;
  var link = mediaLinks[path] ? Promise.resolve(mediaLinks[path].url) : mediaLink(path);
  link.then(function (url) { if (voicePath === path) { voice.src = url; return voice.play(); } }).catch(function () { voiceStop(); toast(t('error')); });
}

/* what goes inside a bubble instead of text */
function mediaHtml(x) {
  function note(key) { return '<span class="mnote">' + esc(t(key)) + '</span>'; }
  if (x.kind === 'removed') { return note('m_removed'); }
  if (!x.pending && Date.now() - new Date(x.at).getTime() > MEDIA_DAYS * 86400000) { return note('m_gone'); }
  if (x.kind === 'voice') {
    return '<button type="button" class="voice" data-voice="' + esc(x.path || '') + '" data-secs="' + Number(x.secs || 0) + '"' + (x.pending ? ' disabled' : '') + ' aria-label="' + esc(t('m_voice')) + '"><i class="vplay"></i><span class="vline"><span class="vfill"></span></span><small>' + clock(x.secs || 0) + '</small></button>';
  }
  if (!x.mine && !x.ok) { return note('m_wait'); }
  var src = x.local || (mediaLinks[x.path] && mediaLinks[x.path].url) || '';
  return '<span class="mphoto"><img alt="' + esc(t('m_photo')) + '" data-path="' + esc(x.path || '') + '"' + (src ? ' src="' + esc(src) + '"' : '') + '>' + (x.mine && !x.ok ? '<em>' + esc(t('checking')) + '</em>' : '') + '</span>';
}
function mediaBind(box) {
  $$('.mphoto img', box).forEach(function (img) {
    if (!img.getAttribute('src') && img.getAttribute('data-path')) { mediaLink(img.getAttribute('data-path')).then(function (u) { img.src = u; }).catch(function () {}); }
    img.parentNode.addEventListener('click', function () {
      if (!img.src) { return; }
      var o = document.createElement('button');
      o.type = 'button'; o.className = 'mfull'; o.setAttribute('aria-label', 'close');
      o.innerHTML = '<img alt="" src="' + esc(img.src) + '">';
      o.addEventListener('click', function () { o.remove(); });
      document.body.appendChild(o);
    });
  });
  $$('[data-voice]', box).forEach(function (b) { b.addEventListener('click', function () { voicePlay(b.getAttribute('data-voice')); }); });
  voicePaint();
}

/* records one voice note; done(blob, seconds) on send, nothing on cancel */
function recorder(done, changed) {
  var rec = null, parts = [], started = 0, tick = null, keep = false, asking = false, gone = false;
  function finish(send) {
    keep = send;
    clearInterval(tick);
    if (rec && rec.state !== 'inactive') { rec.stop(); }
  }
  return {
    start: async function () {
      if (rec || asking) { return; }
      if (!window.MediaRecorder || !navigator.mediaDevices) { toast(t('m_nomic')); return; }
      var stream;
      asking = true;
      try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); }
      catch (e) { toast(t('m_nomic')); return; }
      finally { asking = false; }
      var type = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus'].filter(function (k) { return MediaRecorder.isTypeSupported(k); })[0];
      if (gone || !type) { stream.getTracks().forEach(function (k) { k.stop(); }); if (!gone) { toast(t('m_nomic')); } return; }
      voiceStop();
      parts = []; keep = false;
      rec = new MediaRecorder(stream, { mimeType: type, audioBitsPerSecond: 24000 });
      rec.ondataavailable = function (e) { if (e.data.size) { parts.push(e.data); } };
      rec.onstop = function () {
        stream.getTracks().forEach(function (k) { k.stop(); });
        var secs = Math.min(VOICE_MAX, Math.round((Date.now() - started) / 1000)), mime = type.split(';')[0];
        rec = null;
        changed(null);
        if (keep && secs >= 1) { done(new Blob(parts, { type: mime }), secs); }
      };
      started = Date.now();
      rec.start();
      changed(0);
      tick = setInterval(function () { var s = (Date.now() - started) / 1000; changed(s); if (s >= VOICE_MAX) { finish(true); } }, 250);
    },
    active: function () { return !!rec; },
    send: function () { finish(true); },
    cancel: function () { finish(false); },
    end: function () { gone = true; finish(false); }
  };
}
