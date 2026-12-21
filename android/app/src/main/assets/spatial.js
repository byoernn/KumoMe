// Räumliche Navigation mit Pfeiltasten / D-Pad (Fire-TV-Fernbedienung, Tastatur).
//
// Regeln:
//  • Links/Rechts bleibt in derselben Zeile (Elemente, die sich vertikal überlappen). Am Zeilenende passiert nichts –
//    kein Sprung in den Kopfbereich.
//  • Hoch/Runter geht zur nächsten Zeile; dort wird das zuletzt fokussierte Element dieser Reihe/Gruppe genommen,
//    sonst das horizontal nächstgelegene.
//  • Hoch in die Kopfleiste landet auf dem aktiven Reiter; runter aus der Kopfleiste kehrt zum zuletzt
//    fokussierten Inhalt zurück.
//  • Gescrollt wird nur so weit, dass das Element sichtbar ist (nicht unter Kopf- oder Fußleiste),
//    nie für Elemente in festen Leisten.
(function () {
  if (window.__pfSpatial) return;
  window.__pfSpatial = true;
  var SEL = 'a[href], button, input:not([type=hidden]), select, textarea, [tabindex]:not([tabindex="-1"]), [onclick]';
  // Auf proxer.me-Seiten (Login, Captcha) gibt es kein app.css – dort den Fokusrahmen selbst setzen
  if (!document.querySelector('link[href*="app.css"]')) {
    var st = document.createElement('style');
    st.textContent = ':focus-visible{outline:4px solid #fff!important;outline-offset:3px!important;box-shadow:0 0 0 9px #5aa9ff!important}';
    (document.head || document.documentElement).appendChild(st);
  }
  var DIRS = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };
  var GROUP = '.slider, .grid, .chips, .tabs, .dtabs, .seg, .nav, .eps, .actions, .fgrid, .tiles';
  var M = 28; // Abstand zum Rand beim Scrollen (Platz für den Fokusrahmen)
  var lastContent = null;

  function visible(el) {
    if (el.disabled || el.closest('[hidden], [aria-hidden="true"]')) return false;
    var r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return false;
    var s = getComputedStyle(el);
    return s.visibility !== 'hidden' && s.display !== 'none' && s.opacity !== '0';
  }
  function inHeader(el) { return !!(el && el.closest('.top, .nav')); }
  function inFixed(el) { return !!(el && el.closest('.top, .nav, .rbar, #pf-home')); }
  function groupOf(el) { return el.closest(GROUP); }

  // Aktuelle Grenzen des sichtbaren Inhalts (ohne feste Kopf-/Fußleiste)
  function limits() {
    var top = 0, bottom = innerHeight;
    var hd = document.querySelector('.top'), nav = document.getElementById('nav'), rb = document.querySelector('.rbar');
    [hd, rb].forEach(function (b) { if (b && visible(b)) { var r = b.getBoundingClientRect(); if (r.top <= 1) top = Math.max(top, r.bottom); } });
    if (nav && visible(nav)) { var nr = nav.getBoundingClientRect(); if (nr.bottom >= innerHeight - 1 && nr.top > innerHeight / 2) bottom = Math.min(bottom, nr.top); }
    return { top: top + M, bottom: bottom - M };
  }

  function ensureVisible(el) {
    if (inFixed(el)) return;
    // horizontal in scrollbaren Reihen
    var p = el.parentElement;
    while (p && p !== document.body) {
      var cs = getComputedStyle(p);
      if (/(auto|scroll)/.test(cs.overflowX) && p.scrollWidth > p.clientWidth) {
        var pr = p.getBoundingClientRect(), r = el.getBoundingClientRect();
        if (r.left < pr.left + M) p.scrollLeft -= (pr.left + M - r.left);
        else if (r.right > pr.right - M) p.scrollLeft += (r.right - pr.right + M);
      }
      p = p.parentElement;
    }
    // vertikal im Fenster
    var app = document.getElementById('app');
    var first = app && [].filter.call(app.querySelectorAll(SEL), visible)[0];
    if (el === first) { window.scrollTo(0, 0); return; }
    var lim = limits(), rr = el.getBoundingClientRect();
    if (rr.top < lim.top) window.scrollBy(0, rr.top - lim.top);
    else if (rr.bottom > lim.bottom) window.scrollBy(0, Math.min(rr.bottom - lim.bottom, rr.top - lim.top));
  }

  function focus(el) {
    if (!el.hasAttribute('tabindex') && !/^(A|BUTTON|INPUT|SELECT|TEXTAREA)$/.test(el.tagName)) el.setAttribute('tabindex', '-1');
    el.focus({ preventScroll: true });
    ensureVisible(el);
  }

  function candidates(cur) {
    return [].filter.call(document.querySelectorAll(SEL), function (e) { return e !== cur && visible(e); });
  }

  function move(dx, dy) {
    var cur = document.activeElement && document.activeElement !== document.body ? document.activeElement : null;
    var cands = candidates(cur);
    if (!cur || !visible(cur)) {
      // Nichts fokussiert: erstes Element des Inhalts im sichtbaren Bereich, sonst irgendeins
      var lim = limits();
      var inView = cands.filter(function (e) { var r = e.getBoundingClientRect(); return !inHeader(e) && r.top >= lim.top - M && r.bottom <= lim.bottom + M; });
      var f = inView[0] || cands.filter(function (e) { return !inHeader(e); })[0] || cands[0];
      if (f) { focus(f); return true; }
      return false;
    }
    var cr = cur.getBoundingClientRect();
    var cx = cr.left + cr.width / 2;

    if (dx) {
      // gleiche Zeile: vertikale Überlappung von mindestens 40 % der kleineren Höhe
      var best = null, bestD = Infinity;
      cands.forEach(function (e) {
        var r = e.getBoundingClientRect();
        var ov = Math.min(r.bottom, cr.bottom) - Math.max(r.top, cr.top);
        if (ov < 0.4 * Math.min(r.height, cr.height)) return;
        var gap = dx > 0 ? r.left - cr.right : cr.left - r.right;
        var centerAhead = dx > 0 ? (r.left + r.width / 2) > cx + 1 : (r.left + r.width / 2) < cx - 1;
        if (gap < -cr.width / 2 || !centerAhead) return;
        // gleiche Gruppe leicht bevorzugen
        var d = Math.max(gap, 0) + Math.abs((r.top + r.height / 2) - (cr.top + cr.height / 2)) * 0.5 + (groupOf(e) === groupOf(cur) ? 0 : 40);
        if (d < bestD) { bestD = d; best = e; }
      });
      if (best) focus(best);
      return true; // am Zeilenende stehen bleiben (kein Scrollen, kein Sprung)
    }

    // hoch/runter: nächste Zeile finden. Die Kopfleiste ist fest (sticky) – sie zählt nur, wenn es im Inhalt
    // nach oben nichts mehr gibt; aus der Kopfleiste heraus geht es nur nach unten in den Inhalt.
    if (inHeader(cur)) {
      if (dy < 0) return true;
      if (lastContent && lastContent.isConnected && visible(lastContent)) { focus(lastContent); return true; }
      var hb = document.querySelector('.top').getBoundingClientRect().bottom;
      var below = cands.filter(function (e) { return !inHeader(e) && e.getBoundingClientRect().top >= hb - 4; })[0];
      if (below) focus(below);
      return true;
    }
    var content = cands.filter(function (e) { return !inHeader(e); });
    var rows = content.map(function (e) { return { e: e, r: e.getBoundingClientRect() }; }).filter(function (o) {
      var gap = dy > 0 ? o.r.top - cr.bottom : cr.top - o.r.bottom;
      var centerAhead = dy > 0 ? (o.r.top + o.r.height / 2) > (cr.top + cr.height / 2) + 4 : (o.r.top + o.r.height / 2) < (cr.top + cr.height / 2) - 4;
      return centerAhead && gap > -Math.min(o.r.height, cr.height) / 2;
    });
    if (!rows.length) {
      if (dy < 0) { var act = document.querySelector('.nav a.on') || cands.filter(inHeader)[0]; if (act && visible(act)) focus(act); }
      return true;
    }
    rows.forEach(function (o) { o.gap = Math.max(0, dy > 0 ? o.r.top - cr.bottom : cr.top - o.r.bottom); });
    var minGap = Math.min.apply(null, rows.map(function (o) { return o.gap; }));
    var row = rows.filter(function (o) { return o.gap <= minGap + 12; });

    var target = null;
    // Gruppe mit Gedächtnis (z. B. eine Reihe Karten): zuletzt fokussiertes Element dieser Gruppe
    if (!target) {
      var g = groupOf(row[0].e);
      if (g && g !== groupOf(cur) && g.__pfLast && g.__pfLast.isConnected && visible(g.__pfLast) && row.some(function (o) { return groupOf(o.e) === g; })) {
        var lr = g.__pfLast.getBoundingClientRect();
        if (lr.right > 0 && lr.left < innerWidth) target = g.__pfLast; // nur, wenn horizontal noch im Bild
      }
    }
    // Reiter-/Chip-Gruppe ohne Gedächtnis: das aktive Element (z. B. gewählter Reiter)
    if (!target) {
      var g2 = groupOf(row[0].e);
      var on = g2 && g2 !== groupOf(cur) && row.filter(function (o) { return groupOf(o.e) === g2 && (o.e.classList.contains('on') || o.e.getAttribute('aria-selected') === 'true'); })[0];
      if (on) target = on.e;
    }
    if (!target) {
      // horizontal nächstes Element der Zeile (Überlappung bevorzugt)
      var bestS = Infinity;
      row.forEach(function (o) {
        var ov = Math.min(o.r.right, cr.right) - Math.max(o.r.left, cr.left);
        var s = ov > 0 ? -ov / 1000 : Math.abs((o.r.left + o.r.width / 2) - cx);
        if (s < bestS) { bestS = s; target = o.e; }
      });
    }
    if (target) focus(target);
    return true;
  }

  // Gedächtnis: letzter Inhalt und letztes Element je Gruppe
  document.addEventListener('focusin', function (ev) {
    var t = ev.target;
    if (!t || t === document.body) return;
    if (!inHeader(t) && document.getElementById('app') && document.getElementById('app').contains(t)) lastContent = t;
    var g = t.closest && groupOf(t);
    if (g) g.__pfLast = t;
  });

  document.addEventListener('keydown', function (ev) {
    var d = DIRS[ev.key];
    if (!d || ev.altKey || ev.ctrlKey || ev.metaKey) return;
    // Manga-Leser: hoch/runter scrollt die Seiten
    if (document.body.classList.contains('reader') && d[1] !== 0) return;
    var a = document.activeElement;
    // In Textfeldern links/rechts für den Cursor, solange er nicht am Rand steht
    if (a && /^(INPUT|TEXTAREA)$/.test(a.tagName) && d[0] !== 0 && a.value) {
      var atStart = a.selectionStart === 0 && a.selectionEnd === 0, atEnd = a.selectionStart === a.value.length;
      if ((d[0] < 0 && !atStart) || (d[0] > 0 && !atEnd)) return;
    }
    if (a && a.tagName === 'SELECT' && d[1] !== 0 && !window.PF) return;
    if (move(d[0], d[1])) ev.preventDefault();
  }, true);

  window.pfSpatial = { move: move, ensureVisible: ensureVisible };
})();
