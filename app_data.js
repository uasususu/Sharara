'use strict';
/* All database access lives here. */
(function () {
  var C = window.CONFIG;

  function ageFrom(d) {
    var b = new Date(d), n = new Date(), a = n.getFullYear() - b.getFullYear();
    if (n.getMonth() < b.getMonth() || (n.getMonth() === b.getMonth() && n.getDate() < b.getDate())) { a--; }
    return a;
  }

  /* ---------- real database ---------- */
  function real() {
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
    async function upload(bucket, blob) {
      var path = me + '/' + Date.now() + '.jpg';
      await q(sb.storage.from(bucket).upload(path, blob, { contentType: 'image/jpeg' }));
      return path;
    }
    /* 10x13 pixel copy of the main photo: enough for a teaser, too small to recognise anyone */
    async function tiny(blob) {
      var bmp = await createImageBitmap(blob), c = document.createElement('canvas');
      c.width = 10; c.height = 13;
      var k = Math.max(c.width / bmp.width, c.height / bmp.height);
      c.getContext('2d').drawImage(bmp, (c.width - bmp.width * k) / 2, (c.height - bmp.height * k) / 2, bmp.width * k, bmp.height * k);
      return c.toDataURL('image/jpeg', 0.6);
    }
    return {
      async session() { var s = (await sb.auth.getSession()).data.session; me = s ? s.user.id : null; return s ? { id: me, email: s.user.email, provider: (s.user.app_metadata || {}).provider } : null; },
      login: function (email, password) { return q(sb.auth.signInWithPassword({ email: email, password: password })); },
      signup: function (email, password) { return q(sb.auth.signUp({ email: email, password: password })); },
      logout: function () { return sb.auth.signOut(); },
      async me() {
        var p = await q(sb.from('profiles').select('*').eq('id', me).maybeSingle());
        var v = await q(sb.from('profile_private').select('birthdate,gender,interested_in,min_age,max_age,max_distance_km').eq('user_id', me).maybeSingle());
        return p && v ? Object.assign({}, p, v) : null;
      },
      async saveMe(d) {
        await q(sb.from('profiles').upsert({ id: me, name: d.name, age: ageFrom(d.birthdate), city: d.city, bio: d.bio, interests: d.interests }));
        await q(sb.from('profile_private').upsert({ user_id: me, birthdate: d.birthdate, gender: d.gender, interested_in: d.interested_in }));
      },
      saveFilters: function (f) { return q(sb.from('profile_private').update({ interested_in: f.interested_in, min_age: f.min_age, max_age: f.max_age }).eq('user_id', me)); },
      async discover(f) {
        /* Best: a database function "discover" that filters by gender and distance. Falls back to a simple list. */
        var r = await sb.rpc('discover');
        var rows = r.error ? await q(sb.from('profiles').select('*').neq('id', me).gte('age', f.min_age).lte('age', f.max_age).order('last_active_at', { ascending: false }).limit(60)) : r.data;
        var hide = [me].concat(await ids('likes', 'liker_id', 'liked_id'), await ids('passes', 'user_id', 'passed_id'), await ids('blocks', 'blocker_id', 'blocked_id'));
        return rows.filter(function (p) { return hide.indexOf(p.id) < 0 && p.age >= f.min_age && p.age <= f.max_age; });
      },
      async picks() { var l = (await q(sb.from('daily_picks').select('pick_id').eq('user_id', me))).map(function (r) { return r.pick_id; }); return l; },
      async details(id) {
        return {
          photos: await q(sb.from('photos').select('*').eq('user_id', id).order('position'))
        };
      },
      async like(id, kind) {
        await q(sb.from('likes').insert({ liker_id: me, liked_id: id, kind: kind }));
        var m = await q(sb.from('matches').select('id').or('and(user_a.eq.' + me + ',user_b.eq.' + id + '),and(user_a.eq.' + id + ',user_b.eq.' + me + ')'));
        return m.length ? m[0].id : null;
      },
      pass: function (id) { return q(sb.from('passes').insert({ user_id: me, passed_id: id })); },
      async likes() {
        var rows = await q(sb.from('likes').select('liker_id,kind').eq('liked_id', me).order('created_at', { ascending: false }));
        var ent = await q(sb.from('entitlements').select('*').eq('user_id', me).maybeSingle()) || {};
        var premium = !!ent.premium_until && new Date(ent.premium_until) > new Date();
        var p = premium ? await profilesById(rows.map(function (r) { return r.liker_id; })) : {};
        var blurs = [];
        if (!premium && rows.length) { var b = await sb.rpc('liker_blurs'); if (!b.error && b.data) { blurs = b.data.map(function (x) { return x.blur_data; }); } }
        return { blurs: blurs, premium: premium, roses: ent.roses || 0, boosts: ent.boosts || 0, count: rows.length, people: rows.map(function (r) { return p[r.liker_id]; }).filter(Boolean) };
      },
      async matches() {
        var rows = await q(sb.from('matches').select('*').or('user_a.eq.' + me + ',user_b.eq.' + me).order('created_at', { ascending: false }));
        var other = function (m) { return m.user_a === me ? m.user_b : m.user_a; };
        var p = await profilesById(rows.map(other));
        var hidden = await ids('blocks', 'blocker_id', 'blocked_id');
        return rows.filter(function (m) { return p[other(m)] && hidden.indexOf(other(m)) < 0; }).map(function (m) { return { id: m.id, person: p[other(m)] }; });
      },
      async messages(match) {
        var rows = await q(sb.from('messages').select('*').eq('match_id', match).order('created_at').limit(300));
        return rows.map(function (m) { return { body: m.body, mine: m.sender_id === me, read: !!m.read_at, at: m.created_at }; });
      },
      send: function (match, body) { return q(sb.from('messages').insert({ match_id: match, sender_id: me, body: body })); },
      block: function (id) { return q(sb.from('blocks').insert({ blocker_id: me, blocked_id: id })); },
      unblock: function (id) { return q(sb.from('blocks').delete().eq('blocker_id', me).eq('blocked_id', id)); },
      async blocked() { var p = await profilesById(await ids('blocks', 'blocker_id', 'blocked_id')); return Object.keys(p).map(function (k) { return p[k]; }); },
      report: function (id, reason) { return q(sb.from('reports').insert({ reporter_id: me, reported_id: id, reason: reason })); },
      async activity() { return q(sb.from('notifications').select('type,created_at,read_at').eq('user_id', me).order('created_at', { ascending: false }).limit(30)); },
      async addPhoto(blob, position) {
        var path = await upload(C.PHOTO_BUCKET, blob);
        var url = sb.storage.from(C.PHOTO_BUCKET).getPublicUrl(path).data.publicUrl;
        await q(sb.from('photos').insert({ user_id: me, position: position, url: url, thumb_url: url }));
        if (position === 0) { await sb.from('profiles').update({ thumb_url: url, blur_data: await tiny(blob) }).eq('id', me); }
      },
      async verify(blob, pose) {
        var path = await upload(C.VERIFY_BUCKET, blob);
        await q(sb.from('verification_requests').insert({ user_id: me, pose: pose, selfie_path: path, status: 'pending' }));
      },
      active: function () { return sb.from('profiles').update({ last_active_at: new Date().toISOString() }).eq('id', me); },
      /* needs a database function that deletes the account and its files */
      remove: function () { return q(sb.rpc('delete_my_account')); }
    };
  }

  window.ageFrom = ageFrom;
  window.api = real();
}());
