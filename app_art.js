'use strict';
/* Drawings and the interest list. Colours follow the theme. */
(function () {
  var C = 'var(--accent2)', S = 'var(--accent2-soft)', D = 'var(--card2)', T = 'var(--text)', W = 'var(--card)';
  function heart(x, y, k, fill) { return '<path transform="translate(' + x + ' ' + y + ') scale(' + k + ')" d="M0 9C-3 7-11 1-11-4.5A5.8 5.8 0 0 1 0-7.5 5.8 5.8 0 0 1 11-4.5C11 1 3 7 0 9z" style="fill:' + fill + '"/>'; }
  function spark(x, y, k) { return '<path transform="translate(' + x + ' ' + y + ') scale(' + k + ')" d="M0-10Q1.5-1.5 10 0Q1.5 1.5 0 10Q-1.5 1.5-10 0Q-1.5-1.5 0-10z" style="fill:' + C + '"/>'; }
  function svg(body) { return '<svg class="art" viewBox="0 0 260 180" aria-hidden="true"><circle cx="130" cy="92" r="82" style="fill:' + S + '"/>' + body + '</svg>'; }
  function person(x, y, r, a) { return '<g transform="translate(' + x + ' ' + y + ') rotate(' + a + ')"><rect x="-38" y="-52" width="76" height="104" rx="14" style="fill:' + W + '" stroke-width="3" stroke="' + T + '"/><circle cy="-14" r="17" style="fill:' + r + '"/><path d="M-26 36c0-36 52-36 52 0z" style="fill:' + r + '"/></g>'; }
  function note(x,y,k){return '<g transform="translate('+x+' '+y+') scale('+k+')" style="fill:'+C+'"><ellipse cx="-6" cy="10" rx="7" ry="5.5"/><path d="M-1 10V-16l14 5v7l-10-3.5V10z"/></g>';}
  var ART = {
    nosongs: '<circle cx="122" cy="96" r="58" style="fill:#262220" stroke="' + T + '" stroke-width="3"/><g fill="none" stroke="#fff" stroke-opacity=".18" stroke-width="2"><circle cx="122" cy="96" r="47"/><circle cx="122" cy="96" r="38"/></g><circle cx="122" cy="96" r="27" style="fill:' + C + '"/><g fill="none" stroke="#fff" stroke-width="3.5" stroke-linecap="round"><path d="M109 90q4 4 8 0M127 90q4 4 8 0M113 110q9-8 18 0"/></g>' + note(196, 52, 1.2) + note(48, 58, .85) + note(210, 122, .75) + spark(42, 128, .7) + spark(168, 24, .6),
    hero: person(92, 94, D, -10) + person(168, 94, S, 10) + '<circle cx="130" cy="112" r="23" style="fill:' + C + '"/>' + heart(130, 113, 1.15, '#fff') + spark(40, 46, .8) + spark(222, 38, 1.1) + heart(226, 132, .9, C) + heart(36, 132, .6, C),
    search: '<circle cx="118" cy="84" r="44" style="fill:' + W + '" stroke="' + T + '" stroke-width="6"/><path d="M150 117l34 34" stroke="' + T + '" stroke-width="11" stroke-linecap="round"/>' + heart(118, 85, 2.1, C) + spark(194, 52, 1) + spark(52, 138, .7),
    likes: heart(130, 98, 5.6, C) + heart(44, 76, 1.3, C) + heart(214, 74, 1.5, C) + heart(196, 138, 1.1, C) + spark(64, 132, 1) + spark(158, 30, .8),
    chats: '<path d="M48 40h112a14 14 0 0 1 14 14v42a14 14 0 0 1-14 14H88l-26 22v-22H48a14 14 0 0 1-14-14V54a14 14 0 0 1 14-14z" style="fill:' + W + '" stroke="' + T + '" stroke-width="3" stroke-linejoin="round"/><path d="M116 82h96a13 13 0 0 1 13 13v34a13 13 0 0 1-13 13h-10v20l-24-20h-62a13 13 0 0 1-13-13V95a13 13 0 0 1 13-13z" style="fill:' + C + '"/>' + heart(164, 113, 1.6, '#fff') + '<g style="fill:' + T + '"><circle cx="76" cy="75" r="5"/><circle cx="100" cy="75" r="5"/><circle cx="124" cy="75" r="5"/></g>',
    calm: '<path d="M130 34l56 20v42c0 34-24 54-56 64-32-10-56-30-56-64V54z" style="fill:' + W + '" stroke="' + T + '" stroke-width="3" stroke-linejoin="round"/><path d="M104 94l18 18 36-38" fill="none" stroke="' + C + '" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>' + spark(212, 46, 1) + spark(44, 128, .7),
    hello: person(130, 96, S, -4) + spark(62, 52, 1.2) + spark(206, 126, .9) + heart(200, 54, 1.6, C) + heart(58, 130, .9, C)
  };
  ART.wave = '<path d="M62 46h136a18 18 0 0 1 18 18v52a18 18 0 0 1-18 18h-52l-34 28v-28H62a18 18 0 0 1-18-18V64a18 18 0 0 1 18-18z" style="fill:' + W + '" stroke="' + T + '" stroke-width="3" stroke-dasharray="9 8" stroke-linejoin="round"/>' + heart(130, 92, 2.6, C) + spark(226, 40, 1) + spark(38, 142, .7);
  ART.bell = '<path d="M92 128V86a38 38 0 0 1 76 0v42l16 16H76z" style="fill:' + W + '" stroke="' + T + '" stroke-width="4" stroke-linejoin="round"/><path d="M116 156a15 15 0 0 0 28 0M130 48V34" fill="none" stroke="' + T + '" stroke-width="4" stroke-linecap="round"/>' + heart(130, 108, 2, C) + spark(198, 56, 1) + spark(58, 66, .8);
  function frame(inner) { return '<rect x="84" y="26" width="92" height="128" rx="46" style="fill:' + W + '" stroke="' + T + '" stroke-width="4"/>' + inner; }
  function face(x) { return '<g class="turn"><circle cx="' + x + '" cy="80" r="23" style="fill:' + S + '" stroke="' + T + '" stroke-width="3"/><g style="fill:' + T + '"><circle cx="' + (x - 8) + '" cy="77" r="2.8"/><circle cx="' + (x + 8) + '" cy="77" r="2.8"/></g><path d="M' + (x - 8) + ' 89q8 7 16 0" fill="none" stroke="' + T + '" stroke-width="2.6" stroke-linecap="round"/></g><path d="M102 140c0-36 56-36 56 0z" style="fill:' + C + '"/>'; }
  var line = ' fill="none" stroke="' + C + '" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"';
  ART.turn = frame(face(130)) + '<path d="M68 70q-22 22 0 44M62 70h8v9M192 70q22 22 0 44M198 70h-8v9"' + line + '/>' + spark(214, 40, .9) + spark(46, 144, .7);
  ART.waiting = frame(face(130)) + '<g transform="translate(180 128)"><circle r="30" style="fill:' + C + '" stroke="' + W + '" stroke-width="5"/><path class="hand" d="M0 0V-17" stroke="#fff" stroke-width="5" stroke-linecap="round"/><path d="M0 0h11" stroke="#fff" stroke-width="5" stroke-linecap="round"/></g>' + spark(52, 48, 1) + spark(216, 52, .7) + heart(50, 130, .9, C);
  ART.approved = '<g class="pop"><path d="M130 30l17 14 22-3 8 21 21 8-3 22 14 17-14 17 3 22-21 8-8 21-22-3-17 14-17-14-22 3-8-21-21-8 3-22-14-17 14-17-3-22 21-8 8-21 22 3z" transform="translate(130 92) scale(.78) translate(-130 -109)" style="fill:' + C + '" stroke="' + C + '" stroke-width="10" stroke-linejoin="round"/><path d="M104 93l18 18 35-37" fill="none" stroke="#fff" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/></g>' + spark(42, 50, 1.2) + spark(220, 38, .9) + spark(216, 142, 1.1) + heart(44, 130, 1.1, C) + heart(222, 92, .8, C) + heart(62, 90, .6, C);
  ART.retry = frame(face(130)) + '<g transform="translate(180 128)"><circle r="30" style="fill:' + C + '" stroke="' + W + '" stroke-width="5"/><path d="M11 -6a13 13 0 1 0 1 10M12 -15v10h-10" fill="none" stroke="#fff" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/></g>' + spark(52, 48, 1);
  window.art = function (n) { return svg(ART[n]); };
  window.emptyArt = function (n, text) { return '<div class="empty">' + art(n) + '<p>' + text + '</p></div>'; };
  window.NOPHOTO = '<svg class="nophoto" viewBox="0 0 300 400" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="300" height="400" style="fill:' + S + '"/><circle cx="150" cy="150" r="58" style="fill:' + C + '" opacity=".55"/><path d="M52 400c0-190 196-190 196 0z" style="fill:' + C + '" opacity=".55"/></svg>';

  /* stored in the database as the English key, shown in the chosen language */
  var I = {
    coffee: ['Coffee', 'القهوة', '<path d="M5 9h12v5a5 5 0 0 1-5 5h-2a5 5 0 0 1-5-5zM17 10h1a3 3 0 0 1 0 6h-1M8 3v3M12 3v3"/>'],
    books: ['Books', 'القراءة', '<path d="M4 5c3-1 6 0 8 2 2-2 5-3 8-2v13c-3-1-6 0-8 2-2-2-5-3-8-2zM12 7v13"/>'],
    music: ['Music', 'الموسيقى', '<circle cx="7" cy="18" r="3"/><circle cx="18" cy="16" r="3"/><path d="M10 18V6l11-2v12"/>'],
    movies: ['Movies', 'الأفلام', '<rect x="3" y="9" width="18" height="11" rx="2"/><path d="M3 9l2-5 16 3-1 2M9 5l2 4M15 6l2 3"/>'],
    travel: ['Travel', 'السفر', '<path d="M10 14L3 11l2-2 7 1 5-6c2-2 5 1 3 3l-6 5 1 7-2 2-3-7-4 3v-3z"/>'],
    sports: ['Sports', 'الرياضة', '<circle cx="12" cy="12" r="9"/><path d="M12 8l4 3-1.5 5h-5L8 11zM12 3v5M21 10l-5 1M18 19l-3.5-3M6 19l3.5-3M3 10l5 1"/>'],
    gym: ['Gym', 'الجيم', '<path d="M3 10v4M6 7v10M18 7v10M21 10v4M6 12h12"/>'],
    food: ['Food', 'الأكل', '<path d="M6 3v7a2 2 0 0 0 4 0V3M8 12v9M17 21V3c-3 2-4 6-3 10h3"/>'],
    cooking: ['Cooking', 'الطبخ', '<path d="M5 11h14v7a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3zM3 11h18M9 7c-1-2 1-2 0-4M14 7c-1-2 1-2 0-4"/>'],
    gaming: ['Gaming', 'الألعاب', '<path d="M7 7h10a5 5 0 0 1 5 6l-1 4a2.500 2.500 0 0 1-4 0l-2-2H9l-2 2a2.500 2.500 0 0 1-4 0l-1-4a5 5 0 0 1 5-6zM7 10v4M5 12h4M16 11h.01M18 13h.01"/>'],
    art: ['Art', 'الفن', '<path d="M12 3a9 9 0 1 0 0 18c2 0 2-2 1-3s0-3 2-3h3c2 0 3-1 3-3 0-5-4-9-9-9zM7 11h.01M10 7h.01M15 7h.01"/>'],
    photography: ['Photography', 'التصوير', '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.500"/>'],
    beach: ['Beach', 'البحر', '<path d="M2 17c3-2 5 2 8 0s5 2 8 0 3 0 4 0M2 21c3-2 5 2 8 0s5 2 8 0 3 0 4 0"/><circle cx="12" cy="8" r="4"/>'],
    nature: ['Nature', 'الطبيعة', '<path d="M5 19C4 9 10 4 20 4c0 10-5 16-15 15zM5 19l8-8"/>'],
    pets: ['Pets', 'الحيوانات', '<circle cx="6" cy="11" r="2"/><circle cx="10" cy="6" r="2"/><circle cx="15" cy="6" r="2"/><circle cx="19" cy="11" r="2"/><path d="M8 18c0-3 2-5 4.500-5s4.500 2 4.500 5-3 2-4.500 2-4.500 1-4.500-2z"/>'],
    tech: ['Tech', 'التكنولوجيا', '<rect x="4" y="5" width="16" height="11" rx="2"/><path d="M2 20h20"/>'],
    fashion: ['Fashion', 'الموضة', '<path d="M8 3L3 7l2 4 3-1v11h8V10l3 1 2-4-5-4c-1 3-7 3-8 0z"/>'],
    cars: ['Cars', 'العربيات', '<path d="M3 16v-4l2-5h14l2 5v4zM3 12h18M6 16v3M18 16v3"/>']
  };
  window.INTERESTS = Object.keys(I);
  window.interestName = function (k) { return I[k] ? I[k][lang === 'ar' ? 1 : 0] : k; };
  window.interestIcon = function (k) { return I[k] ? '<svg class="ic sm" viewBox="0 0 24 24" aria-hidden="true">' + I[k][2] + '</svg>' : ''; };
  window.interestTags = function (list) { return (list || []).map(function (k) { return '<span class="chip itag">' + interestIcon(k) + esc(interestName(k)) + '</span>'; }).join(''); };
}());

