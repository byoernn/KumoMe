// KumoMe – Profilbilder: eigene Figuren (japanische Fabelwesen, Tiere, Archetypen) + kombinierbare Dekorationen.
// Alles selbst gezeichnet (SVG, 100×100), keine fremden Grafiken. Profilwert: "figur.deko", z. B. "kitsune.sakura".
(function () {
  var INK = '#241f2e';
  function eye(cx, cy, s) { s = s || 1; return '<ellipse cx="' + cx + '" cy="' + cy + '" rx="' + 4.2 * s + '" ry="' + 5.4 * s + '" fill="' + INK + '"/><circle cx="' + (cx + 1.4 * s) + '" cy="' + (cy - 2 * s) + '" r="' + 1.7 * s + '" fill="#fff"/><circle cx="' + (cx - 1.3 * s) + '" cy="' + (cy + 2 * s) + '" r="' + 0.8 * s + '" fill="#fff" opacity=".7"/>'; }
  function eyes(y, s) { return eye(39, y || 58, s) + eye(61, y || 58, s); }
  function blush(y) { y = y || 67; return '<ellipse cx="30" cy="' + y + '" rx="5" ry="3" fill="#ff7a9a" opacity=".45"/><ellipse cx="70" cy="' + y + '" rx="5" ry="3" fill="#ff7a9a" opacity=".45"/>'; }
  function smile(y) { y = y || 69; return '<path d="M46 ' + y + 'q4 4 8 0" stroke="' + INK + '" stroke-width="2" fill="none" stroke-linecap="round"/>'; }
  function catMouth(y) { y = y || 68; return '<path d="M45 ' + y + 'q2.5 3 5 0q2.5 3 5 0" stroke="' + INK + '" stroke-width="1.8" fill="none" stroke-linecap="round"/>'; }
  function head(c, r) { return '<circle cx="50" cy="58" r="' + (r || 30) + '" fill="' + c + '"/>'; }
  function body(c, extra) { return '<ellipse cx="50" cy="106" rx="34" ry="20" fill="' + c + '"/>' + (extra || ''); }
  function skinFace() { return head('#f8d7bd') + eyes() + blush() + smile(); }

  var FIG = [
    ['kitsune', 'Kitsune', function () {
      return body('#f3f0ea', '<path d="M40 88l10 8 10-8" fill="none" stroke="#d6334a" stroke-width="3"/>') +
        '<path d="M22 44L28 10L48 31Z" fill="#f2903f"/><path d="M78 44L72 10L52 31Z" fill="#f2903f"/>' +
        '<path d="M27 38L30 19L41 32Z" fill="#fff6ea"/><path d="M73 38L70 19L59 32Z" fill="#fff6ea"/>' +
        head('#f2903f') + '<path d="M22 62Q30 86 50 88Q70 86 78 62Q66 70 50 66Q34 70 22 62Z" fill="#fff6ea"/>' +
        '<path d="M50 32l-3 9 3-2 3 2z" fill="#d6334a"/><path d="M33 49l7 2M67 49l-7 2" stroke="#d6334a" stroke-width="2.4" stroke-linecap="round"/>' +
        eyes(57) + '<ellipse cx="50" cy="66" rx="2.6" ry="1.8" fill="' + INK + '"/>' + catMouth(69);
    }],
    ['neko', 'Neko', function () {
      return body('#c9c3d9') + '<path d="M22 46L24 18L44 33Z" fill="#c9c3d9"/><path d="M78 46L76 18L56 33Z" fill="#c9c3d9"/>' +
        '<path d="M26 40L27 25L38 33Z" fill="#ffb3c6"/><path d="M74 40L73 25L62 33Z" fill="#ffb3c6"/>' +
        head('#c9c3d9') + '<path d="M50 28q-12 2-16 12q10-4 16 2q6-6 16-2q-4-10-16-12z" fill="#f2a65a"/>' +
        eyes() + blush() + '<path d="M48 64h4l-2 2.4z" fill="#ff8fab"/>' + catMouth(67) +
        '<path d="M18 62l12 2M18 68l12-1M82 62l-12 2M82 68l-12-1" stroke="' + INK + '" stroke-width="1.3" opacity=".6"/>';
    }],
    ['tanuki', 'Tanuki', function () {
      return body('#9b7351') + '<circle cx="28" cy="34" r="9" fill="#6b4a33"/><circle cx="72" cy="34" r="9" fill="#6b4a33"/>' +
        '<circle cx="28" cy="35" r="4.5" fill="#d7b48e"/><circle cx="72" cy="35" r="4.5" fill="#d7b48e"/>' +
        head('#a47b57') + '<ellipse cx="38" cy="58" rx="10" ry="8" fill="#5b3b28" transform="rotate(-15 38 58)"/><ellipse cx="62" cy="58" rx="10" ry="8" fill="#5b3b28" transform="rotate(15 62 58)"/>' +
        '<ellipse cx="50" cy="72" rx="13" ry="10" fill="#ecd9c0"/>' + eye(39, 58, .9) + eye(61, 58, .9) +
        '<ellipse cx="50" cy="67" rx="3" ry="2" fill="' + INK + '"/>' + smile(71) +
        '<path d="M50 30q8-14 18-12q-4 12-18 12z" fill="#5fae5a"/><path d="M50 30q8-7 16-11" stroke="#3d7a3b" stroke-width="1.2" fill="none"/>';
    }],
    ['kappa', 'Kappa', function () {
      return body('#4f9a5d', '<ellipse cx="50" cy="104" rx="22" ry="14" fill="#c8a46a"/>') + head('#6cc27a') +
        '<path d="M24 46q4-8 8-2q3-8 8-3q4-7 10-2q6-5 10 2q5-5 8 3q4-6 8 2" fill="#3f8a4b"/>' +
        '<ellipse cx="50" cy="32" rx="17" ry="6.5" fill="#e9f3d4" stroke="#b9cf9a" stroke-width="2"/>' +
        eyes() + blush(68) + '<path d="M43 68q7 6 14 0q-7-3-14 0z" fill="#f6b73c" stroke="#d58f1d" stroke-width="1.2"/>';
    }],
    ['oni', 'Oni', function () {
      return body('#f2c230', '<path d="M30 92l6 14M44 90l3 16M58 90l-3 16M72 92l-6 14" stroke="' + INK + '" stroke-width="3.4"/>') +
        '<path d="M33 36L28 10L44 31Z" fill="#f4ead2"/><path d="M67 36L72 10L56 31Z" fill="#f4ead2"/>' +
        head('#e0524a') + '<path d="M22 50q2-20 28-22q26 2 28 22q-6-8-12-6q-4-8-10-3q-6-6-12 0q-6-5-10 3q-6-2-12 6z" fill="#2e2a3a"/>' +
        '<path d="M32 50l12 3M68 50l-12 3" stroke="' + INK + '" stroke-width="2.6" stroke-linecap="round"/>' + eyes(59) + blush(68) +
        '<path d="M42 69q8 7 16 0z" fill="' + INK + '"/><path d="M44 69l2 3 2-3zM52 69l2 3 2-3z" fill="#fff"/>';
    }],
    ['tengu', 'Tengu', function () {
      return body('#f4f1ea', '<circle cx="36" cy="94" r="4" fill="#e85d75"/><circle cx="50" cy="96" r="4" fill="#e85d75"/><circle cx="64" cy="94" r="4" fill="#e85d75"/>') +
        head('#d9443f') + '<path d="M44 26h12l-1 9h-10z" fill="#1d1b26"/>' +
        '<path d="M28 48q8-6 16 0M56 48q8-6 16 0" stroke="#fff" stroke-width="3.6" fill="none" stroke-linecap="round"/>' +
        eyes(56) + '<ellipse cx="50" cy="70" rx="5" ry="13" fill="#c23631"/><ellipse cx="48.5" cy="64" rx="1.8" ry="4" fill="#fff" opacity=".35"/>' +
        '<path d="M34 76q16 14 32 0q-6 14-16 14t-16-14z" fill="#fff"/>';
    }],
    ['yurei', 'Yūrei', function () {
      return '<path d="M20 60a30 30 0 0 1 60 0v34q-5 6-10 0t-10 0t-10 0t-10 0t-10 0t-10 0z" fill="#eef1ff"/>' +
        '<path d="M20 60a30 30 0 0 1 60 0v6q-30-14-60 0z" fill="#d9defa" opacity=".6"/>' +
        '<path d="M50 28L42 42H58Z" fill="#fff" stroke="#b8bfe0" stroke-width="1.5"/>' +
        eyes(60) + blush(69) + '<ellipse cx="50" cy="72" rx="3" ry="3.6" fill="' + INK + '"/>';
    }],
    ['karakasa', 'Karakasa', function () {
      return '<path d="M50 80v26" stroke="#8a5a3c" stroke-width="5"/>' +
        '<path d="M14 76Q16 30 50 24Q84 30 86 76Q78 70 70 76Q62 70 50 76Q38 70 30 76Q22 70 14 76Z" fill="#8e6ad8"/>' +
        '<path d="M50 24L30 76M50 24L50 76M50 24L70 76" stroke="#6d4fb3" stroke-width="2" fill="none"/>' +
        '<circle cx="50" cy="24" r="3.5" fill="#6d4fb3"/>' + eye(50, 50, 1.6) +
        '<path d="M44 64q6 4 12 0" stroke="' + INK + '" stroke-width="2" fill="none"/><path d="M50 65q-1 10 5 12q3-6-1-11z" fill="#ff6f8f"/>';
    }],
    ['ryu', 'Ryū', function () {
      return body('#2f9c95', '<path d="M38 90l4-6 4 6 4-6 4 6 4-6 4 6" fill="none" stroke="#9fe3d6" stroke-width="2.4"/>') +
        '<path d="M34 34L26 14M28 22l-6-2M66 34L74 14M72 22l6-2" stroke="#f3c94f" stroke-width="4" stroke-linecap="round"/>' +
        '<path d="M20 52l-8-6 10-2M80 52l8-6-10-2" fill="#1f7f79"/>' + head('#3fb8ae') +
        '<path d="M36 30l6 6 8-8 8 8 6-6" fill="#1f7f79"/>' + eyes(56) + blush(65) +
        '<ellipse cx="50" cy="70" rx="12" ry="7" fill="#9fe3d6"/><circle cx="46" cy="68" r="1.3" fill="' + INK + '"/><circle cx="54" cy="68" r="1.3" fill="' + INK + '"/>' +
        '<path d="M38 70q-14 2-20 12M62 70q14 2 20 12" stroke="#f3c94f" stroke-width="1.8" fill="none" stroke-linecap="round"/>';
    }],
    ['panda', 'Panda', function () {
      return body('#2b2834', '<ellipse cx="50" cy="106" rx="20" ry="14" fill="#f6f6f6"/>') +
        '<circle cx="27" cy="34" r="10" fill="#2b2834"/><circle cx="73" cy="34" r="10" fill="#2b2834"/>' + head('#f6f6f6') +
        '<ellipse cx="38" cy="58" rx="8" ry="10" fill="#2b2834" transform="rotate(25 38 58)"/><ellipse cx="62" cy="58" rx="8" ry="10" fill="#2b2834" transform="rotate(-25 62 58)"/>' +
        '<circle cx="39" cy="57" r="3.6" fill="#fff"/><circle cx="61" cy="57" r="3.6" fill="#fff"/><circle cx="39.5" cy="57.5" r="2" fill="' + INK + '"/><circle cx="60.5" cy="57.5" r="2" fill="' + INK + '"/>' +
        blush(70) + '<ellipse cx="50" cy="67" rx="3.4" ry="2.2" fill="' + INK + '"/>' + catMouth(70);
    }],
    ['usagi', 'Usagi', function () {
      return body('#fbe7ee') + '<ellipse cx="38" cy="22" rx="8" ry="22" fill="#fbf3f6" transform="rotate(-10 38 22)"/><ellipse cx="62" cy="22" rx="8" ry="22" fill="#fbf3f6" transform="rotate(10 62 22)"/>' +
        '<ellipse cx="38" cy="22" rx="4" ry="16" fill="#ffc1d3" transform="rotate(-10 38 22)"/><ellipse cx="62" cy="22" rx="4" ry="16" fill="#ffc1d3" transform="rotate(10 62 22)"/>' +
        head('#fbf3f6') + eyes() + blush() + '<path d="M48 65h4l-2 2.4z" fill="#ff8fab"/>' + catMouth(68);
    }],
    ['shiba', 'Shiba', function () {
      return body('#e0954d') + '<path d="M22 48L26 18L46 32Z" fill="#e0954d"/><path d="M78 48L74 18L54 32Z" fill="#e0954d"/>' +
        '<path d="M27 40L29 25L39 33Z" fill="#fff1df"/><path d="M73 40L71 25L61 33Z" fill="#fff1df"/>' + head('#e8a058') +
        '<path d="M22 64Q28 88 50 88Q72 88 78 64Q66 74 50 62Q34 74 22 64Z" fill="#fff6ea"/>' +
        '<ellipse cx="38" cy="48" rx="3" ry="2" fill="#fff6ea"/><ellipse cx="62" cy="48" rx="3" ry="2" fill="#fff6ea"/>' +
        eyes(57) + blush(68) + '<ellipse cx="50" cy="66" rx="3.6" ry="2.6" fill="' + INK + '"/>' + catMouth(69);
    }],
    ['saru', 'Affenkönig', function () {
      return body('#d9a441', '<path d="M30 92q20 10 40 0" stroke="#c0392b" stroke-width="5" fill="none"/>') +
        '<circle cx="20" cy="58" r="9" fill="#8b5a36"/><circle cx="80" cy="58" r="9" fill="#8b5a36"/><circle cx="20" cy="58" r="5" fill="#f1cfa6"/><circle cx="80" cy="58" r="5" fill="#f1cfa6"/>' +
        head('#8b5a36') + '<path d="M50 48q-8-8-16-2q-8 8-4 20q4 18 20 20q16-2 20-20q4-12-4-20q-8-6-16 2z" fill="#f1cfa6"/>' +
        '<path d="M24 44q26-12 52 0" stroke="#f3c94f" stroke-width="4" fill="none"/><circle cx="50" cy="38.5" r="3" fill="#e85d4a" stroke="#f3c94f" stroke-width="1.5"/>' +
        eyes(59) + blush(70) + smile(72);
    }],
    ['ninja', 'Ninja', function () {
      return body('#2c3550') + head('#2c3550') + '<rect x="24" y="48" width="52" height="18" rx="9" fill="#f8d7bd"/>' +
        '<path d="M22 40q28-10 56 0v7q-28-9-56 0z" fill="#3d4a6e"/><rect x="40" y="37" width="20" height="9" rx="2" fill="#aeb6c8" stroke="#7d869c" stroke-width="1.2"/>' +
        '<circle cx="43" cy="41.5" r="1" fill="#7d869c"/><circle cx="57" cy="41.5" r="1" fill="#7d869c"/>' +
        '<path d="M78 42q10 0 16 8M78 45q8 6 10 14" stroke="#3d4a6e" stroke-width="4" fill="none" stroke-linecap="round"/>' +
        '<path d="M32 53l9 2M68 53l-9 2" stroke="' + INK + '" stroke-width="2" stroke-linecap="round"/>' + eyes(58, .9);
    }],
    ['pirat', 'Pirat', function () {
      return body('#2f5fa8', '<path d="M38 88l12 10 12-10" fill="#f3ede0"/>') + skinFace().replace(eye(39, 58), '') +
        '<path d="M26 50l30 14" stroke="' + INK + '" stroke-width="2"/><ellipse cx="39" cy="58" rx="7" ry="6" fill="' + INK + '"/>' +
        '<path d="M16 40q34-20 68 0q-4-20-34-22q-30 2-34 22z" fill="#2b2834"/><path d="M16 40q34-14 68 0" stroke="#f3c94f" stroke-width="2.4" fill="none"/>' +
        '<circle cx="50" cy="26" r="4" fill="#fff"/><path d="M45 32l10 0M45 30l10 4M55 30l-10 4" stroke="#fff" stroke-width="1.6"/>';
    }],
    ['samurai', 'Samurai', function () {
      return body('#8c2f39', '<path d="M30 92l40 0" stroke="#e7c873" stroke-width="3"/><path d="M76 72l14 34" stroke="#2b2834" stroke-width="5"/><path d="M73 76h8" stroke="#e7c873" stroke-width="3"/>') +
        '<path d="M22 54q0-26 28-28q28 2 28 28q-4-12-12-14q-16 4-32 0q-8 2-12 14z" fill="#24212e"/>' + skinFace() +
        '<path d="M24 52q2-22 26-24q24 2 26 24q-6-10-26-12q-20 2-26 12z" fill="#24212e"/>' +
        '<path d="M46 28q-2-10 4-12q6 2 4 12z" fill="#24212e"/><rect x="44" y="24" width="12" height="4" rx="2" fill="#e7c873"/>' +
        '<path d="M32 50l10 2M68 50l-10 2" stroke="' + INK + '" stroke-width="2.4" stroke-linecap="round"/>';
    }],
    ['magie', 'Zauberin', function () {
      return body('#ff9ec7', '<path d="M40 88l10 8 10-8z" fill="#fff"/><circle cx="50" cy="92" r="3" fill="#ffd54a"/>') +
        '<path d="M22 50q-14 20-6 40q10-6 12-22z" fill="#ff7eb6"/><path d="M78 50q14 20 6 40q-10-6-12-22z" fill="#ff7eb6"/>' +
        head('#f8d7bd') + '<path d="M20 58q0-32 30-32q30 0 30 32q-6-14-12-16q-2 8-10 8q4-6 2-10q-10 10-26 8q-8 2-14 10z" fill="#ff7eb6"/>' +
        eye(39, 60, 1.15) + eye(61, 60, 1.15) + blush(70) + smile(72) +
        '<path d="M70 30l2.4 5 5.4.6-4 3.6 1.2 5.3-5-2.8-5 2.8 1.2-5.3-4-3.6 5.4-.6z" fill="#ffd54a" stroke="#f0a93a" stroke-width="1"/>';
    }],
  ];

  var DECO = [
    ['', 'Keine', function () { return ''; }],
    ['hachimaki', 'Stirnband', function () {
      return '<path d="M21 46Q50 36 79 46L79 52Q50 42 21 52Z" fill="#fff"/><circle cx="50" cy="44" r="3.4" fill="#e23b4a"/>' +
        '<path d="M78 48q10 2 14 10M78 50q6 6 6 14" stroke="#fff" stroke-width="3.2" fill="none" stroke-linecap="round"/>';
    }],
    ['sakura', 'Sakura', function () {
      var p = ''; for (var i = 0; i < 5; i++) p += '<ellipse cx="76" cy="27" rx="4.6" ry="7" fill="#ffb7d0" stroke="#ff8fb6" stroke-width=".8" transform="rotate(' + i * 72 + ' 76 34)"/>';
      return p + '<circle cx="76" cy="34" r="2.6" fill="#ffd54a"/>';
    }],
    ['krone', 'Krone', function () {
      return '<path d="M34 30L36 12L43 22L50 8L57 22L64 12L66 30Z" fill="#ffd54a" stroke="#e0a82a" stroke-width="1.6" stroke-linejoin="round"/>' +
        '<circle cx="50" cy="23" r="2.6" fill="#e23b4a"/><circle cx="40" cy="26" r="1.8" fill="#4fa3ff"/><circle cx="60" cy="26" r="1.8" fill="#4fa3ff"/>';
    }],
    ['kopfhoerer', 'Kopfhörer', function () {
      return '<path d="M18 60Q18 22 50 22Q82 22 82 60" stroke="#2b2834" stroke-width="5" fill="none"/>' +
        '<rect x="11" y="52" width="13" height="20" rx="6" fill="#ff6f8f"/><rect x="76" y="52" width="13" height="20" rx="6" fill="#ff6f8f"/>';
    }],
    ['brille', 'Brille', function () {
      return '<circle cx="39" cy="58" r="8.5" fill="#ffffff22" stroke="#2b2834" stroke-width="2.4"/><circle cx="61" cy="58" r="8.5" fill="#ffffff22" stroke="#2b2834" stroke-width="2.4"/>' +
        '<path d="M47.5 57q2.5-2 5 0M30.5 56l-9-3M69.5 56l9-3" stroke="#2b2834" stroke-width="2.2" fill="none"/>';
    }],
    ['schal', 'Schal', function () {
      return '<path d="M24 84q26 12 52 0l2 10q-28 12-56 0z" fill="#e23b4a"/><path d="M30 88l2 9M40 91l1 9M50 92v9M60 91l-1 9M70 88l-2 9" stroke="#ffb3b3" stroke-width="2"/>' +
        '<path d="M62 92l6 14 8-3-4-13z" fill="#c92c3a"/>';
    }],
    ['schleife', 'Schleife', function () {
      return '<path d="M70 28l-12-8v16zM70 28l12-8v16z" fill="#ff6f8f" stroke="#e2486e" stroke-width="1.4" stroke-linejoin="round"/><circle cx="70" cy="28" r="3.4" fill="#e2486e"/>';
    }],
    ['maske', 'Fuchsmaske', function () {
      return '<g transform="rotate(18 76 40)"><path d="M64 36l2-14 7 8h6l7-8 2 14q0 14-12 18q-12-4-12-18z" fill="#fff" stroke="#d8d2c8" stroke-width="1.2"/>' +
        '<path d="M68 38l5 1M84 38l-5 1" stroke="#e23b4a" stroke-width="2" stroke-linecap="round"/><path d="M76 30l-1.6 4h3.2z" fill="#e23b4a"/><circle cx="76" cy="48" r="1.4" fill="#2b2834"/></g>';
    }],
    ['muetze', 'Wintermütze', function () {
      return '<path d="M22 40Q30 6 62 10Q80 14 86 30L76 34Q66 20 50 22Q34 26 30 40Z" fill="#e23b4a"/><circle cx="86" cy="32" r="6" fill="#fff"/>' +
        '<path d="M18 44Q50 30 82 44" stroke="#fff" stroke-width="8" fill="none" stroke-linecap="round"/>';
    }],
    ['sterne', 'Funkeln', function () {
      function st(x, y, r, c) { return '<path d="M' + x + ' ' + (y - r) + 'Q' + x + ' ' + y + ' ' + (x + r) + ' ' + y + 'Q' + x + ' ' + y + ' ' + x + ' ' + (y + r) + 'Q' + x + ' ' + y + ' ' + (x - r) + ' ' + y + 'Q' + x + ' ' + y + ' ' + x + ' ' + (y - r) + 'Z" fill="' + c + '"/>'; }
      return st(14, 20, 7, '#fff') + st(86, 18, 5, '#ffd54a') + st(10, 80, 4, '#ffd54a') + st(90, 78, 6, '#fff');
    }],
  ];

  var COLORS = ['#5aa9ff', '#ff8cc0', '#7fd88a', '#b79bff', '#ff9a1f', '#ff8a65', '#4dd0e1', '#ffd54a', '#a1887f', '#90a4ae'];

  function find(list, id) { for (var i = 0; i < list.length; i++) if (list[i][0] === id) return list[i]; return null; }
  function parse(spec) { var p = String(spec || '').split('.'); return { fig: find(FIG, p[0]) ? p[0] : '', deco: find(DECO, p[1] || '') ? (p[1] || '') : '' }; }
  // Nur das Bild (ohne Hintergrund); null, wenn keine Figur gewählt ist
  function svg(spec) {
    var s = parse(spec), f = find(FIG, s.fig);
    if (!f) return null;
    return '<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' + f[2]() + find(DECO, s.deco)[2]() + '</svg>';
  }
  window.KAvatar = { figures: FIG.map(function (f) { return [f[0], f[1]]; }), decos: DECO.map(function (d) { return [d[0], d[1]]; }), colors: COLORS, parse: parse, svg: svg };
})();
