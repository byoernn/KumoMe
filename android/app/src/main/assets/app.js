// KumoMe – App-Oberfläche. Daten kommen aus den Proxer-Desktopseiten (über die App geladen, mit deinem Login).
(function () {
  var $app = document.getElementById('app');
  var LANG = { gersub: 'GerSub', gerdub: 'GerDub', engsub: 'EngSub', engdub: 'EngDub', de: 'Deutsch', en: 'Englisch' };
  var LANG_ORDER = ['gersub', 'gerdub', 'engsub', 'engdub', 'de', 'en'];
  var isTv = PF.isTv();
  document.documentElement.classList.toggle('tv', !!isTv);

  // ------------------------------------------------------------ Hilfen
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function fmt(ms) { var s = Math.floor((ms || 0) / 1000), h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60); return (h ? h + ':' + ('0' + m).slice(-2) : m) + ':' + ('0' + s % 60).slice(-2); }
  function mins(ms) { return Math.max(1, Math.round(ms / 60000)) + ' Min'; }
  function hue(s) { var h = 7; s = String(s || ''); for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 360; return h; }
  function json(s, d) { try { return JSON.parse(s); } catch (e) { return d; } }

  // ------------------------------------------------------------ Profile
  // Mehrere Proxer-Konten auf einem Gerät: App-Daten je Profil getrennt ablegen. Profil 1 (Kennung "")
  // nutzt die alten Schlüssel, damit vorhandene Daten erhalten bleiben.
  var PROF = (PF.profileId && PF.profileId()) || '';
  var PER_PROFILE = { 'pf-auth-at': 1, 'pf-dub': 1, 'pf-last-detail': 1, 'pf-last-read': 1, 'pf-read': 1, 'pf-theme': 1 };
  function lk(k) { return PROF && PER_PROFILE[k] ? PROF + ':' + k : k; }
  function profiles() { return PF.profiles ? json(PF.profiles(), []) || [] : []; }
  function curProfile() { return profiles().filter(function (p) { return p.current; })[0] || { id: '', name: 'Profil 1', color: '#5aa9ff' }; }
  function profChosen() { try { return sessionStorage.getItem('pf-prof-chosen') === '1'; } catch (e) { return true; } }
  // ------------------------------------------------------------ Updates (GitHub Releases)
  var upd = json(localStorage.getItem('pf-upd'), null);
  function updBar() {
    if (!upd || !upd.newer) return '';
    return '<div class="upd" id="upd"><span>⬆ <b>KumoMe ' + esc(upd.version) + '</b> ist da.</span><button class="btn small" id="updb">' + (isTv ? 'So installieren' : 'Herunterladen') + '</button>' +
      '<div class="updi" id="updi" hidden></div></div>';
  }
  function wireUpd() {
    var b = document.getElementById('updb'); if (!b) return;
    b.onclick = function () {
      var info = document.getElementById('updi');
      if (PF.installUpdate(upd.apk)) {
        info.textContent = 'Der Download läuft im Browser. Danach die Datei „' + upd.apk.split('/').pop() + '“ öffnen und installieren – Anmeldung und Verlauf bleiben erhalten.';
      } else {
        // Fire TV (kein Browser): per adb vom Handy/PC oder mit der App „Downloader“
        info.innerHTML = 'Auf dem Fernseher die neue Version per <b>adb</b> installieren (<code>adb install -r KumoMe-' + esc(upd.version) + '.apk</code>) oder in der App <b>Downloader</b> diese Adresse eingeben:<br><code class="url">' + esc(upd.apk) + '</code>';
      }
      info.hidden = false;
    };
  }
  window.pfOnUpdate = function (r) {
    var manual = updManual; updManual = false;
    upd = r; try { localStorage.setItem('pf-upd', JSON.stringify(r)); localStorage.setItem('pf-upd-at', String(Date.now())); } catch (e) {}
    var st = document.getElementById('ups');
    if (st) st.textContent = !r ? 'Keine Version gefunden (keine Verbindung zu GitHub?)' : r.newer ? 'Neue Version ' + r.version + ' verfügbar' : 'Du hast die aktuelle Version (' + r.version + ')';
    if (r && r.newer && !document.getElementById('upd')) {
      var host = document.getElementById('updh'); if (host) { host.innerHTML = updBar(); wireUpd(); }
    }
    if (manual && r && !r.newer) PF.toast('KumoMe ist aktuell');
  };
  var updManual = false;
  function autoCheckUpdate() {
    if (!PF.checkUpdate) return;
    var at = +localStorage.getItem('pf-upd-at') || 0;
    if (Date.now() - at > 20 * 3600000) PF.checkUpdate();
  }
  if (upd && upd.version && upd.newer && PF.version() === upd.version) { upd = null; try { localStorage.removeItem('pf-upd'); } catch (e) {} }

  function switchProfile(id, hash) {
    try { sessionStorage.clear(); sessionStorage.setItem('pf-prof-chosen', '1'); } catch (e) {}
    if (id === PROF) { location.hash = hash || '#/'; return; }
    PF.switchProfile(id, hash || '#/');
  }

  // Bekannte Titel/Bilder merken (für Karten ohne eigene Daten)
  var meta = json(localStorage.getItem('pf-meta'), {}) || {};
  function remember(items) {
    var changed = false;
    (items || []).forEach(function (i) {
      if (!i || !i.id) return;
      var m = meta[i.id] || (meta[i.id] = {});
      if (i.title && m.title !== i.title) { m.title = i.title; changed = true; }
      if (i.img && m.img !== i.img) { m.img = i.img; changed = true; }
      if (i.kind && m.kind !== i.kind) { m.kind = i.kind; changed = true; }
    });
    if (changed) try { localStorage.setItem('pf-meta', JSON.stringify(meta)); } catch (e) {}
  }
  function imgFor(id, img) { return img || (meta[id] && meta[id].img) || Proxer.coverGuess(id); }
  function titleFor(id, t) { return t || (meta[id] && meta[id].title) || ('Anime ' + id); }

  // ------------------------------------------------------------ Laden über die App
  var cbs = {}, seq = 0, cache = {};
  window.pfOnFetch = function (id, status, url, html) { var cb = cbs[id]; delete cbs[id]; if (cb) cb(status, url, html); };
  // ------------------------------------------------------------ Design
  var THEMES = [['kumome', 'KumoMe', '#5aa9ff'], ['proxer', 'Proxer', '#ff9a1f'], ['sakura', 'Sakura', '#ff8cc0'],
    ['matcha', 'Matcha', '#7fd88a'], ['lavendel', 'Lavendel', '#b79bff'], ['glut', 'Glut', '#ff8a65']];
  function themeName() { try { return localStorage.getItem(lk('pf-theme')) || 'kumome'; } catch (e) { return 'kumome'; } }
  function applyTheme() {
    var t = themeName(), de = document.documentElement;
    if (t === 'kumome') de.removeAttribute('data-theme'); else de.setAttribute('data-theme', t);
    var b = t === 'proxer' ? bannerUrl() : '';
    de.classList.toggle('banner', !!b);
    if (b) de.style.setProperty('--banner', 'url("' + b.replace(/"/g, '') + '")'); else de.style.removeProperty('--banner');
  }
  function bannerUrl() { try { var o = JSON.parse(localStorage.getItem('pf-banner') || 'null'); return o && o.u || ''; } catch (e) { return ''; } }
  /** Proxers aktuelles Startseiten-Banner (wechselt z. B. im Advent täglich) – höchstens alle 3 Stunden neu holen. */
  function refreshBanner() {
    if (themeName() !== 'proxer') return;
    var o = null; try { o = JSON.parse(localStorage.getItem('pf-banner') || 'null'); } catch (e) {}
    if (o && Date.now() - o.t < 3 * 3600000) return;
    get('https://proxer.me/', 3 * 3600000).then(function (r) {
      var m = /#wrapper\s*\{[^}]*background-image\s*:\s*url\(\s*['"]?([^'")\s]+)/i.exec(r.html || '');
      if (!m) return;
      var u = m[1].indexOf('//') === 0 ? 'https:' + m[1] : m[1].indexOf('/') === 0 ? 'https://proxer.me' + m[1] : m[1];
      try { localStorage.setItem('pf-banner', JSON.stringify({ u: u, t: Date.now() })); } catch (e) {}
      applyTheme();
      var pb = document.querySelector('.pbanner'); if (pb) pb.hidden = false;
    }).catch(function () {});
  }
  applyTheme();

  function get(url, maxAge) {
    var c = cache[url];
    if (c && Date.now() - c.t < (maxAge == null ? 120000 : maxAge)) return Promise.resolve(c.r);
    return new Promise(function (resolve, reject) {
      var id = ++seq;
      var timer = setTimeout(function () { if (cbs[id]) { delete cbs[id]; reject({ type: 'network', url: url, timeout: true }); } }, 45000);
      cbs[id] = function (status, finalUrl, html) {
        clearTimeout(timer);
        if (Proxer.isChallenge(status, html)) return reject({ type: 'challenge', url: url });
        if (!status) return reject({ type: 'network', url: url });
        var doc = Proxer.parse(html);
        if (Proxer.isCaptcha(doc)) return reject({ type: 'captcha', url: url });
        var r = { status: status, url: finalUrl, html: html, doc: doc };
        cache[url] = { t: Date.now(), r: r };
        resolve(r);
      };
      PF.fetch(url, id);
    });
  }
  // Seite mit ausgeführtem JavaScript (Proxer lädt manche Listen nach)
  function getRendered(url) {
    if (!PF.fetchRendered) return Promise.reject({ type: 'network', url: url });
    return new Promise(function (resolve, reject) {
      var id = ++seq;
      cbs[id] = function (status, finalUrl, html) {
        if (!status) return reject({ type: 'network', url: url });
        var r = { status: status, url: finalUrl, html: html, doc: Proxer.parse(html) };
        if (Proxer.isCaptcha(r.doc)) return reject({ type: 'captcha', url: url });
        resolve(r);
      };
      PF.fetchRendered(url, id);
    });
  }
  // Lesezeichen laden; wenn die normale Seite keine liefert, einmal mit JavaScript nachladen
  function getBookmarks(maxAge) {
    return get(Proxer.urls.bookmarks, maxAge).then(function (r) {
      if (Proxer.bookmarks(r.doc).length || needLogin(r)) return r;
      return getRendered(Proxer.urls.bookmarks).then(function (r2) {
        if (Proxer.bookmarks(r2.doc).length) { cache[Proxer.urls.bookmarks] = { t: Date.now(), r: r2 }; return r2; }
        return r;
      }).catch(function () { return r; });
    });
  }
  var acts = {}, aseq = 0;
  window.pfOnAction = function (id, r) { var cb = acts[id]; delete acts[id]; if (cb) cb(r); };
  function action(kind, url) { return new Promise(function (res) { var id = ++aseq; acts[id] = res; PF.action(kind, url, id); }); }
    function needLogin(r) { var n = Proxer.needsLogin(r.doc, r.url); if (n) { authOk = false; try { sessionStorage.removeItem('pf-auth'); localStorage.removeItem(lk('pf-auth-at')); } catch (e) {} } return n; }

  // ------------------------------------------------------------ Bausteine
  function card(o) {
    // o: id, title, img, sub, pct, badge, time, href
    var known = (o.title && !Proxer.junk(o.title)) ? o.title : (meta[o.id] && meta[o.id].title);
    var title = known || 'Anime ' + o.id;
    return '<a class="card" href="' + (o.href || '#/anime/' + o.id) + '" data-id="' + esc(o.id) + '"' + (known ? '' : ' data-missing="1"') + '>' +
      '<img class="poster" loading="lazy" src="' + esc(imgFor(o.id, o.img)) + '" alt="" onerror="pfImgErr(this)" data-t="' + esc(title) + '">' +
      (o.badge ? '<span class="badge">' + esc(o.badge) + '</span>' : '') +
      (o.time ? '<span class="time">' + esc(o.time) + '</span>' : '') +
      '<div class="info"><b>' + esc(title) + '</b>' + (o.sub ? '<small>' + esc(o.sub) + '</small>' : '') +
      (o.pct ? '<div class="bar"><i style="width:' + Math.min(100, o.pct) + '%"></i></div>' : '') + '</div></a>';
  }
  window.pfImgErr = function (img) {
    var t = img.getAttribute('data-t') || '';
    var d = document.createElement('div');
    d.className = 'ph'; d.style.background = 'linear-gradient(160deg,hsl(' + hue(t) + ',50%,32%),hsl(' + hue(t) + ',45%,16%))';
    img.replaceWith(d);
  };
  // Fehlende Titel/Cover über die Infoseite nachladen (max. 3 gleichzeitig)
  var fillQueue = [], filling = 0;
  function fillMissing(root) {
    [].forEach.call(root.querySelectorAll('.card[data-missing]'), function (c) {
      c.removeAttribute('data-missing');
      fillQueue.push(c);
    });
    pump();
  }
  function pump() {
    while (filling < 3 && fillQueue.length) {
      var c = fillQueue.shift(), id = c.getAttribute('data-id');
      if (meta[id] && meta[id].title) { applyMeta(c, id); continue; }
      filling++;
      (function (c, id) {
        get(Proxer.urls.info(id), 3600000).then(function (r) {
          var d = Proxer.detail(r.doc, id);
          if (d.title && !Proxer.junk(d.title)) remember([{ id: id, title: d.title, img: d.img }]);
          applyMeta(c, id);
        }).catch(function () {}).then(function () { filling--; pump(); });
      })(c, id);
    }
  }
  function applyMeta(c, id) {
    var m = meta[id]; if (!m) return;
    var b = c.querySelector('.info b'); if (b && m.title) b.textContent = m.title;
    var ph = c.querySelector('.ph');
    if (ph && m.img) { var im = document.createElement('img'); im.className = 'poster'; im.src = m.img; im.setAttribute('data-t', m.title || ''); im.onerror = function () { pfImgErr(im); }; ph.replaceWith(im); }
  }

  function row(title, cards, more, emptyText) {
    if (!cards.length && !emptyText) return '';
    return '<section class="row"><h2>' + esc(title) + (more ? ' <a href="' + more + '">Alle ›</a>' : '') + '</h2>' +
      (cards.length ? '<div class="slider">' + cards.join('') + '</div>' : '<div class="msg" style="text-align:left;padding:4px 0">' + (emptyText.html || esc(emptyText)) + '</div>') + '</section>';
  }
  function loading(t) { return '<div class="loading" role="status">' + esc(t || 'Lädt …') + '</div>'; }
  function errorBox(e) {
    if (e && e.type === 'login') { location.hash = '#/login'; return ''; }
    var title = 'Das hat nicht geklappt', text = '', btn = '';
    if (e && e.type === 'challenge') { title = 'Sicherheitsprüfung'; text = 'Proxer bzw. Cloudflare möchte kurz prüfen, ob du ein Mensch bist.'; btn = '<button class="btn" data-open="' + esc(e.url) + '">Prüfung auf proxer.me öffnen ↗</button>'; }
    else if (e && e.type === 'captcha') { title = 'Kurze Bestätigung'; text = 'Proxer möchte einmal bestätigen, dass du kein Roboter bist. Dafür öffnet sich kurz Proxers eigene Prüfseite – danach geht es automatisch hier weiter.'; btn = '<button class="btn" data-captcha="' + esc(e.url) + '">Jetzt bestätigen</button>'; autoCaptcha(e.url); }
    else if (e && e.type === 'network') { text = 'Keine Verbindung zu Proxer.'; }
    else text = (e && e.message) || String(e || '');
    return '<div class="msg"><h2>' + esc(title) + '</h2><p>' + esc(text) + '</p><div class="actions">' + btn +
      '<button class="btn sec" data-retry>Erneut versuchen</button></div></div>';
  }
  var lastCaptcha = 0;
  function openCaptcha(url) { lastCaptcha = Date.now(); if (PF.captcha) PF.captcha(url, location.hash || '#/'); else PF.openProxer(url); }
  function autoCaptcha(url) { if (Date.now() - lastCaptcha > 60000) setTimeout(function () { openCaptcha(url); }, 600); }
  // Leere Lesezeichenliste: kann auch heißen, dass Proxer etwas anderes geliefert hat
  var emptyHint = { html: 'Keine Lesezeichen gefunden. Falls du welche hast: <a href="javascript:void 0" data-open="https://proxer.me/ucp?s=reminder">auf proxer.me prüfen ↗</a> ' +
    'oder unter „Mehr → Diagnose senden“ die Seite schicken.' };
  function wire(root) {
    [].forEach.call(root.querySelectorAll('[data-captcha]'), function (b) { b.onclick = function () { openCaptcha(b.getAttribute('data-captcha')); }; });
    [].forEach.call(root.querySelectorAll('[data-open]'), function (b) { b.onclick = function () { PF.openProxer(b.getAttribute('data-open')); }; });
    [].forEach.call(root.querySelectorAll('[data-retry]'), function (b) { b.onclick = function () { cache = {}; route(); }; });
  }
  // ---- Barrierefreiheit: Zustände und Namen für Screenreader nachtragen (nach jedem Rendern) ----
  var EMOJI = /^\s*((?:\p{Extended_Pictographic}|[⌂☰ⓘ↺▶✓✕＋⚙☁↗›‹←→])(?:\uFE0F)?)\s*/u;
  function hideIcon(el) {
    var t = el.firstChild;
    if (!t || t.nodeType !== 3) return;
    var m = t.nodeValue.match(EMOJI);
    if (!m || /^[✓✕＋]$/.test(m[1]) && el.classList.contains('g')) return;
    var sp = document.createElement('span'); sp.setAttribute('aria-hidden', 'true'); sp.textContent = m[1] + ' ';
    t.nodeValue = t.nodeValue.slice(m[0].length);
    el.insertBefore(sp, t);
  }
  function a11y(root) {
    [].forEach.call(root.querySelectorAll('.ico, .play, .sw, .nav i, .ep .play'), function (e) { e.setAttribute('aria-hidden', 'true'); });
    [].forEach.call(root.querySelectorAll('h1, h2, h3, .btn, .chip, .tab, .tile b, .fsec'), hideIcon);
    [].forEach.call(root.querySelectorAll('.dtabs .tab'), function (b) {
      if (b.tagName === 'A') { if (b.classList.contains('on')) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); return; }
      b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', b.classList.contains('on'));
    });
    [].forEach.call(root.querySelectorAll('.chip, .seg a'), function (c) {
      var on = c.classList.contains('on');
      if (c.classList.contains('g')) {
        var g = c.textContent.replace(/^[✓✕]\s*/, '').trim();
        c.setAttribute('aria-label', g + ': ' + (c.classList.contains('in') ? 'muss enthalten sein' : c.classList.contains('ex') ? 'ausgeschlossen' : 'egal'));
      } else if (c.tagName === 'BUTTON' || /^javascript/.test(c.getAttribute('href') || '')) {
        if (c.tagName === 'A') c.setAttribute('role', 'button');
        c.setAttribute('aria-pressed', on);
      } else if (on) c.setAttribute('aria-current', 'true'); else c.removeAttribute('aria-current');
    });
    [].forEach.call(root.querySelectorAll('#ab,#dm'), function (ab) { ab.setAttribute('role', 'switch'); ab.setAttribute('aria-checked', ab.classList.contains('on')); });
    [].forEach.call(root.querySelectorAll('.selects select'), function (sel) {
      if (sel.hasAttribute('aria-label')) return;
      var years = [].every.call(sel.options, function (o) { return /^\s*\d{4}\s*$/.test(o.textContent); });
      sel.setAttribute('aria-label', years ? 'Jahr' : 'Jahreszeit');
    });
    [].forEach.call(root.querySelectorAll('.msg'), function (m) { if (!m.hasAttribute('role')) m.setAttribute('role', 'status'); });
    [].forEach.call(root.querySelectorAll('.hero .bgimg'), function (b) {
      if (!/url\((['"]?)[^'")]+\1\)/.test(b.style.backgroundImage || '')) b.parentNode.classList.add('noimg');
    });
    var dg = root.querySelector('#dgs'); if (dg) dg.setAttribute('aria-live', 'polite');
  }
  var a11yQueued = false;
  new MutationObserver(function () {
    if (a11yQueued) return; a11yQueued = true;
    requestAnimationFrame(function () { a11yQueued = false; a11y(document.body); });
  }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
  a11y(document.body);

  // Startfokus einer Ansicht (Fernseher): Hauptaktion bzw. erster Inhalt, nicht Suchfeld oder Spenden-Knopf
  function focusFirst(prefer) {
    if (!isTv) return;
    if (viewRestoring && document.activeElement && $app.contains(document.activeElement)) return;
    function q(sel) { return sel && [].filter.call($app.querySelectorAll(sel), function (e) { return e.offsetWidth > 0 && !e.closest('[hidden]'); })[0]; }
    var el = q(prefer) || q('.hero .btn') || q('.card, .ep, .tile') || q('.btn:not(#dn):not(#sf .btn)') || q('.chip, input');
    if (el) { el.focus({ preventScroll: true }); if (window.pfSpatial) pfSpatial.ensureVisible(el); }
  }
  function nextOf(h) { return h.watched ? h.episode + 1 : h.episode; }
  // Lesefortschritt Manga (lokal): {id: {id,title,ch,lang,page,count,done,updated}}
  function readStore() { return json(localStorage.getItem(lk('pf-read')), {}) || {}; }
  function readList() { var st = readStore(); return Object.keys(st).map(function (k) { return st[k]; }).sort(function (a, b) { return b.updated - a.updated; }); }
  function saveRead(e) { var st = readStore(); e.updated = Date.now(); st[e.id] = e; try { localStorage.setItem(lk('pf-read'), JSON.stringify(st)); } catch (x) {} }

  // ------------------------------------------------------------ Seiten
  var views = {};

  views.login = function () {
    document.body.classList.add('hide-nav');
    $app.innerHTML = '<div class="login"><div class="logo">Kumo<span>Me</span></div>' +
      '<p class="tag">Anime schauen &amp; Manga lesen – mit deinem proxer.me-Konto.</p>' +
      '<p>Melde dich einmal mit deinem Proxer-Konto an. Die Anmeldung findet direkt auf <b>proxer.me</b> statt; die App merkt sich die Anmeldung.</p>' +
      '<button class="btn red" id="lg">Mit Proxer anmelden ↗</button>' +
      (profiles().length > 1 ? '<p class="reg">Profil: <b>' + esc(curProfile().name) + '</b> · <a href="#/profiles">anderes Profil wählen</a></p>' : '') +
      '<p class="reg">Noch kein Proxer-Konto? <a href="javascript:void 0" id="rg">Kostenlos auf proxer.me registrieren ↗</a></p>' +
      '<p class="disc">KumoMe ist eine inoffizielle App und gehört nicht zu Proxer.Me. Sie zeigt die Inhalte von proxer.me nur in einer eigenen Oberfläche an. ' +
      '<a href="#/about">Mehr erfahren</a></p></div>';
    document.getElementById('lg').onclick = function () { PF.login(); };
    document.getElementById('rg').onclick = function () { PF.openProxer('https://proxer.me/register'); };
    if (isTv) document.getElementById('lg').focus();
  };

  function avatar(p, big) {
    var sv = window.KAvatar && KAvatar.svg(p.avatar);
    return '<span class="av' + (big ? ' big' : '') + '" style="background:' + esc(p.color) + '" aria-hidden="true">' + (sv || esc((p.name || '?').trim().charAt(0).toUpperCase())) + '</span>';
  }
  // Profilauswahl („Wer schaut?“), Verwaltung und Editor (Name, Figur, Deko, Farbe)
  views.profiles = function (tok, mode, eid) {
    document.body.classList.add('hide-nav');
    var list = profiles();
    if (mode === 'add' || eid !== undefined) return profileEditor(tok, mode === 'add' ? null : list.filter(function (x) { return x.id === eid; })[0]);
    var edit = mode === 'edit';
    $app.innerHTML = '<div class="login profs"><div class="logo">Kumo<span>Me</span></div><h2>' + (edit ? 'Profile verwalten' : 'Wer schaut?') + '</h2>' +
      '<div class="ptiles tiles">' + list.map(function (p) {
        return '<' + (edit ? 'a href="#/profiles/e/' + esc(p.id) + '"' : 'button data-id="' + esc(p.id) + '"') + ' class="ptile" data-pid="' + esc(p.id) + '">' + avatar(p, true) + '<b>' + esc(p.name) + '</b>' +
          (edit ? '<small>✎ bearbeiten</small>' : (p.current && list.length > 1 ? '<small>zuletzt aktiv</small>' : '')) + '</' + (edit ? 'a' : 'button') + '>';
      }).join('') +
      (edit ? '' : '<a class="ptile add" href="#/profiles/add"><span class="av big plus" aria-hidden="true">+</span><b>Neues Profil</b></a>') + '</div>' +
      '<div class="actions" style="justify-content:center">' + (edit ? '<a class="btn" href="#/profiles">Fertig</a>' : '<a class="btn sec" href="#/profiles/edit">✎ Profile bearbeiten</a>') + '</div>' +
      '<p class="disc">Proxer selbst kennt keine Unterprofile – jedes Profil ist ein eigenes Proxer-Konto. Die Anmeldungen werden nur auf diesem Gerät gespeichert.</p></div>';
    [].forEach.call($app.querySelectorAll('.ptile[data-id]'), function (b) {
      b.onclick = function () { switchProfile(b.getAttribute('data-id'), '#/'); };
    });
    focusFirst('.ptile[data-pid="' + PROF + '"]');
  };
  function profileEditor(tok, p) {
    var isNew = !p, list = profiles(), K = window.KAvatar;
    var figs = K.figures.map(function (f) { return f[0]; });
    var st = isNew ? { name: '', fig: figs[Math.floor(Math.random() * figs.length)], deco: '', color: K.colors[list.length % K.colors.length] }
      : { name: p.name, fig: K.parse(p.avatar).fig, deco: K.parse(p.avatar).deco, color: p.color };
    function spec(f, d) { return (f || st.fig) + '.' + (d === undefined ? st.deco : d); }
    function pick(cls, items, cur, label) {
      return '<div class="avpick tiles" role="group" aria-label="' + label + '">' + items.map(function (it) {
        return '<button class="avb ' + cls + '" data-v="' + esc(it[0]) + '" aria-pressed="' + (it[0] === cur) + '" aria-label="' + esc(it[1]) + '" title="' + esc(it[1]) + '"></button>';
      }).join('') + '</div>';
    }
    $app.innerHTML = '<div class="login profs pedit"><div class="logo">Kumo<span>Me</span></div><h2>' + (isNew ? 'Neues Profil' : 'Profil bearbeiten') + '</h2>' +
      '<div id="pv"></div>' +
      '<input id="pn" class="pinput" maxlength="24" placeholder="Name, z. B. Mia" aria-label="Name des Profils" autocomplete="off" value="' + esc(st.name) + '">' +
      (isNew ? '<p>Jedes Profil meldet sich mit einem eigenen Proxer-Konto an und hat eigene Lesezeichen, Listen und einen eigenen Verlauf.</p>' : '') +
      '<h3>Figur</h3>' + pick('fig', K.figures, st.fig, 'Figur') +
      '<h3>Deko</h3>' + pick('deco', K.decos, st.deco, 'Deko') +
      '<h3>Farbe</h3><div class="avpick colpick tiles" role="group" aria-label="Farbe">' + K.colors.map(function (c) {
        return '<button class="colb" data-v="' + c + '" style="background:' + c + '" aria-pressed="' + (c === st.color) + '" aria-label="Farbe ' + c + '"></button>';
      }).join('') + '</div>' +
      '<div class="actions" style="justify-content:center"><button class="btn" id="pok">' + (isNew ? 'Weiter zur Anmeldung' : 'Speichern') + '</button>' +
      '<a class="btn sec" href="' + (isNew ? '#/profiles' : '#/profiles/edit') + '">Abbrechen</a>' +
      (!isNew && !p.current ? '<button class="btn sec" id="pdel">🗑 Löschen</button>' : '') + '</div>' +
      (!isNew && p.current ? '<p class="disc">Das aktive Profil kann nicht gelöscht werden – zum Löschen erst zu einem anderen Profil wechseln.</p>' : '') + '</div>';
    var inp = document.getElementById('pn');
    function paint() {
      st.name = inp.value;
      document.getElementById('pv').innerHTML = avatar({ name: st.name || '?', color: st.color, avatar: spec() }, true);
      [].forEach.call($app.querySelectorAll('.avb.fig'), function (b) { var v = b.getAttribute('data-v'); b.style.background = st.color; b.setAttribute('aria-pressed', v === st.fig); if (!b.firstChild) b.innerHTML = K.svg(v + '.'); });
      [].forEach.call($app.querySelectorAll('.avb.deco'), function (b) { var v = b.getAttribute('data-v'); b.style.background = st.color; b.setAttribute('aria-pressed', v === st.deco); b.innerHTML = (K.svg(spec(null, v)) || '') + (v ? '' : '<i>ohne</i>'); });
      [].forEach.call($app.querySelectorAll('.colb'), function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-v') === st.color); });
    }
    paint();
    inp.oninput = function () { st.name = inp.value; };
    $app.querySelector('.pedit').addEventListener('click', function (ev) {
      var b = ev.target.closest('.avb, .colb'); if (!b) return;
      var v = b.getAttribute('data-v');
      if (b.classList.contains('fig')) st.fig = v; else if (b.classList.contains('deco')) st.deco = v; else st.color = v;
      paint();
    });
    function save() {
      var id = isNew ? PF.addProfile(inp.value || '') : p.id;
      if (!id && isNew) return;
      PF.updateProfile(id, inp.value || '', spec(), st.color);
      if (isNew) switchProfile(id, '#/login'); else { PF.toast('Gespeichert'); location.hash = '#/profiles/edit'; }
    }
    document.getElementById('pok').onclick = save;
    inp.onkeydown = function (e) { if (e.key === 'Enter') { e.preventDefault(); if (isNew) save(); else inp.blur(); } };
    var del = document.getElementById('pdel');
    if (del) del.onclick = function () {
      if (!confirm('Profil „' + p.name + '“ löschen? Die Anmeldung und der Verlauf dieses Profils werden von diesem Gerät entfernt.')) return;
      if (PF.removeProfile(p.id)) {
        Object.keys(PER_PROFILE).forEach(function (k) { try { localStorage.removeItem(p.id ? p.id + ':' + k : k); } catch (e) {} });
        PF.toast('Profil gelöscht');
      }
      location.hash = profiles().length > 1 ? '#/profiles/edit' : '#/profiles';
    };
    if (isNew) inp.focus(); else focusFirst($app.querySelector('.avb.fig[aria-pressed="true"]') ? '.avb.fig[aria-pressed="true"]' : '.avb.fig');
  }

  views.home = function (tok) {
    var hist = json(PF.history(), []);
    remember(hist.map(function (h) { return { id: h.id, title: h.title }; }));
    var h = hist[0];
    var hero = '';
    if (h) {
      var ep = nextOf(h), rest = h.watched ? 0 : h.duration - h.position;
      hero = '<div class="hero"><div class="bgimg" style="background-image:url(\'' + esc(imgFor(h.id)) + '\')"></div><div class="in">' +
        '<div class="kicker">Weiterschauen</div><h1>' + esc(titleFor(h.id, h.title)) + '</h1>' +
        '<p>Folge ' + ep + (rest > 30000 ? ' · noch ' + mins(rest) : '') + ' · ' + (LANG[h.lang] || h.lang) + '</p>' +
        '<div class="actions"><button class="btn" id="hp">▶ ' + (h.position > 5000 && !h.watched ? 'Weiterschauen' : 'Abspielen') + '</button>' +
        '<a class="btn sec" href="#/anime/' + h.id + '">ⓘ Details</a></div></div></div>';
    }
    var cont = hist.map(function (e) {
      var pct = e.watched ? 0 : (e.duration ? e.position / e.duration * 100 : 0);
      return card({ id: e.id, title: e.title, sub: 'Folge ' + nextOf(e) + (pct ? ' · ' + fmt(e.position) : ''), pct: pct });
    });
    var reads = readList();
    var contRead = reads.map(function (e) {
      return card({ id: e.id, title: e.title, sub: 'Kapitel ' + (e.done ? e.ch + 1 : e.ch) + (e.done ? '' : ' · S. ' + (e.page + 1) + '/' + e.count),
        pct: e.done ? 0 : (e.page + 1) / e.count * 100, href: '#/anime/' + e.id });
    });
    var donate = '<div class="donate"><span>💛 Proxer lebt von seiner Community – unterstütze proxer.me mit einer Spende.</span>' +
      '<button class="btn small" id="dn">Spenden ↗</button></div>';
    var pban = themeName() === 'proxer' ? '<div class="pbanner" aria-hidden="true"' + (bannerUrl() ? '' : ' hidden') + '></div>' : '';
    refreshBanner();
    $app.innerHTML = pban + '<div id="updh">' + updBar() + '</div>' + donate + hero + '<div id="bm">' + loading('Lade Watchlist …') + '</div>' + row('▶ Weiterschauen', cont) + row('📖 Weiterlesen', contRead) + '<div id="cal"></div>';
    wireUpd(); autoCheckUpdate();
    document.getElementById('dn').onclick = function () { if (PF.donate) PF.donate(); else PF.openProxer('https://proxer.me/donate'); };
    if (h) document.getElementById('hp').onclick = function () { PF.play(h.id, nextOf(h), h.lang); };
    if (h && PF.prepareStream) setTimeout(function () { if (tok === token) PF.prepareStream(String(h.id), +nextOf(h), h.lang); }, 1200);
    fillMissing($app);
    focusFirst();

    getBookmarks(60000).then(function (r) {
      if (tok !== token) return;
      if (needLogin(r)) { location.hash = '#/login'; return; }
      var bms = Proxer.bookmarks(r.doc);
      remember(bms);
      if (!bms.length) delete cache[Proxer.urls.bookmarks];   // beim nächsten Mal neu laden
      var bmEl = document.getElementById('bm');
      var wl = bms.filter(function (b) { return b.kind !== 'manga'; }), rl = bms.filter(function (b) { return b.kind === 'manga'; });
      bmEl.innerHTML = row('🔖 Watchlist', wl.map(function (b) { return card({ id: b.id, title: b.title, img: b.img, sub: bmSub(b) }); }), '#/bookmarks',
          Proxer.isMobile(r.doc) ? 'Proxer hat die mobile Seite geliefert – bitte Diagnose senden (Mehr).' : bms.length ? 'Deine Watchlist ist leer.' : emptyHint) +
        row('📖 Readlist', rl.map(function (b) { return card({ id: b.id, title: b.title, img: b.img, sub: bmSub(b) }); }), '#/bookmarks/manga', 'Deine Readlist ist leer.');
      fillMissing(bmEl); wire(bmEl);
      if (!h) focusFirst();
      return get(Proxer.urls.calendar, 600000).then(function (c) {
        if (tok !== token) return;
        var groups = Proxer.grouped(c.doc).slice(0, 8);
        if (!groups.length) return;
        groups.forEach(function (g) { remember(g.items); });
        var el = document.getElementById('cal');
        el.innerHTML = '<section class="row"><h2 style="margin-top:30px">📅 Wochenplan</h2></section>' + groups.map(function (g) {
          return row(g.title || 'Kalender', g.items.slice(0, 40).map(function (i) {
            return card({ id: i.id, title: i.title, img: i.img, time: i.time, sub: i.ep ? 'Folge ' + i.ep : '' });
          }));
        }).join('');
        fillMissing(el);
      }).catch(function () {});
    }).catch(function (e) {
      if (tok !== token) return;
      var el = document.getElementById('bm'); el.innerHTML = errorBox(e); wire(el);
    });
  };

  function bmSub(b) { return (b.kind === 'manga' ? 'Kapitel ' : 'Folge ') + b.ep + ' · ' + (LANG[b.lang] || b.lang); }

  views.bookmarks = function (tok, which) {
    var manga = which === 'manga';
    var tabs = '<div class="tabs dtabs" style="margin-top:0">' +
      '<a class="tab ' + (manga ? '' : 'on') + '" data-replace href="#/bookmarks">🔖 Watchlist</a>' +
      '<a class="tab ' + (manga ? 'on' : '') + '" data-replace href="#/bookmarks/manga">📖 Readlist</a></div>';
    $app.innerHTML = tabs + loading('Lade Lesezeichen …');
    getBookmarks(30000).then(function (r) {
      if (tok !== token) return;
      if (needLogin(r)) { location.hash = '#/login'; return; }
      var allBms = Proxer.bookmarks(r.doc), bms = allBms.filter(function (b) { return (b.kind === 'manga') === manga; });
      remember(bms);
      if (!allBms.length) delete cache[Proxer.urls.bookmarks];
      $app.innerHTML = tabs + (bms.length ? '<section class="row"><div class="grid" style="padding-top:14px">' + bms.map(function (b) {
        return card({ id: b.id, title: b.title, img: b.img, sub: bmSub(b) });
      }).join('') + '</div></section>' : '<div class="msg">' + (allBms.length ? (manga ? 'Deine Readlist ist leer.' : 'Deine Watchlist ist leer.') : emptyHint.html) + '</div>');
      fillMissing($app); wire($app);
      focusFirst();
    }).catch(function (e) { if (tok === token) { $app.innerHTML = tabs + errorBox(e); wire($app); } });
  };

  function groupsHtml(groups, fallbackTitle) {
    return groups.map(function (g) {
      return '<section class="row day"><h2>' + esc(g.title || fallbackTitle) + '</h2><div class="grid">' +
        g.items.map(function (i) { return card({ id: i.id, title: i.title, img: i.img, time: i.time, sub: i.ep ? 'Folge ' + i.ep : '' }); }).join('') +
        '</div></section>';
    }).join('');
  }
  var notParsed = '<div class="msg"><h2>Nichts gefunden</h2><p>Die Seite konnte nicht ausgewertet werden. Unter „Mehr → Diagnose senden“ kannst du sie mir schicken.</p></div>';

  views.calendar = function (tok) {
    $app.innerHTML = loading();
    get(Proxer.urls.calendar, 600000).then(function (r) {
      if (tok !== token) return;
      var groups = Proxer.grouped(r.doc);
      groups.forEach(function (g) { remember(g.items); });
      $app.innerHTML = '<section class="row"><h2>📅 Wochenplan</h2></section>' + (groups.length ? groupsHtml(groups, 'Kalender') : notParsed);
      fillMissing($app); focusFirst();
    }).catch(function (e) { if (tok === token) { $app.innerHTML = errorBox(e); wire($app); } });
  };

  views.season = function (tok, enc) {
    var url = enc ? decodeURIComponent(enc) : Proxer.urls.season;
    $app.innerHTML = loading('Lade Season …');
    get(url, 600000).then(function (r) {
      if (tok !== token) return;
      var nav = Proxer.seasonNav(r.doc, r.url);
      var groups = Proxer.grouped(r.doc).filter(function (g) { return !/^(letzte|aktuelle|n[äa]chste)\b/i.test(g.title); });
      groups.forEach(function (g) { remember(g.items); });
      var cur = r.url;
      var head = '<section class="row"><h2>Wähle eine Season</h2></section><div class="seg">' +
        nav.quick.map(function (q) {
          var on = q.url === cur || (!enc && /aktuelle/i.test(q.label));
          var m = q.label.match(/^(\S+)\s*[-–:]?\s*(.*)$/);
          return '<a class="' + (on ? 'on' : '') + '" data-replace href="#/season/' + encodeURIComponent(q.url) + '"><small>' + esc(m ? m[1] : '') + '</small>' + esc(m && m[2] ? m[2] : q.label) + '</a>';
        }).join('') +
        '</div>';
      var sel = nav.selects.filter(function (x) { return x.name && x.form; });
      if (sel.length) {
        head += '<div class="chips selects">' + sel.map(function (x, i) {
          return '<select data-i="' + i + '">' + x.options.map(function (o) {
            return '<option value="' + esc(o.value) + '"' + (o.selected ? ' selected' : '') + '>' + esc(o.label) + '</option>';
          }).join('') + '</select>';
        }).join('') + '</div>';
      }
      $app.innerHTML = head + (groups.length ? groupsHtml(groups, 'Season') : notParsed);
      [].forEach.call($app.querySelectorAll('.selects select'), function (el) {
        el.onchange = function () {
          var u = new URL(sel[0].form);
          [].forEach.call($app.querySelectorAll('.selects select'), function (s2) { u.searchParams.set(sel[+s2.getAttribute('data-i')].name, s2.value); });
          replaceHash('#/season/' + encodeURIComponent(u.href));
        };
      });
      fillMissing($app); focusFirst();
    }).catch(function (e) { if (tok === token) { $app.innerHTML = errorBox(e); wire($app); } });
  };

  views.manga = function (tok, enc) { return views.search(tok, enc, 'manga'); };
  // Stöbern/Suche über Proxers feste Listen: /anime/KATEGORIE/SORTIERUNG/BUCHSTABE/SEITE
  var CATS = {
    anime: [['animeseries', 'Serien'], ['movie', 'Filme'], ['ova', 'OVAs'], ['airing', 'Laufend']],
    manga: [['mangaseries', 'Manga'], ['oneshot', 'One-Shots'], ['airing', 'Laufend']],
  };
  var SORTS = [['rating', '★ Bewertung'], ['clicks', '🔥 Beliebt'], ['title', 'A–Z']];
  var GENRES = ['Abenteuer', 'Action', 'Comedy', 'Drama', 'Ecchi', 'Fantasy', 'Horror', 'Isekai', 'Magic', 'Mecha', 'Mystery', 'Psychological',
    'Romance', 'School', 'Sci-Fi', 'Seinen', 'Shoujo', 'Shounen', 'Slice_of_Life', 'Sports', 'Superpower', 'Supernatural', 'Thriller'];
  function qs(o) { return Object.keys(o).filter(function (k) { return o[k]; }).map(function (k) { return k + '=' + encodeURIComponent(o[k]); }).join('&'); }

  var browseSnap = {};
  views.search = function (tok, enc, mode) {
    var manga = mode === 'manga', base = manga ? '#/manga' : '#/search', kind = manga ? 'manga' : 'anime';
    var st = { q: '', cat: CATS[kind][0][0], sort: 'rating', letter: '', lang: '', genre: '', nogenre: '', status: '', dub: '', hide: '' };
    var raw = enc ? decodeURIComponent(enc) : '';
    if (/=/.test(raw) && !/^https?:/.test(raw)) new URLSearchParams(raw).forEach(function (v, k) { if (k in st) st[k] = v; });
    else if (raw && !/^https?:/.test(raw)) st.q = raw;
    function go(ch) { var n = {}; Object.keys(st).forEach(function (k) { n[k] = st[k]; }); Object.keys(ch).forEach(function (k) { n[k] = ch[k]; }); replaceHash(base + '/' + encodeURIComponent(qs(n))); }
    var inc = st.genre ? st.genre.split(',') : [], exc = st.nogenre ? st.nogenre.split(',') : [];
    if (manga) st.dub = '';
    var nFilters = (st.lang ? 1 : 0) + inc.length + exc.length + (st.status ? 1 : 0) + (st.letter && !st.q ? 1 : 0) + (st.dub ? 1 : 0) + (st.hide ? 1 : 0);
    var chip = function (key, val, label) { return '<a class="chip' + (st[key] === val ? ' on' : '') + '" data-k="' + key + '" data-v="' + esc(val) + '" href="javascript:void 0">' + esc(label) + '</a>'; };
    var letters = ['', '0-9'].concat('ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split(''));
    $app.innerHTML = '<form class="search" id="sf"><input id="q" type="search" aria-label="' + (manga ? 'Manga' : 'Anime') + ' suchen" placeholder="' + (manga ? 'Manga' : 'Anime') + ' suchen …" enterkeyhint="search" value="' + esc(st.q) + '">' +
      '<button class="btn">Suchen</button></form>' +
      '<div class="chips scroll">' + CATS[kind].filter(function (c) { return !st.q || c[0] !== 'airing'; }).map(function (c) { return chip('cat', c[0], c[1]); }).join('') + '</div>' +
      '<div class="chips scroll" id="sort">' + SORTS.map(function (c) { return chip('sort', c[0], c[1]); }).join('') +
      '<button type="button" class="chip' + (nFilters ? ' on' : '') + '" id="ft">⚙ Filter' + (nFilters ? ' (' + nFilters + ')' : '') + '</button></div>' +
      '<div id="filters" class="filters" hidden><div class="fgrid">' +
      '<label><span>Sprache</span><select data-f="lang"><option value="">Alle</option><option value="de">Deutsch</option><option value="en">Englisch</option></select></label>' +

      '<label><span>Status</span><select data-f="status"><option value="">Alle</option><option value="abgeschlossen">Abgeschlossen</option><option value="airing">Laufend</option></select></label>' +
      (st.q ? '' : '<label><span>Anfangsbuchstabe</span><select data-f="letter">' + letters.map(function (l) { return '<option value="' + l + '">' + (l || 'Alle') + '</option>'; }).join('') + '</select></label>') +
      '</div><div class="fsec">Genres <small>tippen: ✓ muss enthalten sein · nochmal: ✕ ausschließen · nochmal: egal</small></div><div class="chips gsel">' +
      GENRES.map(function (g) { var m = inc.indexOf(g) >= 0 ? 'in' : exc.indexOf(g) >= 0 ? 'ex' : ''; return '<button type="button" class="chip g ' + m + '" data-g="' + g + '">' + g.replace(/_/g, ' ') + '</button>'; }).join('') + '</div>' +
      '<div class="chips">' + (manga ? '' : '<button type="button" class="chip tg' + (st.dub ? ' on' : '') + '" data-t="dub">🎙 Nur mit GerDub</button>') +
      '<button type="button" class="chip tg' + (st.hide ? ' on' : '') + '" data-t="hide">🙈 ' + (manga ? 'Gelesenes' : 'Gesehenes') + ' &amp; Listen ausblenden</button></div>' +
      '<div class="actions" style="padding:10px 0 14px"><button type="button" class="btn" id="fa">Anwenden</button><button type="button" class="btn sec" id="fr">Zurücksetzen</button></div></div>' +
      '<div id="res">' + loading() + '</div>';
    [].forEach.call($app.querySelectorAll('#filters select'), function (sel) { sel.value = st[sel.getAttribute('data-f')] || ''; });
    [].forEach.call($app.querySelectorAll('.chip[data-k]'), function (c) { c.onclick = function (ev) { ev.preventDefault(); var o = {}; o[c.getAttribute('data-k')] = c.getAttribute('data-v'); go(o); }; });
    document.getElementById('ft').onclick = function () { var f = document.getElementById('filters'); f.hidden = !f.hidden; };
    [].forEach.call($app.querySelectorAll('.chip.g'), function (c) { c.onclick = function () {
      if (c.classList.contains('in')) { c.classList.remove('in'); c.classList.add('ex'); } else if (c.classList.contains('ex')) c.classList.remove('ex'); else c.classList.add('in');
    }; });
    [].forEach.call($app.querySelectorAll('.chip.tg'), function (c) { c.onclick = function () { c.classList.toggle('on'); }; });
    document.getElementById('fa').onclick = function () { var o = {};
      o.genre = [].map.call($app.querySelectorAll('.chip.g.in'), function (c) { return c.getAttribute('data-g'); }).join(',');
      o.nogenre = [].map.call($app.querySelectorAll('.chip.g.ex'), function (c) { return c.getAttribute('data-g'); }).join(',');
      [].forEach.call($app.querySelectorAll('.chip.tg'), function (c) { o[c.getAttribute('data-t')] = c.classList.contains('on') ? '1' : ''; }); [].forEach.call($app.querySelectorAll('#filters select'), function (sel) { o[sel.getAttribute('data-f')] = sel.value; }); go(o); };
    document.getElementById('fr').onclick = function () { go({ lang: '', genre: '', nogenre: '', status: '', letter: '', dub: '', hide: '' }); };
    document.getElementById('sf').onsubmit = function (ev) { ev.preventDefault(); var q = document.getElementById('q').value.trim(); go({ q: q, cat: q && st.cat === 'airing' ? CATS[kind][0][0] : st.cat, letter: '' }); };

    // Quelle: Suche oder Liste
    var page = 1, nextUrl = '';
    function pageUrl(p) {
      if (st.q) return Proxer.urls.search(st.q, manga).replace(/typ=all-(anime|manga)/, 'typ=' + (st.cat === CATS[kind][0][0] ? 'all-' + kind : st.cat)) + (p > 1 ? '&p=' + p : '');
      return Proxer.urls.browse(kind, st.cat, st.sort, st.letter, p);
    }
    function keep(i) {
      if (st.lang && i.langs && i.langs.length && i.langs.indexOf(st.lang) < 0) return false;
      if ((inc.length || exc.length) && i.genres && i.genres.length) {
        var gl = i.genres.map(function (g) { return g.toLowerCase(); });
        if (inc.some(function (g) { return gl.indexOf(g.toLowerCase()) < 0; })) return false;
        if (exc.some(function (g) { return gl.indexOf(g.toLowerCase()) >= 0; })) return false;
      }
      if (st.hide && known[i.id]) return false;
      if (st.status && i.status && i.status.toLowerCase().indexOf(st.status) < 0) return false;
      return true;
    }
    // Bekannt = angefangen/gesehen/gelesen oder in Watchlist/Readlist
    var known = {};
    if (st.hide) {
      json(PF.history(), []).forEach(function (h) { known[h.id] = 1; });
      Object.keys(readStore()).forEach(function (k) { known[k] = 1; });
      var bcx = cache[Proxer.urls.bookmarks]; if (bcx) Proxer.bookmarks(bcx.r.doc).forEach(function (b) { known[b.id] = 1; });
    }
    // GerDub: steht nur in der Folgenliste – je Titel einmal nachsehen und merken
    var dubStore = json(localStorage.getItem(lk('pf-dub')), {}) || {};
    function hasDub(id) {
      var c = dubStore[id];
      if (c && Date.now() - c.t < 7 * 864e5) return Promise.resolve(c.v);
      return get(Proxer.urls.list(id, 1), 864e5).then(function (r) {
        var v = Proxer.episodes(r.doc, id).episodes.some(function (e) { return e.langs.indexOf('gerdub') >= 0; });
        dubStore[id] = { v: v, t: Date.now() }; localStorage.setItem(lk('pf-dub'), JSON.stringify(dubStore));
        return v;
      }).catch(function () { return false; });
    }
    function dubFilter(list) {
      if (!st.dub || !list.length) return Promise.resolve(list);
      var out = new Array(list.length), i = 0;
      rmsg.innerHTML = loading('Prüfe GerDub …');
      function worker() { if (i >= list.length || tok !== token) return Promise.resolve(); var n = i++; return hasDub(list[n].id).then(function (v) { out[n] = v; return worker(); }); }
      return Promise.all([worker(), worker(), worker(), worker()]).then(function () { return list.filter(function (x, n) { return out[n]; }); });
    }
    function sub(i) {
      var bits = [];
      if (i.rating) bits.push('★ ' + i.rating.toFixed(1));
      if (i.genres && i.genres.length) bits.push(i.genres.slice(0, 2).join(', ').replace(/_/g, ' '));
      return bits.join(' · ');
    }
    var seen = {}, shown = 0, all = [];
    var res = document.getElementById('res');
    var title = st.q ? 'Suche: „' + st.q + '“' : (manga ? 'Top Manga' : 'Top Anime') + ' · ' + CATS[kind].filter(function (c) { return c[0] === st.cat; })[0][1] +
      ' · ' + SORTS.filter(function (c) { return c[0] === st.sort; })[0][1].replace(/^\S+\s/, '');
    res.innerHTML = '<section class="row"><h2>' + esc(title) + '</h2><div class="grid" id="grid"></div></section><div id="rmsg">' + loading() + '</div>' +
      '<div class="actions" style="justify-content:center;padding:16px"><button class="btn sec" id="more" hidden>Mehr laden</button></div>';
    var grid = document.getElementById('grid'), rmsg = document.getElementById('rmsg'), mb = document.getElementById('more');

    function load(url, tries) {
      mb.hidden = true;
      return get(url, 600000).then(function (r) {
        if (tok !== token) return;
        if (needLogin(r) && !Proxer.listRows(r.doc).length) { location.hash = '#/login'; return; }
        var rows = Proxer.listRows(r.doc);
        if (!rows.length) rows = Proxer.animeLinks(r.doc).map(function (i) { return { id: i.id, title: i.title, img: i.img }; });
        var fresh = rows.filter(function (i) { return !seen[i.id] && (seen[i.id] = 1); });
        fresh.forEach(function (i) { if (/manga|one-?shot|doujin|novel|manhwa|manhua/i.test(i.type || '')) i.kind = 'manga'; else if (i.type) i.kind = 'anime'; else if (manga) i.kind = 'manga'; });
        remember(fresh);
        all = all.concat(fresh);
        if (st.q) {
          // Suchergebnisse lokal sortieren
          var cmp = st.sort === 'title' ? function (a, b) { return (a.title || '').localeCompare(b.title || ''); }
            : st.sort === 'clicks' ? function (a, b) { return (b.votes || 0) - (a.votes || 0); } : function (a, b) { return (b.rating || 0) - (a.rating || 0); };
          all.sort(cmp); grid.innerHTML = ''; shown = 0;
        }
        return dubFilter((st.q ? all : fresh).filter(keep)).then(function (list) {
        if (tok !== token) return;
        if (st.q) grid.innerHTML = list.map(function (i) { shown++; return card({ id: i.id, title: i.title, img: i.img, sub: sub(i) }); }).join('');
        else grid.insertAdjacentHTML('beforeend', list.map(function (i) {
            var rank = all.indexOf(i) + 1; shown++;
            return card({ id: i.id, title: i.title, img: i.img, sub: sub(i), badge: st.sort === 'title' ? '' : '#' + rank });
          }).join(''));
        fillMissing(grid);
        nextUrl = st.q ? Proxer.nextPage(r.doc) : (fresh.length ? pageUrl(++page) : '');
        // Filter blendet viel aus: automatisch weitere Seiten holen
        if (nextUrl && shown < 24 && (tries || 0) < 6 && fresh.length) return load(nextUrl, (tries || 0) + 1);
        rmsg.innerHTML = shown ? '' : '<div class="msg">' + (all.length ? 'Keine Treffer mit diesen Filtern.' : 'Keine Treffer.') + '</div>';
        mb.hidden = !nextUrl; mb.textContent = 'Mehr laden';
        });
      }).catch(function (e) { if (tok === token) { rmsg.innerHTML = errorBox(e); wire(rmsg); } });
    }
    mb.onclick = function () { mb.textContent = 'Lädt …'; load(nextUrl, 0).then(function () { if (!isTv) return; }); };
    var memKey = location.hash, snap = browseSnap[memKey];
    cleanup = function () { browseSnap[memKey] = { html: grid.innerHTML, page: page, nextUrl: nextUrl, all: all, seen: seen, shown: shown, t: Date.now() }; };
    if (viewRestoring && snap && Date.now() - snap.t < 30 * 60000) {
      grid.innerHTML = snap.html; page = snap.page; nextUrl = snap.nextUrl; all = snap.all; seen = snap.seen; shown = snap.shown;
      rmsg.innerHTML = shown ? '' : '<div class="msg">Keine Treffer.</div>'; mb.hidden = !nextUrl; mb.textContent = 'Mehr laden';
      fillMissing(grid);
    } else load(pageUrl(1), 0).then(function () { if (tok === token) focusFirst('#grid .card'); });
  };

  views.anime = function (tok, id, langParam) {
    $app.innerHTML = loading();
    Promise.all([get(Proxer.urls.info(id), 600000), get(Proxer.urls.list(id, 1), 60000), get(Proxer.urls.bookmarks, 60000).catch(function () { return null; })]).then(function (rs) {
      if (tok !== token) return;
      if (needLogin(rs[1])) { location.hash = '#/login'; return; }
      var d = Proxer.detail(rs[0].doc, id);
      var first = Proxer.episodes(rs[1].doc, id);
      // Manga oder Anime? Kapitel-Links sind eindeutig, sonst Titel/Steckbrief, Herkunft (Manga-Reiter, Readlist, Leser)
      var factKind = '';
      Proxer.facts(rs[0].doc).forEach(function (f) { if (/^(typ|medium|art|format)/i.test(f.label || '')) { var v = f.value || ''; if (/manga|one-?shot|doujin|novel|manhwa|manhua|webtoon/i.test(v)) factKind = 'manga'; else if (/anime|serie|movie|ova|film/i.test(v)) factKind = factKind || 'anime'; } });
      var hint = (meta[id] && meta[id].kind) || (readStore()[id] ? 'manga' : '');
      d.kind = first.episodes.length ? first.kind : (d.kind || factKind || hint || 'anime');
      try { localStorage.setItem(lk('pf-last-detail'), id); } catch (e) {}
      var more = [];
      for (var p = 2; p <= first.pages; p++) more.push(get(Proxer.urls.list(id, p), 60000).then(function (r) { return Proxer.episodes(r.doc, id).episodes; }).catch(function () { return []; }));
      return Promise.all(more).then(function (lists) {
        var map = {};
        [first.episodes].concat(lists).forEach(function (l) { l.forEach(function (e) {
          var m = map[e.no] || (map[e.no] = { no: e.no, langs: [], title: e.title });
          e.langs.forEach(function (x) { if (m.langs.indexOf(x) < 0) m.langs.push(x); });
        }); });
        var eps = Object.keys(map).map(function (k) { return map[k]; }).sort(function (a, b) { return a.no - b.no; });
        if (tok === token) renderAnime(tok, d, eps, langParam, rs[1].doc, rs[0].doc);
      });
    }).catch(function (e) { if (tok === token) { $app.innerHTML = errorBox(e); wire($app); } });
  };

  var detailTab = {};
  function renderAnime(tok, d, eps, langParam, listDoc, infoDoc) {
    var id = d.id;
    remember([{ id: id, title: d.title, img: d.img }]);
    var isManga = d.kind === 'manga';
    var U = isManga ? 'Kapitel' : 'Folge';
    var hist = null, states = {};
    if (isManga) {
      var rp = readStore()[id];
      if (rp) {
        hist = { id: id, episode: rp.ch, lang: rp.lang, watched: !!rp.done };
        Object.keys(rp.chs || {}).forEach(function (c) { var x = rp.chs[c]; states[c + '/' + rp.lang] = { pos: x.page, dur: x.count, done: x.done, manga: true }; });
      }
    } else {
      hist = json(PF.history(), []).filter(function (h) { return h.id === id; })[0];
      states = json(PF.episodeStates(id), {});
    }
    var bm = null;
    var bc = cache[Proxer.urls.bookmarks];
    if (bc) bm = Proxer.bookmarks(bc.r.doc).filter(function (b) { return b.id === id; })[0];

    var langs = LANG_ORDER.filter(function (l) { return eps.some(function (e) { return e.langs.indexOf(l) >= 0; }); });
    eps.forEach(function (e) { e.langs.forEach(function (l) { if (langs.indexOf(l) < 0) langs.push(l); }); });
    var lang = [langParam, hist && hist.lang, bm && bm.lang].filter(function (l) { return l && langs.indexOf(l) >= 0; })[0] || langs[0] || (isManga ? 'de' : 'gersub');
    var avail = eps.filter(function (e) { return e.langs.indexOf(lang) >= 0; });

    // Wo geht es weiter?
    var ep = 1, pos = 0, src = '';
    if (hist) { ep = nextOf(hist); src = 'hist'; }
    else if (bm) { ep = bm.ep; src = 'bm'; }
    else if (avail[0]) ep = avail[0].no;
    // Manga: nach gelesenem Kapitel das nächste verfügbare nehmen (Kapitelnummern haben Lücken)
    if (isManga && hist && hist.watched) { var nx = avail.filter(function (e) { return e.no > hist.episode; })[0]; ep = nx ? nx.no : hist.episode + 1; }
    var st = states[ep + '/' + lang];
    if (st && !st.done) pos = st.pos;
    var lastNo = avail.length ? avail[avail.length - 1].no : 0;
    var finished = hist && hist.watched && lastNo && hist.episode >= lastNo;

    var mainLabel = isManga
      ? (finished ? '↺ Nochmal ab Kapitel 1' : pos > 0 ? '📖 Weiterlesen · Kapitel ' + ep + ' · S. ' + (pos + 1) : src ? '📖 Weiter mit Kapitel ' + ep : '📖 Kapitel ' + ep + ' lesen')
      : finished ? '↺ Nochmal ab Folge 1' : pos > 5000 ? '▶ Weiterschauen · Folge ' + ep + ' · ab ' + fmt(pos)
      : src ? '▶ Weiter mit Folge ' + ep : '▶ Folge ' + ep + ' abspielen';
    if (finished) ep = avail[0] ? avail[0].no : 1;

    $app.innerHTML =
      '<div class="hero"><div class="bgimg" style="background-image:url(\'' + esc(d.img) + '\')"></div><div class="in">' +
      '<img class="poster" src="' + esc(d.img) + '" alt="" onerror="this.remove()">' +
      '<h1>' + esc(d.title) + '</h1>' +
      (d.genres.length ? '<div class="genres">' + d.genres.map(function (g) { return '<span class="genre">' + esc(g) + '</span>'; }).join('') + '</div>' : '') +
      '<p>' + avail.length + (isManga ? ' Kapitel · ' : ' Folgen · ') + esc(LANG[lang] || lang) + (src === 'bm' && !hist ? ' · Lesezeichen bei ' + (isManga ? 'Kapitel ' : 'Folge ') + bm.ep : '') + '</p>' +
      '<div class="actions" style="clear:both"><button class="btn" id="pl">' + esc(mainLabel) + '</button>' +
      ((isManga ? pos > 0 : pos > 5000) ? '<button class="btn sec" id="rs">↺ ' + U + ' ' + ep + ' von vorn</button>' : '') + '</div>' +
      '<div class="actions" style="margin-top:10px">' +
      '<button class="btn sec small' + (bm ? ' active' : '') + '" id="wl">' + (bm ? '✓ In ' + (isManga ? 'Readlist' : 'Watchlist') + ' · ' + U + ' ' + bm.ep : '＋ Zur ' + (isManga ? 'Readlist' : 'Watchlist')) + '</button>' +
      '<button class="btn sec small" id="fin">✓ Abgeschlossen</button></div></div></div>' +
      (d.description ? '<div class="desc clamp" id="ds" role="button" tabindex="0" aria-expanded="false" aria-label="Beschreibung: ' + esc(d.description.slice(0, 80)) + ' … (antippen zum Aufklappen)">' + esc(d.description) + '</div>' : '') +
      '<div class="tabs dtabs" role="tablist" aria-label="Bereiche">' + [['eps', isManga ? 'Kapitel' : 'Episoden'], ['info', 'Info'], ['rel', 'Verbindungen'], ['rec', 'Empfehlungen']].map(function (t) {
        return '<button class="tab" data-tab="' + t[0] + '">' + t[1] + '</button>';
      }).join('') + '</div><div id="tabc"></div>';
    function epsHtml() {
      return (langs.length > 1 ? '<div class="chips">' + langs.map(function (l) {
        return '<a class="chip ' + (l === lang ? 'on' : '') + '" data-replace href="#/anime/' + id + '/' + l + '">' + esc(LANG[l] || l) + '</a>';
      }).join('') + '</div>' : '') +
      '<div class="eps">' + (avail.length ? avail.map(function (e) {
        var s = states[e.no + '/' + lang] || {};
        var pct = s.done ? 100 : (s.dur ? s.pos / s.dur * 100 : 0);
        var info = s.done ? (isManga ? '✓ Gelesen' : '✓ Gesehen') : s.manga ? (s.pos > 0 ? 'Seite ' + (s.pos + 1) + ' von ' + s.dur : '') : s.pos > 5000 ? 'Bei ' + fmt(s.pos) + (s.dur ? ' von ' + fmt(s.dur) : '') : '';
        if (s.manga && !s.done) pct = s.pos > 0 ? (s.pos + 1) / s.dur * 100 : 0;
        return '<button class="ep ' + (s.done ? 'done ' : '') + (e.no === ep ? 'cur' : '') + '" data-ep="' + e.no + '">' +
          '<span class="no">' + e.no + '</span><span class="t"><b>' + esc(e.title && e.title.length > 3 ? e.title : U + ' ' + e.no) + '</b>' +
          (info ? '<small>' + esc(info) + '</small>' : '') + (pct && pct < 100 ? '<div class="bar"><i style="width:' + pct + '%"></i></div>' : '') +
          '</span><span class="play">' + (isManga ? '📖' : '▶') + '</span></button>';
      }).join('') : '<div class="msg">Keine ' + (isManga ? 'Kapitel' : 'Folgen') + ' in dieser Sprache gefunden.' +
        (Proxer.isMobile(listDoc) ? ' (Proxer hat die mobile Seite geliefert.)' : '') +
        '<div class="actions" style="margin-top:12px"><button class="btn sec" data-open="' + esc(Proxer.urls.list(id, 1)) + '">Auf proxer.me ansehen ↗</button></div></div>') + '</div>';
    }
    function infoHtml() {
      var f = Proxer.facts(infoDoc);
      return (f.length ? '<dl class="facts">' + f.map(function (x) { return '<dt>' + esc(x.label) + '</dt><dd>' + esc(x.value) + '</dd>'; }).join('') + '</dl>'
          : '<div class="msg">Keine weiteren Angaben gefunden.</div>');
    }
    var links = Proxer.tabLinks(infoDoc, id);
    function showTab(t) {
      detailTab[id] = t;
      [].forEach.call($app.querySelectorAll('.dtabs .tab'), function (b) { b.classList.toggle('on', b.getAttribute('data-tab') === t); });
      var c = document.getElementById('tabc');
      if (t === 'eps') { c.innerHTML = epsHtml(); wireEps(c); return; }
      if (t === 'info') { c.innerHTML = infoHtml(); return; }
      var url = t === 'rel' ? links.relations : links.recommendations;
      c.innerHTML = loading();
      get(url, 3600000).then(function (r) {
        if (tok !== token || detailTab[id] !== t) return;
        var items = Proxer.animeLinks(r.doc).filter(function (i) { return i.id !== id; });
        remember(items);
        c.innerHTML = items.length ? '<section class="row"><div class="grid">' + items.map(function (i) { return card(i); }).join('') + '</div></section>'
          : '<div class="msg">' + (t === 'rel' ? 'Keine Verbindungen gefunden.' : 'Keine Empfehlungen gefunden.') + '</div>';
        fillMissing(c);
      }).catch(function (e) { if (tok === token) { c.innerHTML = errorBox(e); wire(c); } });
    }
    function wireEps(c) {
      [].forEach.call(c.querySelectorAll('.ep'), function (b) { b.onclick = function () { open(+b.getAttribute('data-ep'), false); }; });
      wire(c);
    }
    [].forEach.call($app.querySelectorAll('.dtabs .tab'), function (b) { b.onclick = function () { showTab(b.getAttribute('data-tab')); }; });
    showTab(detailTab[id] || 'eps');

    function open(no, fromStart) {
      if (isManga) {
        if (fromStart) { var e0 = readStore()[id]; if (e0 && e0.chs && e0.chs[no]) { e0.chs[no].page = 0; e0.chs[no].done = false; if (e0.ch === no) { e0.page = 0; e0.done = false; } saveRead(e0); } }
        location.hash = '#/read/' + id + '/' + no + '/' + lang;
      } else if (fromStart) PF.playFromStart(id, no, lang);
      else PF.play(id, no, lang);
    }
    document.getElementById('pl').onclick = function () { open(ep, finished); };
    var rs = document.getElementById('rs'); if (rs) rs.onclick = function () { open(ep, true); };
    // Optimistisch: die App zeigt das Ergebnis sofort, Proxer wird im Hintergrund aktualisiert.
    // Kein Neuladen der Seite danach (kein Flackern); mehrere Klicks laufen der Reihe nach.
    var LST = isManga ? 'Readlist' : 'Watchlist';
    var inList = !!bm, listEp = bm ? bm.ep : ep, chain = Promise.resolve();
    var wlBtn = document.getElementById('wl');
    function wlLabel() {
      wlBtn.textContent = inList ? '✓ In ' + LST + ' · ' + U + ' ' + listEp : '＋ Zur ' + LST;
      wlBtn.classList.toggle('active', inList);
    }
    function doAction(kind, url, okText, before) {
      PF.toast(okText);
      chain = chain.then(function () { return action(kind, url); }).then(function (r) {
        delete cache[Proxer.urls.bookmarks];
        if (r === 'login') { location.hash = '#/login'; return; }
        if (/^(clicked|select)/.test(r)) return;
        if (r === 'notfound') { if (kind.indexOf('unbookmark') === 0) return; }
        // fehlgeschlagen → Zustand vor diesem Klick wiederherstellen
        if (tok === token) { inList = before; wlLabel(); }
        PF.toast(r === 'none' ? 'Konnte auf Proxer nicht gespeichert werden – bitte „Mehr → Diagnose senden“' : 'Nicht gespeichert: ' + r);
      });
    }
    // Stream der Folge hinter „Abspielen/Weiterschauen“ schon jetzt im Hintergrund suchen
    if (!isManga && PF.prepareStream) setTimeout(function () { if (tok === token) PF.prepareStream(String(id), +ep, lang); }, 400);
    // Proxer-Seite für den Watchlist-Knopf schon jetzt im Hintergrund laden
    if (PF.prepareAction) setTimeout(function () {
      if (tok !== token) return;
      PF.prepareAction(bm ? Proxer.urls.bookmarks : (isManga ? Proxer.urls.chapter(id, ep, lang) : 'https://proxer.me/watch/' + id + '/' + ep + '/' + lang));
    }, 1500);
    wlBtn.onclick = function () {
      var before = inList;
      if (inList) {
        if (!confirm('„' + d.title + '“ aus der ' + LST + ' entfernen?')) return;
        inList = false; wlLabel();
        doAction('unbookmark:' + id, Proxer.urls.bookmarks, 'Aus der ' + LST + ' entfernt', before);
      } else {
        inList = true; listEp = ep; wlLabel();
        doAction('bookmark', isManga ? Proxer.urls.chapter(id, ep, lang) : 'https://proxer.me/watch/' + id + '/' + ep + '/' + lang,
          'Zur ' + LST + ' hinzugefügt (' + U + ' ' + ep + ')', before);
      }
    };
    document.getElementById('fin').onclick = function () {
      if (!confirm('„' + d.title + '“ als abgeschlossen markieren? Proxer entfernt die Serie dann aus der ' + LST + '.')) return;
      var before = inList;
      inList = false; wlLabel();
      doAction('finished', Proxer.urls.info(id), 'Als abgeschlossen markiert', before);
    };
    var ds = document.getElementById('ds');
    if (ds) {
      ds.onclick = function () { var open = ds.classList.toggle('clamp') === false; ds.setAttribute('aria-expanded', open); if (open) ds.removeAttribute('aria-label'); };
      ds.onkeydown = function (ev) { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); ds.onclick(); } };
    }
    if (isTv) document.getElementById('pl').focus();
  }

  views.read = function (tok, id, ch, lang) {
    ch = +ch;
    document.body.classList.add('hide-nav', 'reader');
    var title = titleFor(id);
    var url = Proxer.urls.read(id, ch, lang);
    try { localStorage.setItem(lk('pf-last-read'), url); } catch (e) {}
    $app.innerHTML = '<div class="rbar"><button class="iconb" id="rb" aria-label="Zurück">←</button><div class="rt"><b>' + esc(title) + '</b><small id="rs">Kapitel ' + ch + '</small></div>' +
      '<button class="iconb" id="rn" hidden>Nächstes Kapitel ›</button></div><div id="rc">' + loading('Lade Kapitel ' + ch + ' …') + '</div>';
    document.getElementById('rb').onclick = function () { if (!pfBack()) location.hash = '#/anime/' + id; };
    var rc = document.getElementById('rc');

    get(url, 600000).then(function (r) {
      if (tok !== token) return;
      if (needLogin(r)) { location.hash = '#/login'; return; }
      var info = Proxer.readerPages(r.doc, r.html, r.url);
      if (info.pages.length > 1 || info.maxPage < 2) return info.pages;
      // Seitenweise Darstellung: jede Seite einzeln laden
      var jobs = [];
      for (var p = 1; p <= Math.min(info.maxPage, 120); p++) jobs.push(get(Proxer.urls.read(id, ch, lang, p), 600000).then(function (r2) {
        return Proxer.readerPages(r2.doc, r2.html, r2.url).pages[0] || '';
      }).catch(function () { return ''; }));
      return Promise.all(jobs).then(function (l) { return l.filter(Boolean); });
    }).then(function (pages) {
      if (!pages || pages.length || tok !== token) return pages;
      // Proxer lädt die Seiten teils erst per JavaScript nach → Kapitel einmal mit JavaScript laden
      rc.innerHTML = loading('Bereite Kapitel ' + ch + ' vor …');
      return getRendered(url).then(function (r3) {
        if (needLogin(r3)) { location.hash = '#/login'; return null; }
        var p3 = Proxer.readerPages(r3.doc, r3.html, r3.url).pages;
        if (!p3.length) try { sessionStorage.setItem('pf-last-reader', r3.url + '\n' + r3.html.slice(0, 200000)); } catch (e) {}
        return p3;
      }).catch(function () { return []; });
    }).then(function (pages) {
      if (tok !== token || !pages) return;
      if (!pages.length) {
        rc.innerHTML = '<div class="msg"><h2>Keine Seiten gefunden</h2><p>Der Leser konnte die Bilder nicht erkennen. Unter „Mehr → Diagnose senden“ kannst du mir die Seite schicken.</p>' +
          '<div class="actions"><button class="btn" data-open="' + esc(url) + '">Auf proxer.me lesen ↗</button></div></div>';
        wire(rc); return;
      }
      var entry = readStore()[id] || { id: id, chs: {} };
      entry.chs = entry.chs || {};
      var saved = entry.chs[ch];
      var startAt = saved && !saved.done && saved.page > 0 && saved.page < pages.length ? saved.page : 0;
      rc.innerHTML = '<div class="pages">' + pages.map(function (u, i) {
        return '<img data-i="' + i + '" src="' + esc(u) + '" ' + (i <= startAt + 1 ? '' : 'loading="lazy" ') + 'alt="Seite ' + (i + 1) + '">';
      }).join('') + '</div><div class="rend"><h2>Ende von Kapitel ' + ch + '</h2><div class="actions" id="ra">' +
        '<a class="btn sec" href="#/anime/' + id + '">Zur Übersicht</a></div></div>';
      var imgs = [].slice.call(rc.querySelectorAll('.pages img'));
      var cur = startAt, saveT = 0;
      function save(force) {
        var rsEl0 = document.getElementById('rs'); if (rsEl0) rsEl0.textContent = 'Kapitel ' + ch + ' · Seite ' + (cur + 1) + ' / ' + pages.length;
        clearTimeout(saveT);
        if (!force) { saveT = setTimeout(function () { save(true); }, 800); return; }
        var e = readStore()[id] || { id: id, chs: {} };
        e.chs = e.chs || {};
        var done = cur >= pages.length - 1;
        e.title = titleFor(id); e.ch = ch; e.lang = lang; e.page = cur; e.count = pages.length; e.done = done;
        e.chs[ch] = { page: cur, count: pages.length, done: done || (e.chs[ch] && e.chs[ch].done) };
        saveRead(e);
      }
      function onScroll() {
        var mid = window.innerHeight * 0.35, best = cur;
        for (var i = 0; i < imgs.length; i++) { var rct = imgs[i].getBoundingClientRect(); if (rct.top <= mid) best = i; else break; }
        if (window.innerHeight + window.scrollY >= document.body.scrollHeight - 40) best = imgs.length - 1;
        if (best !== cur) { cur = best; save(false); }
      }
      window.addEventListener('scroll', onScroll, { passive: true });
      // Kopfleiste beim Lesen ausblenden; Tipp, OK oder links/rechts holt sie zurück. Am Kapitelende erscheint sie
      // von selbst und der Knopf zum nächsten Kapitel bekommt den Fokus.
      var bar = $app.querySelector('.rbar'), rend = rc.querySelector('.rend'), shownAt = 0, endFocused = false;
      function barShow(focus, auto) {
        if (!auto || bar.classList.contains('hid')) shownAt = window.scrollY;
        bar.classList.remove('hid');
        if (focus) { var f = document.getElementById('rn'); f = f && !f.hidden ? f : document.getElementById('rb'); f.focus({ preventScroll: true }); }
      }
      function barHide() {
        if (bar.classList.contains('hid')) return;
        bar.classList.add('hid');
        if (bar.contains(document.activeElement)) document.activeElement.blur();
      }
      function onBarScroll() {
        var y = window.scrollY, er = rend.getBoundingClientRect();
        if (er.top < window.innerHeight * 0.8) {           // Kapitelende sichtbar
          barShow(false, true);
          if (!endFocused) { endFocused = true; var nx = document.getElementById('rnx'); if (nx && !bar.contains(document.activeElement)) nx.focus({ preventScroll: true }); }
          return;
        }
        endFocused = false;
        if (y < 80) barShow(false, true);
        else if (Math.abs(y - shownAt) > 60) barHide();
      }
      function onPageTap(ev) { if (ev.target.closest('.pages')) { if (bar.classList.contains('hid')) barShow(false); else barHide(); } }
      function onBarKey(ev) {
        if (!bar.classList.contains('hid')) return;
        if (ev.key === 'Enter' || ev.key === 'ArrowLeft' || ev.key === 'ArrowRight') {
          if (document.activeElement && rend.contains(document.activeElement) && ev.key === 'Enter') return;
          ev.preventDefault(); ev.stopPropagation(); barShow(true);
        }
      }
      window.addEventListener('scroll', onBarScroll, { passive: true });
      rc.addEventListener('click', onPageTap);
      window.addEventListener('keydown', onBarKey, true);
      var prevCleanup = cleanup;
      cleanup = function () {
        window.removeEventListener('scroll', onScroll); window.removeEventListener('scroll', onBarScroll);
        window.removeEventListener('keydown', onBarKey, true);
        save(true); cleanup = prevCleanup;
      };
      save(true);
      if (startAt > 0) {
        // Warten, bis die Seiten davor geladen sind, damit die Position stimmt
        var before = imgs.slice(0, startAt + 1).map(function (im) { return im.complete ? Promise.resolve() : new Promise(function (res) { im.onload = im.onerror = res; }); });
        Promise.race([Promise.all(before), new Promise(function (res) { setTimeout(res, 8000); })]).then(function () {
          if (tok !== token) return;
          imgs[startAt].scrollIntoView();
          PF.toast('Fortgesetzt bei Seite ' + (startAt + 1));
        });
      }
      // Nächstes Kapitel ermitteln
      get(Proxer.urls.list(id, 1), 600000).then(function (lr) {
        var eps = Proxer.episodes(lr.doc, id).episodes.filter(function (e) { return e.langs.indexOf(lang) >= 0 && e.no > ch; }).sort(function (a, b) { return a.no - b.no; });
        return eps[0] ? eps[0].no : null;
      }).catch(function () { return ch + 1; }).then(function (next) {
        if (tok !== token || !next) return;
        var go = function () { replaceHash('#/read/' + id + '/' + next + '/' + lang); };
        var rn = document.getElementById('rn'); rn.hidden = false; rn.onclick = go;
        document.getElementById('ra').insertAdjacentHTML('afterbegin', '<button class="btn" id="rnx">Kapitel ' + next + ' lesen ›</button>');
        document.getElementById('rnx').onclick = go;
      });
      // Readlist auf dieses Kapitel setzen
      if (PF.getSetting('autoBookmark')) action('bookmark', Proxer.urls.chapter(id, ch, lang)).then(function (res) {
        return /^clicked/.test(res) ? res : action('bookmark', url);
      }).then(function (res) {
        if (/^clicked/.test(res)) { delete cache[Proxer.urls.bookmarks]; PF.toast('Readlist: Kapitel ' + ch); }
      });
    }).catch(function (e) { if (tok === token) { rc.innerHTML = errorBox(e); wire(rc); } });
  };

  var ABOUT = {
    desc: 'KumoMe ist eine aufgeräumte Oberfläche für proxer.me auf Handy, Tablet und Fire TV: Weiterschauen dort, wo du aufgehört hast, ' +
      'automatisch die nächste Folge, Watchlist und Readlist aus deinen Proxer-Lesezeichen, Season-Übersicht, Toplisten mit Filtern und ein eingebauter Manga-Leser.',
    points: [
      ['ℹ️', 'Inoffiziell', 'KumoMe ist ein privates Projekt und steht in keiner Verbindung zu Proxer.Me. „Proxer“ ist der Name der Seite proxer.me.'],
      ['🪟', 'Nur eine Ansicht', 'Alle Anime, Manga, Streams, Bilder und Texte kommen von proxer.me bzw. den dort eingebundenen Hostern. KumoMe lädt die Proxer-Seiten mit deinem Login und stellt sie anders dar – es speichert oder verbreitet selbst keine Inhalte.'],
      ['👤', 'Dein Proxer-Konto', 'Du meldest dich direkt auf proxer.me an; es gelten die Regeln und Nutzungsbedingungen von Proxer. Lesezeichen setzt die App in deinem Proxer-Konto.'],
      ['📱', 'Was lokal bleibt', 'Die gesehene Minute und die gelesene Seite speichert KumoMe nur auf diesem Gerät. Es gibt keinen KumoMe-Server und kein Tracking.'],
      ['↗', 'Weiterleitungen', 'Wo die App auf die Proxer-Webseite wechselt (Anmeldung, Captcha, Stream nicht abspielbar, Spenden), ist das mit „↗ proxer.me“ gekennzeichnet.'],
      ['💛', 'Proxer unterstützen', 'Proxer wird von einer Community betrieben. Spenden über den Button auf der Startseite gehen direkt an Proxer – nicht an KumoMe.'],
    ],
  };
  views.about = function () {
    $app.innerHTML = '<section class="row"><h2>Über KumoMe</h2></section><div class="about"><p class="lead">' + esc(ABOUT.desc) + '</p>' +
      ABOUT.points.map(function (p) { return '<div class="ap"><span class="ico">' + p[0] + '</span><div><b>' + esc(p[1]) + '</b><p>' + esc(p[2]) + '</p></div></div>'; }).join('') +
      '<div class="actions" style="padding:8px 0 24px"><button class="btn sec" id="pw">proxer.me öffnen ↗</button><a class="btn sec" href="#/">Zur Startseite</a></div>' +
      '<p class="disc">KumoMe v' + esc(PF.version()) + '</p></div>';
    document.getElementById('pw').onclick = function () { PF.openProxer('https://proxer.me/'); };
    focusFirst();
  };

  views.more = function () {
    var on = PF.getSetting('autoBookmark'), dm = PF.getSetting('diagMode');
    $app.innerHTML = '<section class="row"><h2>Mehr</h2></section><div class="list">' +
      '<button class="tile ' + (on ? 'on' : '') + '" id="ab"><span class="ico">🔖</span><span class="grow"><b>Lesezeichen automatisch setzen</b>' +
      '<small>Beim Start einer Folge wird das Proxer-Lesezeichen aktualisiert</small></span><span class="sw"></span></button>' +
      '<div class="tile" style="display:block"><div style="display:flex;gap:12px;align-items:center"><span class="ico" aria-hidden="true">🎨</span><span class="grow"><b id="thl">Design</b>' +
      '<small>Farbschema der App – „Proxer“ nutzt Proxers Orange und das aktuelle Banner der Startseite</small></span></div>' +
      '<div class="themes chips" role="group" aria-labelledby="thl">' + THEMES.map(function (t) {
        return '<button class="theme" data-theme="' + t[0] + '" aria-pressed="' + (themeName() === t[0]) + '"><i style="background:' + t[2] + '"></i>' + t[1] + (t[0] === 'kumome' ? ' (Standard)' : '') + '</button>';
      }).join('') + '</div></div>' +
      '<a class="tile" href="#/profiles">' + avatar(curProfile()) + '<span class="grow"><b>Profil: ' + esc(curProfile().name) + '</b><small>' +
        (profiles().length > 1 ? 'Profil wechseln oder verwalten – jedes Profil hat ein eigenes Proxer-Konto' : 'Weitere Profile anlegen, z. B. für die Familie – jedes mit eigenem Proxer-Konto und eigener Watchlist') + '</small></span></a>' +
      (PF.checkUpdate ? '<div id="updh">' + updBar() + '</div><button class="tile" id="uc"><span class="ico">🔄</span><span class="grow"><b>Nach Updates suchen</b><small id="ups">Installiert: ' + esc(PF.version()) + ' – Updates kommen von GitHub (stabile Versionen)</small></span></button>' : '') +
      '<a class="tile" href="#/about"><span class="ico">☁</span><span class="grow"><b>Über KumoMe &amp; Hinweise</b><small>Was die App ist – und was nicht</small></span></a>' +
      '<button class="tile" id="web"><span class="ico">🌐</span><span class="grow"><b>Proxer-Webseite öffnen ↗</b><small>Wechselt zu proxer.me – für alles, was die App (noch) nicht kann</small></span></button>' +
      '<button class="tile" id="dg"><span class="ico">🩺</span><span class="grow"><b>Diagnose senden</b><small id="dgs">Packt die Proxer-Seiten in eine ZIP-Datei, z. B. zum Anhängen an einen Fehlerbericht auf GitHub. Enthält deinen Benutzernamen und deine Lesezeichen.</small></span></button>' +
      '<button class="tile ' + (dm ? 'on' : '') + '" id="dm"><span class="ico">🧪</span><span class="grow"><b>Diagnosemodus</b>' +
      '<small>Protokolliert, was die App lädt, und bietet einen Test-Browser zum Vergleich mit proxer.me</small></span><span class="sw"></span></button>' +
      (dm ? '<button class="tile" id="tb"><span class="ico">🔍</span><span class="grow"><b>Test-Browser (Desktop-Seite)</b><small id="tbu">Öffnet die zuletzt geladene Proxer-Seite und protokolliert alles: ' + esc(PF.lastProxerUrl()) + '</small></span></button>' +
        '<button class="tile" id="tbm"><span class="ico">📱</span><span class="grow"><b>Test-Browser (mobile Seite)</b><small>Wie oben, aber als normales Handy-Browserfenster</small></span></button>' +
        '<button class="tile" id="cl"><span class="ico">🧹</span><span class="grow"><b>Protokoll leeren</b><small>Vor einem neuen Test, damit nur der Fehlerfall drinsteht</small></span></button>' : '') +
      '<button class="tile" id="lo"><span class="ico">🚪</span><span class="grow"><b>Abmelden</b><small>Proxer-Anmeldung in der App löschen</small></span></button>' +
      '<div class="msg" style="padding:12px 0;text-align:left">KumoMe v' + esc(PF.version()) + ' · inoffizielle App für proxer.me</div></div>';
    document.getElementById('ab').onclick = function () { PF.setSetting('autoBookmark', !PF.getSetting('autoBookmark')); this.classList.toggle('on', PF.getSetting('autoBookmark')); };
    document.getElementById('web').onclick = function () { PF.openProxer('https://proxer.me/'); };
    wireUpd();
    var uc = document.getElementById('uc'); if (uc) uc.onclick = function () { updManual = true; document.getElementById('ups').textContent = 'Suche …'; PF.checkUpdate(); };
    [].forEach.call($app.querySelectorAll('.theme'), function (b) {
      b.onclick = function () {
        try { localStorage.setItem(lk('pf-theme'), b.getAttribute('data-theme')); } catch (e) {}
        applyTheme(); refreshBanner();
        [].forEach.call($app.querySelectorAll('.theme'), function (x) { x.setAttribute('aria-pressed', x === b); });
      };
    });
    document.getElementById('dm').onclick = function () { PF.setSetting('diagMode', !PF.getSetting('diagMode')); views.more(); var b = document.getElementById('dm'); if (b) b.focus(); };
    if (dm) {
      document.getElementById('tb').onclick = function () { PF.testBrowser(false); };
      document.getElementById('tbm').onclick = function () { PF.testBrowser(true); };
      document.getElementById('cl').onclick = function () { PF.clearLog(); PF.toast('Protokoll geleert'); };
    }
    document.getElementById('dg').onclick = function () {
      var hist = json(PF.history(), []);
      var extra = [];
      if (hist[0]) extra.push(Proxer.urls.info(hist[0].id), Proxer.urls.list(hist[0].id, 1), 'https://proxer.me/watch/' + hist[0].id + '/' + hist[0].episode + '/' + hist[0].lang);
      var bc = cache[Proxer.urls.bookmarks];
      var all = bc ? Proxer.bookmarks(bc.r.doc) : [];
      var b = all.filter(function (x) { return x.kind !== 'manga'; })[0], bmm = all.filter(function (x) { return x.kind === 'manga'; })[0];
      if (b) extra.push(Proxer.urls.info(b.id), Proxer.urls.list(b.id, 1), 'https://proxer.me/watch/' + b.id + '/' + b.ep + '/' + b.lang);
      if (bmm) extra.push(Proxer.urls.info(bmm.id), Proxer.urls.list(bmm.id, 1), Proxer.urls.read(bmm.id, bmm.ep, bmm.lang));
      var rd = readList()[0];
      if (rd) extra.push(Proxer.urls.read(rd.id, rd.ch, rd.lang));
      var ld = localStorage.getItem(lk('pf-last-detail'));
      if (ld) extra.push(Proxer.urls.info(ld), Proxer.urls.list(ld, 1));
      extra.push(Proxer.urls.browse('anime', 'animeseries', 'rating', '', 1), Proxer.urls.browse('manga', 'mangaseries', 'rating', '', 1), 'https://proxer.me/ucp?s=reminder');
      if (bmm) extra.push(Proxer.urls.chapter(bmm.id, bmm.ep, bmm.lang));
      var lr = localStorage.getItem(lk('pf-last-read')); if (lr) extra.unshift(lr);
      PF.diagnostics(JSON.stringify(extra));
    };
    document.getElementById('lo').onclick = function () { if (confirm('Wirklich abmelden?')) { cache = {}; authOk = false; try { sessionStorage.removeItem('pf-auth'); localStorage.removeItem(lk('pf-auth-at')); } catch (e) {} PF.logout(); } };
    focusFirst();
  };
  window.pfDiagProgress = function (msg) {
    var el = document.getElementById('dgs'); if (el) el.textContent = msg || 'Fertig – Teilen-Menü geöffnet.';
  };

  // Wechsel innerhalb einer Ansicht (Sprache, Season, Sortierung, Filter, Suche):
  // aktuellen Verlaufseintrag ersetzen statt einen neuen anzulegen
  function replaceHash(h) {
    if (h === location.hash) return route();
    history.replaceState(null, '', h);
    route();
  }
  document.addEventListener('click', function (ev) {
    var a = ev.target.closest && ev.target.closest('a[data-replace]');
    if (!a) return;
    ev.preventDefault();
    replaceHash(a.getAttribute('href'));
  }, true);

  // ------------------------------------------------------------ Router
  var token = 0, depth = 0, lastHash = null, cleanup = null, viewRestoring = false;
  var routes = [
    [/^#\/login$/, 'login', 'login'],
    [/^#\/?$/, 'home', 'home'],
    [/^#\/bookmarks(?:\/(manga))?$/, 'bookmarks', 'bookmarks'],
    [/^#\/manga(?:\/(.+))?$/, 'manga', 'manga'],
    [/^#\/read\/(\d+)\/(\d+)\/(\w+)$/, 'read', ''],
    [/^#\/calendar$/, 'calendar', 'home'],
    [/^#\/season(?:\/(.+))?$/, 'season', 'season'],
    [/^#\/search(?:\/(.+))?$/, 'search', 'search'],
    [/^#\/anime\/(\d+)(?:\/(\w+))?$/, 'anime', ''],
    [/^#\/more$/, 'more', 'more'],
    [/^#\/about$/, 'about', 'more'],
    [/^#\/profiles(?:\/(edit|add)|\/e\/(\w*))?$/, 'profiles', 'more'],
  ];
  // Beim Start einmal prüfen, ob die Proxer-Anmeldung gültig ist – ohne Anmeldung geht es direkt zur Login-Maske
  var authOk = (function () { try { return sessionStorage.getItem('pf-auth') === '1'; } catch (e) { return false; } })();
  var authChecking = false;
  function checkAuth() {
    if (authChecking && Date.now() - authChecking < 20000) return;
    // Schnellstart: war die Anmeldung zuletzt gültig und sind Proxers Cookies noch da, sofort loslegen
    // und im Hintergrund nachprüfen. Proxer verlängert die Sitzung über das „Eingeloggt bleiben“-Cookie selbst.
    var at = 0; try { at = +localStorage.getItem(lk('pf-auth-at')) || 0; } catch (e) {}
    if (at && Date.now() - at < 30 * 86400000 && (!PF.hasSession || PF.hasSession())) {
      authOk = true; try { sessionStorage.setItem('pf-auth', '1'); } catch (e) {}
      get(Proxer.urls.bookmarks, 0).then(function (r) {
        if (needLogin(r)) { location.hash = '#/login'; return; }
        try { localStorage.setItem(lk('pf-auth-at'), String(Date.now())); } catch (e) {}
      }).catch(function () {});
      route(); return;
    }
    var started = authChecking = Date.now();
    document.body.classList.add('hide-nav');
    $app.innerHTML = '<div class="login"><div class="logo">Kumo<span>Me</span></div>' + loading('Prüfe Anmeldung bei proxer.me …') + '<div id="slow"></div></div>';
    setTimeout(function () {
      var sl = document.getElementById('slow');
      if (!sl || authChecking !== started) return;
      sl.innerHTML = '<p>Das dauert länger als üblich – proxer.me antwortet gerade langsam.</p><div class="actions" style="justify-content:center">' +
        '<button class="btn" id="ar">Erneut versuchen</button><button class="btn sec" id="ac">Trotzdem weiter</button></div>';
      document.getElementById('ar').onclick = function () { authChecking = false; delete cache[Proxer.urls.bookmarks]; route(); };
      document.getElementById('ac').onclick = function () { authChecking = false; authOk = true; route(); };
      focusFirst();
    }, 8000);
    get(Proxer.urls.bookmarks, 0).then(function (r) {
      if (authChecking !== started) return;
      authChecking = false;
      if (needLogin(r)) { history.replaceState(null, '', '#/login'); route(); return; }
      authOk = true; try { sessionStorage.setItem('pf-auth', '1'); localStorage.setItem(lk('pf-auth-at'), String(Date.now())); } catch (e) {}
      route();
    }).catch(function (e) {
      if (authChecking !== started) return;
      authChecking = false;
      if (e && e.type === 'network') { $app.innerHTML = '<div class="login"><div class="logo">Kumo<span>Me</span></div>' + errorBox(e) + '</div>'; wire($app); return; }
      // Captcha/Cloudflare: Prüfung über die Bestätigungsseite, danach geht es hier weiter
      $app.innerHTML = '<div class="login"><div class="logo">Kumo<span>Me</span></div>' + errorBox(e) + '</div>'; wire($app);
    });
  }
  window.pfAuthReset = function () { authOk = false; try { sessionStorage.removeItem('pf-auth'); localStorage.removeItem(lk('pf-auth-at')); } catch (e) {} };
  // ---- Scrollposition je Ansicht merken (beim Zurückgehen und nach dem Player wiederherstellen) ----
  var scrollMem = {}, restoreNext = false, curHash = null;
  function focusKey(el) {
    if (!el || el === document.body || !$app.contains(el)) return '';
    if (el.getAttribute('data-ep')) return '[data-ep="' + el.getAttribute('data-ep') + '"]';
    var h = el.getAttribute('href'); if (h && h.charAt(0) === '#') return 'a[href="' + h.replace(/"/g, '\\"') + '"]';
    return el.id ? '#' + el.id : '';
  }
  function saveScroll() {
    if (!curHash) return;
    scrollMem[curHash] = { y: window.scrollY, f: focusKey(document.activeElement),
      x: [].map.call($app.querySelectorAll('.slider'), function (sl) { return sl.scrollLeft; }) };
  }
  function restoreScroll(tok, mem) {
    var t0 = Date.now(), userMoved = false;
    function stop() { userMoved = true; }
    window.addEventListener('touchstart', stop, { once: true, passive: true });
    window.addEventListener('wheel', stop, { once: true, passive: true });
    (function tryIt() {
      if (tok !== token || userMoved) return;
      var max = document.documentElement.scrollHeight - window.innerHeight;
      var busy = $app.querySelector('.loading');
      if ((max >= mem.y - 4 && !busy) || Date.now() - t0 > 8000) {
        (mem.x || []).forEach(function (x, i) { var sl = $app.querySelectorAll('.slider')[i]; if (sl) sl.scrollLeft = x; });
        window.scrollTo(0, Math.min(mem.y, Math.max(0, max)));
        var f = mem.f && $app.querySelector(mem.f);
        if (f && isTv) f.focus({ preventScroll: true });
        return;
      }
      setTimeout(tryIt, 120);
    })();
  }
  var saveT = 0;
  window.addEventListener('scroll', function () { clearTimeout(saveT); saveT = setTimeout(saveScroll, 150); }, { passive: true });

  function route() {
    var hash = location.hash || '#/';
    saveScroll(); curHash = null;
    var restore = restoreNext; restoreNext = false;
    // Mehrere Profile: beim App-Start zuerst fragen, wer schaut
    if (!/^#\/profiles/.test(hash) && !profChosen() && profiles().length > 1) { history.replaceState(null, '', '#/profiles'); hash = '#/profiles'; }
    if (/^#\/profiles/.test(hash)) { try { sessionStorage.setItem('pf-prof-chosen', '1'); } catch (e) {} }
    if (!authOk && !/^#\/(login|about|profiles(\/[\w\/]*)?)$/.test(hash)) { if (cleanup) { var c1 = cleanup; cleanup = null; c1(); } ++token; checkAuth(); return; }
    document.body.classList.remove('hide-nav', 'reader');
    if (cleanup) { var c0 = cleanup; cleanup = null; c0(); }
    var tok = ++token;
    for (var i = 0; i < routes.length; i++) {
      var m = hash.match(routes[i][0]);
      if (!m) continue;
      [].forEach.call(document.querySelectorAll('[data-nav]'), function (a) { var on = a.getAttribute('data-nav') === routes[i][2]; a.classList.toggle('on', on); if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
      window.scrollTo(0, 0);
      curHash = hash;
      viewRestoring = restore && !!scrollMem[hash];
      views[routes[i][1]].apply(null, [tok].concat(m.slice(1)));
      if (viewRestoring) restoreScroll(tok, scrollMem[hash]);
      return;
    }
    location.hash = '#/';
  }
  window.addEventListener('hashchange', function () { depth++; route(); });
  window.pfBack = function () {
    var h = location.hash || '#/';
    if (h === '#/' || h === '#' || h === '#/login') return false;
    saveScroll(); restoreNext = true;
    if (depth > 0) { depth -= 2; history.back(); } else location.hash = '#/';
    return true;
  };
  window.pfResume = function () {
    var h = location.hash || '#/';
    // hängende Anmeldeprüfung beim Zurückkehren neu starten
    if (!authOk && authChecking && Date.now() - authChecking > 5000) { authChecking = false; route(); return; }
    if (h === '#/' || h === '#' || /^#\/anime\//.test(h)) { saveScroll(); restoreNext = true; route(); }
  };
  route();
})();