/* cities are stored as the English name, shown in the chosen language */
(function () {
  var L = [['Cairo', 'القاهرة'], ['Giza', 'الجيزة'], ['Alexandria', 'الإسكندرية'], ['New Cairo', 'القاهرة الجديدة'], ['6th of October', '6 أكتوبر'], ['Sheikh Zayed', 'الشيخ زايد'], ['Shubra El Kheima', 'شبرا الخيمة'],
    ['Aswan', 'أسوان'], ['Asyut', 'أسيوط'], ['Arish', 'العريش'], ['Banha', 'بنها'], ['Beni Suef', 'بني سويف'], ['Damanhur', 'دمنهور'], ['Damietta', 'دمياط'], ['Faiyum', 'الفيوم'], ['Hurghada', 'الغردقة'], ['Ismailia', 'الإسماعيلية'],
    ['Kafr El Sheikh', 'كفر الشيخ'], ['Luxor', 'الأقصر'], ['Mansoura', 'المنصورة'], ['Marsa Matruh', 'مرسى مطروح'], ['Minya', 'المنيا'], ['Port Said', 'بورسعيد'], ['Qena', 'قنا'], ['Sharm El Sheikh', 'شرم الشيخ'],
    ['Shibin El Kom', 'شبين الكوم'], ['Sohag', 'سوهاج'], ['Suez', 'السويس'], ['Tanta', 'طنطا'], ['Zagazig', 'الزقازيق']];
  window.CITIES = L.map(function (x) { return x[0]; });
  window.cityName = function (k) { var c = L.filter(function (x) { return x[0] === k; })[0]; return c ? c[lang === 'ar' ? 1 : 0] : (k || ''); };
  window.cityField = function (id, label, value) {
    return '<label for="' + id + '">' + esc(t(label)) + '</label><select id="' + id + '"><option value="">' + esc(t('choosecity')) + '</option>' +
      L.map(function (x) { return '<option value="' + x[0] + '"' + (x[0] === value ? ' selected' : '') + '>' + esc(cityName(x[0])) + '</option>'; }).join('') + '</select>';
  };
}());
