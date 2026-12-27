'use strict';
/* All database access lives here. Open index.html?demo to use sample data. */
(function () {
  var C = window.CONFIG;
  var DEMO = /[?&]demo/.test(location.search);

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
    return {
      async session() { var s = (await sb.auth.getSession()).data.session; me = s ? s.user.id : null; return s ? { id: me, email: s.user.email, provider: (s.user.app_metadata || {}).provider } : null; },
      google: function () { return q(sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin + location.pathname } })); },
      magic: function (email) { return q(sb.auth.signInWithOtp({ email: email, options: { emailRedirectTo: location.origin + location.pathname } })); },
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
      saveFilters: function (f) { return q(sb.from('profile_private').update({ interested_in: f.interested_in, min_age: f.min_age, max_age: f.max_age, max_distance_km: f.max_distance_km }).eq('user_id', me)); },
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
          photos: await q(sb.from('photos').select('*').eq('user_id', id).order('position')),
          prompts: await q(sb.from('prompts').select('*').eq('user_id', id).order('position'))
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
        return { premium: premium, roses: ent.roses || 0, boosts: ent.boosts || 0, count: rows.length, people: rows.map(function (r) { return p[r.liker_id]; }).filter(Boolean) };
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
        if (position === 0) { await sb.from('profiles').update({ thumb_url: url }).eq('id', me); }
      },
      async savePrompt(question, answer) {
        await q(sb.from('prompts').delete().eq('user_id', me));
        if (answer) { await q(sb.from('prompts').insert({ user_id: me, position: 0, question: question, answer: answer })); }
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

  /* ---------- sample data ---------- */
  function demo() {
    function pic(n, c) { return 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="300" height="400"><rect width="300" height="400" fill="' + c + '"/><circle cx="150" cy="150" r="62" fill="#f1d3b8"/><path d="M50 400c0-200 200-200 200 0" fill="#3a2a25"/></svg>'); }
    var colors = ['#c98a6b', '#7fa3b8', '#9aa77c', '#b794a8', '#d2a95f', '#8b8fb5'];
    var people = ['Maya', 'Salma', 'Nour', 'Laila', 'Farida', 'Hana'].map(function (n, i) { return { id: 'p' + i, name: n, age: 23 + i, city: i % 2 ? 'Cairo' : 'Alexandria', bio: 'Coffee, books and long walks by the sea.', interests: ['books', 'coffee'], thumb_url: pic(i, colors[i]), is_verified: i % 3 === 0 }; });
    var mine = { id: 'me', name: 'Omar', age: 26, birthdate: '2000-04-02', city: 'Alexandria', bio: 'Architect and espresso fan.', interests: ['vinyl', 'coffee'], gender: 'man', interested_in: ['woman'], min_age: 18, max_age: 35, max_distance_km: 25 };
    var chat = [{ body: 'Hey! Love your bookshop prompt', mine: false }, { body: 'Thanks! Have you been to the one near Stanley Bridge?', mine: true, read: true }];
    var seen = [], blockedIds = [], photos = [{ url: pic(9, '#a5643f') }];
    var now = new Date().toISOString();
    people.forEach(function (p, i) { p.distance_km = 2 + i; p.last_active_at = i % 3 === 2 ? '2026-01-01' : now; });
    chat.forEach(function (x) { x.at = now; });
    var find = function (id) { return people.filter(function (p) { return p.id === id; })[0]; };
    var ok = async function () {};
    return {
      session: async function () { return { id: 'me', email: 'omar@example.com' }; }, google: ok, magic: ok, logout: ok,
      me: async function () { return mine; }, saveMe: async function (d) { Object.assign(mine, d); }, saveFilters: async function (f) { Object.assign(mine, f); },
      discover: async function (f) { return people.filter(function (p) { return seen.indexOf(p.id) < 0 && blockedIds.indexOf(p.id) < 0 && p.age >= f.min_age && p.age <= f.max_age; }); },
      picks: async function () { return ['p1', 'p3']; },
      details: async function (id) { var p = find(id); return { photos: p ? [{ url: p.thumb_url }] : photos, prompts: [{ question: 'My ideal Sunday…', answer: 'Coffee in Bahari and a long stroll.' }] }; },
      like: async function (id) { seen.push(id); return id === 'p0' || id === 'p1' ? 'm-' + id : null; }, pass: async function (id) { seen.push(id); },
      likes: async function () { return { premium: false, roses: 3, boosts: 1, count: 4, people: [] }; },
      matches: async function () { return blockedIds.indexOf('p0') < 0 ? [{ id: 'm-p0', person: people[0] }] : []; },
      messages: async function () { return chat.slice(); }, send: async function (m, b) { chat.push({ body: b, mine: true, at: new Date().toISOString() }); },
      block: async function (id) { blockedIds.push(id); }, unblock: async function (id) { blockedIds.splice(blockedIds.indexOf(id), 1); },
      blocked: async function () { return blockedIds.map(find); }, report: ok,
      activity: async function () { return [{ type: 'like', created_at: new Date().toISOString() }, { type: 'match', created_at: new Date().toISOString() }]; },
      addPhoto: async function (blob) { photos.push({ url: URL.createObjectURL(blob) }); }, savePrompt: ok, verify: ok, active: ok, remove: ok
    };
  }

  window.DEMO = DEMO;
  window.ageFrom = ageFrom;
  window.api = DEMO ? demo() : real();
}());
