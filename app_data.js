'use strict';
/* All database access lives here. It follows the database's own rules:
   only the columns it allows, and its functions for feed, likes and verification. */
(function () {
  var C = window.CONFIG;

  function ageFrom(d) {
    var b = new Date(d), n = new Date(), a = n.getFullYear() - b.getFullYear();
    if (n.getMonth() < b.getMonth() || (n.getMonth() === b.getMonth() && n.getDate() < b.getDate())) { a--; }
    return a;
  }

  var sb = window.supabase.createClient(C.SUPABASE_URL, C.SUPABASE_ANON_KEY);
  var me = null;
  async function q(p) { var r = await p; if (r.error) { throw r.error; } return r.data; }
  async function ids(table, mine, other) {
    var rows = await q(sb.from(table).select(other).eq(mine, me));
    return rows.map(function (r) { return r[other]; });
  }
  async function profilesById(list) {
    if (!list.length) { return {}; }
    var out = {};
    (await q(sb.from('profiles').select('*').in('id', list))).forEach(function (p) { out[p.id] = p; });
    return out;
  }
  /* 10x13 pixel copy of the main photo: enough for a teaser, too small to recognise anyone */
  async function tiny(blob) {
    var bmp = await createImageBitmap(blob), c = document.createElement('canvas');
    c.width = 10; c.height = 13;
    var k = Math.max(c.width / bmp.width, c.height / bmp.height);
    c.getContext('2d').drawImage(bmp, (c.width - bmp.width * k) / 2, (c.height - bmp.height * k) / 2, bmp.width * k, bmp.height * k);
    return c.toDataURL('image/webp', 0.5);
  }
  /* profile photos get a new name on every upload, so phones can keep them for a year */
  function put(bucket, path, blob) { return q(sb.storage.from(bucket).upload(path, blob, { contentType: 'image/webp', cacheControl: bucket === C.PHOTO_BUCKET ? '31536000' : '3600' })); }

  /* asks the checker to run now; if this fails, its own schedule still picks the picture up */
  function checkNow() { try { sb.functions.invoke('check-now').catch(function () {}); } catch (e) {} }

  window.ageFrom = ageFrom;
  var trending = null;
  window.api = {
    async session() { var s = (await sb.auth.getSession()).data.session; me = s ? s.user.id : null; return s ? { id: me, email: s.user.email } : null; },
    login: function (email, password) { return q(sb.auth.signInWithPassword({ email: email, password: password })); },
    signup: function (email, password) { return q(sb.auth.signUp({ email: email, password: password })); },
    logout: function () { return sb.auth.signOut(); },
    async me() {
      var p = await q(sb.from('profiles').select('*').eq('id', me).maybeSingle());
      var v = await q(sb.from('profile_private').select('birthdate,gender,interested_in,min_age,max_age,max_distance_km,same_religion,min_height,max_height').eq('user_id', me).maybeSingle());
      return p && v ? Object.assign({}, p, v) : null;
    },
    /* age, photo and verified status are filled in by the database. Birthdate can only be set once. */
    async saveMe(d) {
      var prof = { name: d.name, city: d.city, bio: d.bio, interests: d.interests, religion: d.religion, height_cm: d.height_cm };
      var has = await q(sb.from('profiles').select('id').eq('id', me).maybeSingle());
      await q(has ? sb.from('profiles').update(prof).eq('id', me) : sb.from('profiles').insert(Object.assign({ id: me }, prof)));
      var priv = await q(sb.from('profile_private').select('user_id').eq('user_id', me).maybeSingle());
      var pref = { gender: d.gender, interested_in: d.interested_in, same_religion: d.same_religion };
      await q(priv ? sb.from('profile_private').update(pref).eq('user_id', me) : sb.from('profile_private').insert(Object.assign({ user_id: me, birthdate: d.birthdate }, pref)));
    },
    saveFilters: function (f) { return q(sb.from('profile_private').update({ interested_in: f.interested_in, min_age: f.min_age, max_age: f.max_age, max_distance_km: f.max_distance_km, same_religion: f.same_religion, min_height: f.min_height, max_height: f.max_height }).eq('user_id', me)); },
    /* today's free rose and this week's free boost are topped up by the database */
    extras: async function () { var r = await q(sb.rpc('my_extras')); return (r && r[0]) || { roses: 0, boosts: 0, boost_until: null }; },
    boost: function () { return q(sb.rpc('activate_boost')); },
    async discover(filter, search) {
      var rows = await q(sb.rpc('get_discover_feed', { p_filter: filter, p_search: search || null, p_limit: 20 }));
      return rows || [];
    },
    async searchSongs(term) {
      var r = await fetch('https://itunes.apple.com/search?media=music&entity=song&limit=10&country=eg&term=' + encodeURIComponent(term));
      if (!r.ok) { throw new Error(r.status); }
      return ((await r.json()).results || []).filter(function (x) { return x.previewUrl && x.artworkUrl100 && x.trackViewUrl && x.trackName && x.artistName; }).map(function (x) {
        return { t: x.trackName.slice(0, 150), a: x.artistName.slice(0, 150), art: x.artworkUrl100.replace('100x100', '200x200'), preview: x.previewUrl, url: x.trackViewUrl, x: x.trackExplicitness === 'explicit' };
      });
    },
    suggestedSongs: async function () { return (await q(sb.rpc('song_suggestions'))) || []; },
    /* Apple's public chart for Egypt; kept for the visit so it is asked for once */
    trendingSongs: async function () {
      if (trending) { return trending; }
      var r = await fetch('https://itunes.apple.com/eg/rss/topsongs/limit=15/json');
      if (!r.ok) { throw new Error(r.status); }
      var list = ((await r.json()).feed || {}).entry || [];
      var rows = [].concat(list).map(function (e) {
        var links = [].concat(e.link || []).map(function (l) { return l.attributes || {}; });
        var pre = links.filter(function (l) { return /^audio/.test(l.type || ''); })[0];
        var page = links.filter(function (l) { return l.rel === 'alternate'; })[0];
        var art = [].concat(e['im:image'] || []).pop();
        if (!pre || !page || !art || !e['im:name'] || !e['im:artist']) { return null; }
        return { t: e['im:name'].label.slice(0, 150), a: e['im:artist'].label.slice(0, 150), art: art.label.replace(/\/\d+x\d+(bb)?\./, '/200x200bb.'), preview: pre.href, url: page.href,
          x: ((e['im:contentAdvisoryRating'] || {}).label || '') === 'Explicit' };
      }).filter(Boolean);
      if (rows.length) { trending = rows; }
      return rows;
    },
    setSong: function (song) { return q(sb.from('profiles').update({ song: song }).eq('id', me)); },
    async person(id) {
      sb.rpc('record_view', { target: id }).then(function () {}, function () {});
      var p = await q(sb.from('profiles').select('*').eq('id', id).maybeSingle());
      var prompts = await q(sb.from('prompts').select('*').eq('user_id', id).order('position'));
      return { profile: p || {}, prompts: prompts, photos: await q(sb.from('photos').select('*').eq('user_id', id).order('position')) };
    },
    async photos() { return q(sb.from('photos').select('*').eq('user_id', me).order('position')); },
    async like(id, kind, note) {
      await q(sb.from('likes').insert(Object.assign({ liker_id: me, liked_id: id, kind: kind }, note || {})));
      var m = await q(sb.from('matches').select('id').or('and(user_a.eq.' + me + ',user_b.eq.' + id + '),and(user_a.eq.' + id + ',user_b.eq.' + me + ')'));
      return m.length ? m[0].id : null;
    },
    pass: function (id) { return q(sb.from('passes').insert({ user_id: me, passed_id: id })); },
    /* the database never tells anyone who liked them, only a blurred preview */
    async likes() {
      var rows = await q(sb.rpc('get_likes_preview')) || [];
      var total = await q(sb.rpc('get_likes_count'));
      return { count: total, blurs: rows.map(function (r) { return r.blur_data; }), roses: rows.map(function (r) { return !!r.is_rose; }), notes: rows.map(function (r) { return r.note || ''; }) };
    },
    /* who you've liked and are still waiting on: matches, passes and unmatches drop out */
    async sentLikes() {
      var rows = await q(sb.from('likes').select('liked_id,kind,comment,created_at').eq('liker_id', me).order('created_at', { ascending: false }).limit(200));
      if (!rows.length) { return []; }
      var gone = {};
      (await q(sb.from('matches').select('*').or('user_a.eq.' + me + ',user_b.eq.' + me))).forEach(function (m) { gone[m.user_a === me ? m.user_b : m.user_a] = true; });
      (await q(sb.from('passes').select('passed_id').eq('user_id', me))).forEach(function (x) { gone[x.passed_id] = true; });
      (await q(sb.from('notifications').select('actor_id').eq('user_id', me).eq('type', 'unmatch'))).forEach(function (x) { gone[x.actor_id] = true; });
      var p = await profilesById(rows.map(function (r) { return r.liked_id; }).filter(function (id) { return !gone[id]; }));
      return rows.filter(function (r) { return p[r.liked_id] && !gone[r.liked_id]; }).map(function (r) { return { person: p[r.liked_id], rose: r.kind === 'rose', note: r.comment || '', at: r.created_at }; });
    },
    async matches() {
      var rows = await q(sb.from('matches').select('*').or('user_a.eq.' + me + ',user_b.eq.' + me).order('created_at', { ascending: false }));
      var other = function (m) { return m.user_a === me ? m.user_b : m.user_a; };
      var p = await profilesById(rows.map(other));
      var last = {}, unread = {};
      if (rows.length) {
        (await q(sb.from('messages').select('match_id,sender_id,body,read_at,created_at,media_kind').in('match_id', rows.map(function (m) { return m.id; })).order('created_at', { ascending: false }).limit(500))).forEach(function (x) {
          if (!last[x.match_id] || x.created_at > last[x.match_id].at) { last[x.match_id] = { body: x.media_kind ? t(x.media_kind === 'voice' ? 'm_voice' : x.media_kind === 'photo' ? 'm_photo' : 'm_removed') : x.body, mine: x.sender_id === me, at: x.created_at }; }
          if (x.sender_id !== me && !x.read_at) { unread[x.match_id] = true; }
        });
      }
      var out = rows.filter(function (m) { return p[other(m)]; }).map(function (m) { return { id: m.id, person: p[other(m)], last: last[m.id] || null, unread: !!unread[m.id], at: last[m.id] ? last[m.id].at : m.created_at }; });
      return out.sort(function (a, b) { return a.at < b.at ? 1 : -1; });
    },
    async messages(match) {
      var rows = await q(sb.from('messages').select('*').eq('match_id', match).order('created_at', { ascending: false }).limit(300));
      if (rows.some(function (m) { return m.sender_id !== me && !m.read_at; })) {
        await q(sb.from('messages').update({ read_at: new Date().toISOString() }).eq('match_id', match).neq('sender_id', me).is('read_at', null));
      }
      return rows.reverse().map(function (m) { return { body: m.body, kind: m.media_kind, path: m.media_path, secs: m.media_secs, ok: m.media_ok, mine: m.sender_id === me, read: !!m.read_at, at: m.created_at }; });
    },
    prompts: async function () { return q(sb.from('prompts').select('*').eq('user_id', me).order('position')); },
    savePrompt: function (old, position, question, answer) {
      return old ? q(sb.from('prompts').update({ question: question, answer: answer }).eq('id', old)) : q(sb.from('prompts').insert({ user_id: me, position: position, question: question, answer: answer }));
    },
    removePrompt: function (id) { return q(sb.from('prompts').delete().eq('id', id)); },
    setMainPhoto: function (id) { return q(sb.rpc('set_main_photo', { p_photo: id })); },
    setLocation: function (lng, lat) { return q(sb.rpc('set_my_location', { lng: lng, lat: lat })); },
    clearLocation: function () { return q(sb.rpc('clear_my_location')); },
    unmatch: async function (match, id) {
      await q(sb.from('matches').delete().eq('id', match));
      try { await q(sb.from('passes').insert({ user_id: me, passed_id: id })); } catch (e) { /* already there */ }
      return true;
    },
    isAdmin: function () { return q(sb.rpc('is_admin')); },
    adminReports: async function () { return await q(sb.rpc('admin_reports')) || []; },
    adminResolve: function (id, suspend) { return q(sb.rpc('admin_resolve', { p_id: id, p_suspend: suspend })); },
    adminSuspended: async function () { return await q(sb.rpc('admin_suspended')) || []; },
    adminUnsuspend: function (id) { return q(sb.rpc('admin_unsuspend', { p_user: id })); },
    /* "is typing" goes straight between the two phones and is never stored */
    typing: function (match, heard) {
      if (!sb.channel) { return { ping: function () {}, stop: function () {} }; }
      var c = sb.channel('typing:' + match), sent = 0;
      c.on('broadcast', { event: 'typing' }, function (m) { if (m.payload && m.payload.by !== me) { heard(); } }).subscribe();
      return {
        ping: function () { if (Date.now() - sent > 2000) { sent = Date.now(); c.send({ type: 'broadcast', event: 'typing', payload: { by: me } }); } },
        stop: function () { sb.removeChannel(c); }
      };
    },
    send: function (match, body) { return q(sb.from('messages').insert({ match_id: match, sender_id: me, body: body })); },
    sendMedia: async function (match, kind, blob, secs) {
      var ext = { 'image/webp': 'webp', 'image/jpeg': 'jpg', 'audio/webm': 'webm', 'audio/mp4': 'm4a', 'audio/ogg': 'ogg' }[blob.type];
      if (!ext) { throw new Error(t('error')); }
      var path = match + '/' + me + '/' + Date.now() + '.' + ext;
      await q(sb.storage.from('chat-media').upload(path, blob, { contentType: blob.type, cacheControl: '3600' }));
      await q(sb.from('messages').insert({ match_id: match, sender_id: me, body: '[' + kind + ']', media_kind: kind, media_path: path, media_secs: secs || null }));
      if (kind === 'photo') { checkNow(); }
    },
    mediaUrl: async function (path) { return (await q(sb.storage.from('chat-media').createSignedUrl(path, 3600))).signedUrl; },
    block: function (id) { return q(sb.from('blocks').insert({ blocker_id: me, blocked_id: id })); },
    unblock: function (id) { return q(sb.from('blocks').delete().eq('blocker_id', me).eq('blocked_id', id)); },
    /* blocked profiles are hidden by the database, so only the date can be shown */
    async blocked() { return q(sb.from('blocks').select('blocked_id,created_at').eq('blocker_id', me)); },
    report: async function (id, reason, kind) {
      try { return await q(sb.from('reports').insert({ reporter_id: me, reported_id: id, reason: reason, kind: kind })); }
      catch (e) { throw /report limit/.test((e && e.message) || '') ? new Error(t('reportlimit')) : e; }
    },
    async activity() { return q(sb.from('notifications').select('type,created_at,read_at').eq('user_id', me).order('created_at', { ascending: false }).limit(30)); },
    seenActivity: function () { return q(sb.from('notifications').update({ read_at: new Date().toISOString() }).eq('user_id', me).is('read_at', null)); },
    async addPhoto(blob, position) {
      var path = me + '/' + Date.now() + '.webp';
      await put(C.PHOTO_BUCKET, path, blob);
      var url = sb.storage.from(C.PHOTO_BUCKET).getPublicUrl(path).data.publicUrl;
      try { await q(sb.from('photos').insert({ user_id: me, position: position, url: url, thumb_url: url, blur_data: await tiny(blob) })); }
      catch (e) { await sb.storage.from(C.PHOTO_BUCKET).remove([path]); throw e; }
      checkNow();
    },
    savePush: function (token, l) { return q(sb.rpc('save_push_token', { p_token: token, p_lang: l })); },
    removePush: function (token) { return q(sb.rpc('remove_push_token', { p_token: token })); },
    /* next = the photo that becomes the main one, when the main one is removed */
    async removePhoto(photo, next) {
      await q(sb.from('photos').delete().eq('id', photo.id));
      if (next) { await q(sb.from('photos').update({ position: 0 }).eq('id', next.id)); }
      var file = photo.url.split('/' + C.PHOTO_BUCKET + '/')[1];
      if (file) { await sb.storage.from(C.PHOTO_BUCKET).remove([file]); }
    },
    /* the database picks the pose and the file name */
    startVerify: async function () { var r = await q(sb.rpc('start_verification')); return r[0]; },
    sendSelfie: async function (path, blob) { await put(C.VERIFY_BUCKET, path, blob); checkNow(); },
    verification: async function (id) { var r = await q(sb.from('verification_requests').select('status,created_at').eq('id', id)); return r[0] || null; },
    active: function () { return sb.rpc('touch_active').then(function () {}, function () {}); },
    /* needs the delete_my_account database function */
    async remove() {
      var mine = await q(sb.from('photos').select('url').eq('user_id', me));
      await q(sb.rpc('delete_my_account'));
      var files = mine.map(function (x) { return x.url.split('/' + C.PHOTO_BUCKET + '/')[1]; }).filter(Boolean);
      if (files.length) { await sb.storage.from(C.PHOTO_BUCKET).remove(files); }
    }
  };
}());
