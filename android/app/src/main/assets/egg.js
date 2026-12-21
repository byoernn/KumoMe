// Easter Egg: Tipp auf die Wolke neben „KumoMe“ – die Wolke fliegt heraus, wird zur fliegenden
// Wolke, der kleine Affenkönig springt auf, zeigt Daumen hoch und fliegt mit ihr zurück ins Icon.
// Je nach Jahreszeit mit eigenem Stil. Eigene Zeichnung, angelehnt an die Sage „Die Reise nach Westen“.
(function () {
  var NS = 'http://www.w3.org/2000/svg';

  // ------------------------------------------------------------ Jahreszeiten
  function season(d) {
    d = d || new Date();
    var m = d.getMonth() + 1, day = d.getDate();
    if ((m === 12 && day === 31) || (m === 1 && day === 1)) return 'newyear';
    if (m === 12 && day <= 26) return 'advent';
    if (m === 10 && day >= 24) return 'halloween';
    if (m === 12 || m <= 2) return 'winter';
    if (m <= 5) return 'spring';
    if (m <= 8) return 'summer';
    return 'autumn';
  }
  var STYLE = {
    spring:    { cloud: ['#ffe3ef', '#ffc1da'], line: '#e889b1', say: 'Frühlingsgefühle!', fx: 'petals' },
    summer:    { cloud: ['#bfe3ff', '#7cc4ff'], line: '#3d8fd6', say: 'Sommer, Sonne, Anime!', fx: 'sun' },
    autumn:    { cloud: ['#ffe2c2', '#f6b77a'], line: '#c97a35', say: 'Gemütlicher Herbst!', fx: 'leaves' },
    halloween: { cloud: ['#e7d7ff', '#b79bf0'], line: '#7a55c7', say: 'Süßes oder Saures!', fx: 'bats' },
    winter:    { cloud: ['#f4fbff', '#cfe8ff'], line: '#7fb2dd', say: 'Schön warm bleiben!', fx: 'snow' },
    advent:    { cloud: ['#ffffff', '#dfefff'], line: '#8fb6d8', say: 'Frohe Weihnachten!', fx: 'snow' },
    newyear:   { cloud: ['#fff6d6', '#ffd56b'], line: '#d6a21b', say: 'Frohes neues Jahr!', fx: 'fireworks' },
  };

  // ------------------------------------------------------------ Zeichnungen
  function cloudSvg(st, s) {
    var deco = '';
    if (s === 'spring') deco = flower(52, 34, '#ff8fb8') + flower(104, 22, '#fff') + flower(150, 36, '#ffb3d1') + flower(80, 70, '#fff3a8');
    if (s === 'autumn') deco = leaf(60, 30, '#e2672b', -20) + leaf(140, 30, '#f0a030', 25) + leaf(100, 72, '#c8501f', 5);
    if (s === 'advent') deco = '<path d="M30 60 Q60 78 100 66 T172 60" fill="none" stroke="#2f7d32" stroke-width="4"/>' +
      [40, 62, 84, 106, 128, 150, 166].map(function (x, i) { return '<circle cx="' + x + '" cy="' + (66 + (i % 2 ? 4 : -1)) + '" r="4" fill="' + ['#ff4d4d', '#ffd23f', '#4dabff'][i % 3] + '"/>'; }).join('') +
      '<path d="M38 30 Q50 18 66 24 Q82 10 102 16 Q124 8 140 22 Q156 18 164 30 Q140 26 120 30 Q96 22 74 30 Q56 26 38 30Z" fill="#fff"/>';
    if (s === 'winter') deco = '<path d="M38 30 Q50 18 66 24 Q82 10 102 16 Q124 8 140 22 Q156 18 164 30 Q140 26 120 30 Q96 22 74 30 Q56 26 38 30Z" fill="#fff"/>' + flake(60, 62) + flake(140, 60);
    if (s === 'halloween') deco = pumpkin(150, 40);
    if (s === 'newyear') deco = star(54, 34, '#fff') + star(150, 30, '#fff') + star(100, 70, '#fff8c4');
    if (s === 'summer') deco = '<circle cx="160" cy="22" r="11" fill="#ffd23f"/>';
    return '<svg viewBox="0 0 200 110" width="200" height="110" xmlns="' + NS + '">' +
      '<defs><linearGradient id="egC" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + st.cloud[0] + '"/><stop offset="1" stop-color="' + st.cloud[1] + '"/></linearGradient></defs>' +
      // Schweif aus kleiner werdenden Wölkchen
      [[4, 78, 13, .8], [-20, 84, 10, .6], [-40, 80, 7.5, .45], [-56, 86, 5, .3]].map(function (c) {
        return '<circle cx="' + c[0] + '" cy="' + c[1] + '" r="' + c[2] + '" fill="url(#egC)" stroke="' + st.line + '" stroke-width="2" opacity="' + c[3] + '"/>'; }).join('') +
      // Wolke mit Locken
      '<path d="M22 82 C2 82 2 56 22 54 C18 32 44 22 58 36 C62 14 96 6 108 28 C120 12 152 16 152 40 C176 34 194 56 180 72 C194 84 178 100 160 94 L40 94 C24 98 14 90 22 82Z" ' +
      'fill="url(#egC)" stroke="' + st.line + '" stroke-width="3" stroke-linejoin="round"/>' +
      '<path d="M50 70 q8 -10 16 0 M98 52 q10 -12 20 0 M138 72 q8 -10 16 0" fill="none" stroke="' + st.line + '" stroke-width="2.5" stroke-linecap="round" opacity=".7"/>' +
      deco + '</svg>';
  }
  function flower(x, y, c) {
    var p = '';
    for (var i = 0; i < 5; i++) { var a = i * 72 * Math.PI / 180; p += '<circle cx="' + (x + Math.cos(a) * 5) + '" cy="' + (y + Math.sin(a) * 5) + '" r="4.2" fill="' + c + '"/>'; }
    return p + '<circle cx="' + x + '" cy="' + y + '" r="3" fill="#ffc83d"/>';
  }
  function leaf(x, y, c, r) { return '<path transform="translate(' + x + ' ' + y + ') rotate(' + r + ')" d="M0 -10 C8 -6 9 4 0 10 C-9 4 -8 -6 0 -10Z M0 -10 L0 12" fill="' + c + '" stroke="#7a3410" stroke-width="1"/>'; }
  function flake(x, y) { return '<g stroke="#9cc9ee" stroke-width="2" stroke-linecap="round" transform="translate(' + x + ' ' + y + ')"><path d="M0 -7V7M-6 -3.5L6 3.5M-6 3.5L6 -3.5"/></g>'; }
  function star(x, y, c) { return '<path transform="translate(' + x + ' ' + y + ')" d="M0 -8L2.4 -2.4 8 0 2.4 2.4 0 8 -2.4 2.4 -8 0 -2.4 -2.4Z" fill="' + c + '"/>'; }
  function pumpkin(x, y) {
    return '<g transform="translate(' + x + ' ' + y + ')"><ellipse cx="0" cy="0" rx="13" ry="10" fill="#ff8a1f" stroke="#c45f00" stroke-width="1.5"/>' +
      '<path d="M-4 -9V9M4 -9V9" stroke="#c45f00" stroke-width="1.2"/><rect x="-1.5" y="-14" width="3" height="5" fill="#4a7a2a"/>' +
      '<path d="M-6 -2l2 -3 2 3zM2 -2l2 -3 2 3zM-6 3q6 5 12 0" fill="#3a1d00"/></g>';
  }

  // Der kleine Affenkönig: goldener Stirnreif, roter Umhang, Stab, Schwanz – Daumen hoch, breites Grinsen
  function monkeySvg(s) {
    var fur = '#9a5b2c', furD = '#6e3d18', face = '#ffd9b0', robe = '#d8352a', gold = '#f5c518';
    var hat = '';
    if (s === 'advent') hat = '<path d="M30 30 Q52 -6 88 18 Q96 26 92 34 Q76 22 60 24 Q44 22 30 30Z" fill="#e0262b"/>' +
      '<path d="M86 16 Q104 22 104 40" fill="none" stroke="#e0262b" stroke-width="9" stroke-linecap="round"/><circle cx="104" cy="44" r="7" fill="#fff"/>' +
      '<rect x="26" y="26" width="70" height="11" rx="5.5" fill="#fff"/>';
    if (s === 'spring') hat = [34, 46, 60, 74, 86].map(function (x, i) { return flower(x, 26 - (i === 2 ? 4 : i % 2 ? 2 : 0), ['#ff8fb8', '#fff', '#ffd23f', '#fff', '#ff8fb8'][i]); }).join('');
    if (s === 'halloween') hat = '<path d="M26 30 L60 -14 L94 30Z" fill="#2b1846"/><rect x="18" y="26" width="84" height="8" rx="4" fill="#2b1846"/><rect x="40" y="20" width="40" height="5" fill="#ff8a1f"/>';
    if (s === 'newyear') hat = '<path d="M44 26 L60 -6 L76 26Z" fill="#ffd23f" stroke="#d6a21b" stroke-width="2"/><circle cx="60" cy="-8" r="5" fill="#ff5c8a"/>' +
      '<path d="M50 18l4 -6M60 22l0 -8M70 18l-4 -6" stroke="#ff5c8a" stroke-width="2"/>';
    var shades = s === 'summer' ? '<g><rect x="38" y="42" width="18" height="11" rx="4" fill="#1b1b24"/><rect x="64" y="42" width="18" height="11" rx="4" fill="#1b1b24"/>' +
      '<path d="M56 46h8" stroke="#1b1b24" stroke-width="3"/><path d="M41 44l6 0" stroke="#5aa9ff" stroke-width="2"/></g>' : '';
    var scarf = (s === 'winter' || s === 'advent') ? '<path d="M38 80 Q60 90 82 80 L84 90 Q60 100 36 90Z" fill="' + (s === 'advent' ? '#2f7d32' : '#4dabff') + '"/>' +
      '<path d="M74 88 l6 22 l-10 -2z" fill="' + (s === 'advent' ? '#2f7d32' : '#4dabff') + '"/>' : '';
    var eyes = s === 'summer' ? '' :
      '<path d="M41 48 q6 -8 12 0" fill="none" stroke="#2a1606" stroke-width="3.2" stroke-linecap="round"/>' +
      '<path d="M67 48 q6 -8 12 0" fill="none" stroke="#2a1606" stroke-width="3.2" stroke-linecap="round"/>';
    return '<svg viewBox="0 -18 120 158" width="120" height="158" xmlns="' + NS + '" overflow="visible">' +
      // Stab auf dem Rücken
      '<g transform="rotate(-28 60 90)"><rect x="56" y="34" width="8" height="104" rx="4" fill="#c9302c"/><rect x="55" y="32" width="10" height="12" rx="3" fill="' + gold + '"/><rect x="55" y="128" width="10" height="12" rx="3" fill="' + gold + '"/></g>' +
      // Schwanz
      '<path d="M36 118 C6 122 4 92 22 92 C34 92 32 106 22 104" fill="none" stroke="' + fur + '" stroke-width="7" stroke-linecap="round"/>' +
      // Beine & Körper
      '<ellipse cx="46" cy="132" rx="10" ry="7" fill="' + furD + '"/><ellipse cx="74" cy="132" rx="10" ry="7" fill="' + furD + '"/>' +
      '<path d="M34 128 Q32 92 60 86 Q88 92 86 128Z" fill="' + robe + '"/>' +
      '<path d="M36 112 H84" stroke="' + gold + '" stroke-width="6"/><circle cx="60" cy="112" r="4.5" fill="#fff3b0"/>' +
      '<path d="M48 90 L60 104 L72 90" fill="none" stroke="' + gold + '" stroke-width="3"/>' +
      // linker Arm locker
      '<path d="M38 96 Q24 106 28 118" fill="none" stroke="' + fur + '" stroke-width="9" stroke-linecap="round"/><circle cx="28" cy="120" r="6" fill="' + face + '"/>' +
      // rechter Arm: Daumen hoch (eigene Gruppe zum Wackeln)
      '<g class="egg-arm"><path d="M82 96 Q100 92 100 74" fill="none" stroke="' + fur + '" stroke-width="9" stroke-linecap="round"/>' +
      '<rect x="92" y="62" width="17" height="15" rx="6" fill="' + face + '" stroke="#c79567" stroke-width="1.2"/>' +
      '<rect x="96" y="46" width="7" height="20" rx="3.5" fill="' + face + '" stroke="#c79567" stroke-width="1.2"/>' +
      '<path d="M93 67h15M93 72h15" stroke="#c79567" stroke-width="1"/></g>' +
      scarf +
      // Kopf
      '<circle cx="22" cy="52" r="11" fill="' + fur + '"/><circle cx="22" cy="52" r="6" fill="' + face + '"/>' +
      '<circle cx="98" cy="52" r="11" fill="' + fur + '"/><circle cx="98" cy="52" r="6" fill="' + face + '"/>' +
      '<circle cx="60" cy="48" r="34" fill="' + fur + '"/>' +
      '<path d="M60 30 C42 24 30 36 34 50 C30 66 42 80 60 80 C78 80 90 66 86 50 C90 36 78 24 60 30Z" fill="' + face + '"/>' +
      '<path d="M44 22 Q52 10 60 18 Q68 10 76 22" fill="' + furD + '"/>' +
      // Stirnreif
      '<path d="M28 34 Q60 20 92 34" fill="none" stroke="' + gold + '" stroke-width="6" stroke-linecap="round"/><circle cx="60" cy="26" r="4" fill="#ff5c5c" stroke="' + gold + '" stroke-width="2"/>' +
      eyes + shades +
      // Wangen & breites Grinsen
      '<ellipse cx="40" cy="62" rx="6" ry="4" fill="#ff9f8a" opacity=".55"/><ellipse cx="80" cy="62" rx="6" ry="4" fill="#ff9f8a" opacity=".55"/>' +
      '<path d="M44 60 Q60 80 76 60 Q60 66 44 60Z" fill="#7a1d12"/><path d="M47 61 Q60 66 73 61 L71 64 Q60 68 49 64Z" fill="#fff"/>' +
      '<ellipse cx="60" cy="72" rx="6" ry="3" fill="#ff7a7a"/>' +
      hat + '</svg>';
  }

  // ------------------------------------------------------------ Partikel
  function particles(layer, kind) {
    if (kind === 'sun') return;
    var chars = { snow: ['❄', '❅', '•'], petals: ['🌸', '✿', '❀'], leaves: ['🍁', '🍂'], bats: ['🦇'], fireworks: ['✨', '🎆', '🎇'] }[kind] || [];
    for (var i = 0; i < 22; i++) {
      var p = document.createElement('span');
      p.className = 'egg-p';
      p.textContent = chars[i % chars.length];
      p.style.left = (Math.random() * 100) + 'vw';
      p.style.fontSize = (12 + Math.random() * 16) + 'px';
      p.style.color = kind === 'snow' ? '#fff' : '';
      layer.appendChild(p);
      var dx = (Math.random() - .5) * 120;
      p.animate([{ transform: 'translate(0,-10vh) rotate(0)', opacity: 0 }, { opacity: 1, offset: .15 },
        { transform: 'translate(' + dx + 'px,110vh) rotate(' + (Math.random() * 540) + 'deg)', opacity: .9 }],
        { duration: 3200 + Math.random() * 2200, delay: Math.random() * 1800, easing: 'linear', fill: 'both' });
    }
  }

  // ------------------------------------------------------------ Ablauf
  var running = false;
  function play(icon, forced) {
    if (running || !icon || !icon.animate) return;
    running = true;
    var s = forced || season(), st = STYLE[s];
    var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    var ir = icon.getBoundingClientRect();
    var W = innerWidth, H = innerHeight;
    var cx = W / 2, cy = H * 0.5;
    var size = Math.min(W * 0.8, 340) / 220;   // Ziel-Skalierung der Gruppe (220 px breit)

    var layer = document.createElement('div');
    layer.className = 'egg-layer';
    layer.innerHTML = '<div class="egg-dim"></div><div class="egg-ride"><div class="egg-monkey">' + monkeySvg(s) + '</div><div class="egg-cloud">' + cloudSvg(st, s) + '</div>' +
      '<div class="egg-spark">✦</div></div><div class="egg-say">' + st.say + '</div>';
    document.body.appendChild(layer);
    var ride = layer.querySelector('.egg-ride'), monkey = layer.querySelector('.egg-monkey'), say = layer.querySelector('.egg-say');
    var arm = layer.querySelector('.egg-arm'), spark = layer.querySelector('.egg-spark'), dim = layer.querySelector('.egg-dim');
    ride.style.left = (cx - 110) + 'px'; ride.style.top = (cy - 140) + 'px';
    say.style.top = Math.max(12, cy + 30 - 176 * size - 58) + 'px';
    var fromX = ir.left + ir.width / 2 - cx, fromY = ir.top + ir.height / 2 - (cy - 30);
    var at = function (x, y, sc, r) { return 'translate(' + x + 'px,' + y + 'px) scale(' + sc + ')' + (r ? ' rotate(' + r + 'deg)' : ''); };
    var small = ir.width / 200;

    function finish() {
      icon.classList.remove('egg-out');
      icon.animate([{ transform: 'scale(1.5)' }, { transform: 'scale(.9)' }, { transform: 'scale(1)' }], { duration: 420, easing: 'ease-out' });
      layer.remove(); running = false;
    }
    if (reduce) { // ruhige Variante: einblenden, kurz zeigen, ausblenden
      monkey.style.opacity = 1; say.style.opacity = 1;
      ride.style.transform = at(0, 0, size);
      ride.animate([{ opacity: 0 }, { opacity: 1, offset: .15 }, { opacity: 1, offset: .85 }, { opacity: 0 }], { duration: 2600 }).onfinish = finish;
      return;
    }
    icon.classList.add('egg-out');
    dim.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 500, fill: 'forwards' });
    particles(layer, st.fx);

    // 1) Wolke fliegt aus dem Icon, macht einen Schwung und wird groß
    var a1 = ride.animate([
      { transform: at(fromX, fromY, small), opacity: .9 },
      { transform: at(fromX * .3 + W * .25, fromY * .4 + 40, size * .45, -8), opacity: 1, offset: .45 },
      { transform: at(-W * .12, 20, size * .85, 6), offset: .75 },
      { transform: at(0, 0, size, 0) }], { duration: 1100, easing: 'cubic-bezier(.5,0,.3,1)', fill: 'forwards' });

    a1.onfinish = function () {
      // leichtes Schweben
      var bob = ride.animate([{ transform: at(0, 0, size) }, { transform: at(0, -8, size) }, { transform: at(0, 0, size) }], { duration: 1400, iterations: Infinity, easing: 'ease-in-out' });
      // 2) Affenkönig springt im Bogen von links unten auf die Wolke (mit Salto)
      monkey.style.opacity = 1;
      var j = monkey.animate([
        { transform: 'translate(-' + (W * .7 / size) + 'px,' + (H * .5 / size) + 'px) rotate(-200deg) scale(.7)' },
        { transform: 'translate(-' + (W * .25 / size) + 'px,-120px) rotate(-90deg) scale(.9)', offset: .55 },
        { transform: 'translate(0,-12px) rotate(0) scale(1.05,.92)', offset: .88 },
        { transform: 'translate(0,0) rotate(0) scale(1)' }], { duration: 950, easing: 'cubic-bezier(.3,.1,.4,1)', fill: 'forwards' });
      j.onfinish = function () {
        // 3) Daumen hoch mit Funkeln und Spruch
        arm.animate([{ transform: 'rotate(0)' }, { transform: 'rotate(-12deg)' }, { transform: 'rotate(6deg)' }, { transform: 'rotate(-8deg)' }, { transform: 'rotate(0)' }],
          { duration: 900, iterations: 2, easing: 'ease-in-out' });
        arm.style.transformOrigin = '84px 96px';
        spark.animate([{ opacity: 0, transform: 'scale(.2) rotate(0)' }, { opacity: 1, transform: 'scale(1.4) rotate(90deg)', offset: .4 }, { opacity: 0, transform: 'scale(.6) rotate(180deg)' }],
          { duration: 900, iterations: 2 });
        say.animate([{ opacity: 0, transform: 'translate(-50%,10px) scale(.8)' }, { opacity: 1, transform: 'translate(-50%,0) scale(1)', offset: .12 },
          { opacity: 1, offset: .85 }, { opacity: 0 }], { duration: 2000, fill: 'forwards' });
        setTimeout(function () {
          // 4) Zusammen zurück ins Icon
          bob.cancel();
          dim.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 900, fill: 'forwards' });
          var back = ride.animate([
            { transform: at(0, 0, size) },
            { transform: at(W * .15, -40, size * .75, -6), offset: .35 },
            { transform: at(fromX, fromY, small, -10) }], { duration: 950, easing: 'cubic-bezier(.6,0,.6,1)', fill: 'forwards' });
          back.onfinish = finish;
        }, 2100);
      };
    };
  }

  // Icon anlegen: kleine Wolke hinter dem Schriftzug
  function init() {
    var logo = document.querySelector('header .logo');
    if (!logo || document.getElementById('kumo-ico')) return;
    var b = document.createElement('button');
    b.id = 'kumo-ico'; b.type = 'button'; b.className = 'kumo-ico'; b.setAttribute('aria-label', 'KumoMe-Wolke – kleine Überraschung');
    b.innerHTML = '<svg viewBox="0 0 64 40" width="30" height="19"><path d="M10 34 C2 34 2 22 10 21 C9 12 19 8 25 14 C27 4 43 2 47 12 C55 9 62 16 60 24 C64 28 60 35 54 34Z" style="fill:var(--accent,#5aa9ff)"/>' +
      '<path d="M26 18 l10 6 -10 6z" fill="#0b0b0f"/></svg>';
    logo.insertAdjacentElement('afterend', b);
    b.addEventListener('click', function (e) { e.preventDefault(); play(b); });
  }
  window.pfEgg = function (s) { play(document.getElementById('kumo-ico'), s); };   // zum Testen: pfEgg('advent')
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
