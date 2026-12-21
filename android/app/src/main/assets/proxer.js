// Auswertung der Proxer-Desktopseiten. Bewusst robust gehalten: statt auf genaue CSS-Klassen
// verlassen wir uns auf Links wie /watch/ID/FOLGE/SPRACHE und /info/ID.
var Proxer = (function () {
  var BASE = 'https://proxer.me';
  // /watch/ID/FOLGE/SPRACHE (Anime), /chapter/ bzw. /read/ID/KAPITEL/SPRACHE (Manga)
  var MEDIA_RE = /\/(watch|read|chapter)\/(\d+)\/(\d+)\/([a-z]+)/i;
  var INFO_RE = /\/info\/(\d+)(?:[\/#?]|$)/i;
  var WEEKDAY_RE = /^(montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag|heute|morgen|gestern)\b/i;
  var DATE_RE = /^\D{0,15}\d{1,2}\.\d{1,2}\.(\d{2,4})?\b/;

  function abs(u) { try { return new URL(u, BASE + '/').href; } catch (e) { return ''; } }
  function clean(t) { return String(t || '').replace(/\s+/g, ' ').trim(); }
  function inChrome(el) { return !!el.closest('nav, header, footer, #header, #footer, #menu, .menu, #navigation, .navigation, #sidebar'); }
  // Cover-URL-Muster: wird aus echten Bildern gelernt (z. B. Season-Seite), Platzhalter {id}
  var coverTpl = (function () { try { return localStorage.getItem('pf-cover-tpl'); } catch (e) { return null; } })() || 'https://cdn.proxer.me/cover/{id}.jpg';
  function coverGuess(id) { return coverTpl.replace('{id}', id); }
  function learnCover(id, url) {
    if (!url || url.indexOf(id) < 0) return;
    var tpl = url.replace(new RegExp('(^|\\D)' + id + '(?=\\D|$)'), '$1{id}');
    if (tpl !== url && tpl !== coverTpl && /\/cover\//i.test(tpl)) {
      coverTpl = tpl;
      try { localStorage.setItem('pf-cover-tpl', tpl); } catch (e) {}
    }
  }
  /** Bild eines Elements – nur echte Cover (Adresse enthält die Anime-ID), keine Symbole. */
  function imgOf(el, id) {
    if (!el) return '';
    var imgs = el.tagName === 'IMG' ? [el] : [].slice.call(el.querySelectorAll('img'));
    for (var i = 0; i < imgs.length; i++) {
      var im = imgs[i];
      var cands = [im.getAttribute('data-src'), im.getAttribute('data-original'), im.getAttribute('data-lazy-src'), im.getAttribute('src')];
      for (var j = 0; j < cands.length; j++) {
        var src = cands[j];
        if (!src || !/\.(jpe?g|png|webp)/i.test(src)) continue;
        src = abs(src);
        if (id && src.indexOf(id) < 0) continue;
        if (id) learnCover(id, src);
        return src;
      }
    }
    return '';
  }
  /** Alt-Texte wie "Cover:4167" oder Linktexte wie "Details" sind keine Titel. */
  function junk(t) { return !t || /^(cover|bild|image|img)\s*[:#-]?\s*\d*$/i.test(t) || /^(details|liste|list|info|mehr|weiter|\d+)$/i.test(t); }
  function titleOf(a) {
    var c = [clean(a.textContent), clean(a.getAttribute('title')), clean((a.querySelector('img') || {}).alt)];
    for (var i = 0; i < c.length; i++) if (!junk(c[i])) return c[i];
    return '';
  }

  function parse(html) { return new DOMParser().parseFromString(html || '', 'text/html'); }

  function needsLogin(doc, url) {
    if (/\/login|task=user\.login/i.test(url || '')) return true;
    // Angemeldet erkennt man am Abmelden-Link/-Formular. Links zum Benutzerbereich zeigt Proxer auch abgemeldet an.
    var loggedIn = doc.querySelector('a[href*="logout" i], form[action*="logout" i], input[name="task"][value*="logout" i], [onclick*="logout" i]');
    if (loggedIn) return false;
    return !!doc.querySelector('#login-form, form[action*="user.login"], input[type=password]');
  }
  function isChallenge(status, html) {
    return (status === 403 || status === 503 || status === 429) && /challenge-platform|cf-turnstile|cf_chl_|Just a moment|Attention Required/i.test(html.slice(0, 20000));
  }
  function isCaptcha(doc) {
    if (doc.querySelector('.g-recaptcha, .h-captcha, #captcha, img[src*="captcha"], input[name*="captcha" i], textarea[name="g-recaptcha-response"]')) return true;
    // reCAPTCHA (Enterprise) baut das Kästchen erst per JavaScript – im rohen HTML stehen nur Skript und Text
    var txt = clean(doc.body && doc.body.textContent).slice(0, 20000);
    if (/captcha[\s-]*(eingabe|pr(ü|ue)fung)|ich bin kein roboter|bist du ein mensch|dass du kein bot bist/i.test(txt)) return true;
    // Proxers eigene Prüfseite mit Cloudflare Turnstile
    var sc = doc.querySelector('script[src*="recaptcha"], script[src*="hcaptcha"], script[src*="turnstile"], .cf-turnstile');
    return !!(sc && !doc.querySelector('a[href*="/watch/"], a[href*="/chapter/"], a[href*="/info/"]'));
  }
  function isMobile(doc) { return !!doc.querySelector('[data-role="page"], link[href*="jquery.mobile"], script[src*="jquery.mobile"]'); }

  /** Alle Links auf Anime-Infoseiten mit Titel und Bild. */
  function animeLinks(root, opts) {
    opts = opts || {};
    var seen = {}, out = [];
    [].forEach.call(root.querySelectorAll('a[href]'), function (a) {
      var m = (a.getAttribute('href') || '').match(INFO_RE);
      if (!m || (!opts.includeChrome && inChrome(a))) return;
      var id = m[1], title = titleOf(a), img = imgOf(a, id);
      var e = seen[id];
      if (e) { if (!e.img && img) e.img = img; if (!e.title && title) e.title = title; return; }
      e = seen[id] = { id: id, title: title, img: img };
      out.push(e);
    });
    out.forEach(function (e) { if (!e.img) e.img = imgOf(root.querySelector('a[href*="/info/' + e.id + '"]') && root.querySelector('a[href*="/info/' + e.id + '"]').closest('tr, li, td, div'), e.id); });
    return out.filter(function (e) { return e.title || e.img; });
  }

  /** Lesezeichen-Seite: jede Zeile enthält einen Link /watch/ID/FOLGE/SPRACHE. */
  function bookmarks(doc) {
    var out = [], seen = {};
    [].forEach.call(doc.querySelectorAll('a[href]'), function (a) {
      var m = (a.getAttribute('href') || '').match(MEDIA_RE);
      if (!m || inChrome(a)) return;
      var kind = m[1].toLowerCase() === 'watch' ? 'anime' : 'manga';
      var id = m[2], ep = +m[3], lang = m[4].toLowerCase();
      var key = id + '/' + lang;
      if (seen[key]) return;
      seen[key] = 1;
      var row = a.closest('tr, li') || a.parentElement && a.parentElement.parentElement || a.parentElement;
      var title = '';
      if (row) [].forEach.call(row.querySelectorAll('a[href*="/info/' + id + '"]'), function (l) { if (!title) title = titleOf(l); });
      // Tabellenzeile: Titel steht in einer eigenen Zelle (nicht Folge, Typ, Sprache oder „Löschen“)
      if (!title && row && row.tagName === 'TR') [].some.call(row.cells, function (td) {
        var t = clean(td.textContent);
        if (!t || td.querySelector('a[href*="delete" i], a[onclick], button') && t.length < 15) return false;
        if (/^(\d+|tv|movie|ova|ona|special|one-?shot|(ger|eng)(sub|dub)|l[öo]schen|entfernen|online|offline|[\d.:\s-]+)$/i.test(t)) return false;
        if (!/[a-zäöü]{2}/i.test(t)) return false;
        title = t; return true;
      });
      if (!title) {
        title = clean(row && row.textContent).replace(/cover\s*:?\s*\d+/ig, '').replace(/(episode|folge)\s*\d+.*$/i, '')
          .replace(/(ger|eng)\s*(sub|dub)/ig, '').replace(/chapter\s*\d+.*$|kapitel\s*\d+.*$/i, '').replace(/animeserie|mangaserie|movie|ova|special|one-?shot/ig, '').trim();
        if (junk(title)) title = '';
      }
      title = title.replace(/\s*\d*\s*(TV|Movie|OVA|ONA|Special|Mangaserie|One-?Shot)?\s*(L[öo]schen|Entfernen)\s*$/i, '').trim();
      out.push({ id: id, kind: kind, ep: ep, lang: lang, title: title.slice(0, 120), img: imgOf(row, id) || coverGuess(id) });
    });
    return out;
  }

  function labelFor(el) {
    if (el.labels && el.labels[0]) return clean(el.labels[0].textContent);
    var td = el.closest('td');
    if (td && td.previousElementSibling) { var t = clean(td.previousElementSibling.textContent); if (t && t.length < 40) return t.replace(/:$/, ''); }
    var prev = el.previousSibling;
    while (prev && !clean(prev.textContent)) prev = prev.previousSibling;
    var pt = prev ? clean(prev.textContent) : '';
    if (pt && pt.length < 40) return pt.replace(/:$/, '');
    return el.getAttribute('placeholder') || el.name || '';
  }

  /** Suchformular der Desktop-Seite generisch auslesen (Filter, Sortierung). */
  function searchForm(doc, pageUrl) {
    var forms = [].filter.call(doc.querySelectorAll('form'), function (f) {
      return !inChrome(f) && f.querySelector('input[name="name"], input[type=search]') && f.querySelector('select');
    });
    var f = forms[0];
    if (!f) return null;
    var fields = [], hidden = [], textName = '';
    [].forEach.call(f.querySelectorAll('input, select'), function (el) {
      var name = el.getAttribute('name'); if (!name) return;
      var type = (el.getAttribute('type') || el.tagName).toLowerCase();
      if (type === 'hidden') hidden.push({ name: name, value: el.value });
      else if (type === 'select') fields.push({ type: 'select', name: name, label: labelFor(el),
        options: [].map.call(el.options, function (o) { return { value: o.value, label: clean(o.textContent), selected: o.selected }; }) });
      else if ((type === 'text' || type === 'search') && !textName && (name === 'name' || type === 'search')) textName = name;
      else if (type === 'checkbox' || type === 'radio') fields.push({ type: type, name: name, value: el.value || 'on', label: labelFor(el) || el.value, checked: el.checked });
    });
    return { action: abs(f.getAttribute('action') || pageUrl), textName: textName || 'name', fields: fields, hidden: hidden };
  }

  /** Link auf eine Top-Liste (Top 100 / Top Anime) irgendwo auf der Seite. */
  function topLink(doc, kind) {
    var manga = kind === 'manga';
    var links = [].filter.call(doc.querySelectorAll('a[href]'), function (a) {
      var t = clean(a.textContent) + ' ' + (a.getAttribute('title') || '');
      var h = a.getAttribute('href') || '';
      if (!/top\s*-?\s*(100|anime|manga|liste)|bestbewertet|beste (anime|manga)/i.test(t)) return false;
      var isManga = /manga|novel/i.test(t + ' ' + h);
      return manga ? isManga : !isManga;
    });
    return links[0] ? abs(links[0].getAttribute('href')) : '';
  }

  /** Proxer-Listen (Toplisten, Suche): Tabelle mit Titel, Genres, Typ, Sprachen, Bewertung. */
  function listRows(doc) {
    var out = [], seen = {};
    [].forEach.call(doc.querySelectorAll('tr'), function (tr) {
      var a = tr.querySelector('a[href*="/info/"]'); if (!a || inChrome(tr)) return;
      var m = a.getAttribute('href').match(/\/info\/(\d+)/); if (!m || seen[m[1]]) return;
      var tds = tr.querySelectorAll('td'); if (tds.length < 4) return;
      seen[m[1]] = 1;
      var cells = [].map.call(tds, function (td) { return clean(td.textContent); });
      var rm = cells.join(' | ').match(/(\d+(?:\.\d+)?)\s*\((\d+)\)/);
      var langs = [].map.call(tr.querySelectorAll('img.flag, img[src*="/flag/"]'), function (i) {
        return (i.getAttribute('alt') || '') || (/german/.test(i.getAttribute('src')) ? 'de' : /english/.test(i.getAttribute('src')) ? 'en' : '');
      }).filter(Boolean);
      var linkCell = a.closest('td'), idx = [].indexOf.call(tds, linkCell);
      var genres = idx >= 0 && tds[idx + 1] ? cells[idx + 1] : '';
      var type = idx >= 0 && tds[idx + 2] ? cells[idx + 2] : '';
      var st = tr.querySelector('img[src*="/status/"]');
      out.push({ id: m[1], title: titleOf(a), img: imgOf(tr, m[1]), genres: genres ? genres.split(/\s+/) : [], type: type, langs: langs,
        rating: rm ? +rm[1] : 0, votes: rm ? +rm[2] : 0, status: st ? (st.getAttribute('title') || '') : '' });
    });
    return out;
  }

  /** Nächste Ergebnisseite. */
  function nextPage(doc) {
    var a = doc.querySelector('a[rel=next]') || [].filter.call(doc.querySelectorAll('a[href]'), function (x) {
      return /^(>|»|›|weiter|nächste seite|next)$/i.test(clean(x.textContent)) && !inChrome(x);
    })[0];
    return a ? abs(a.getAttribute('href')) : '';
  }

  /** Season-Seite: Schnellwahl (Letzte/Aktuelle/Nächste) und Auswahlfelder. */
  function seasonNav(doc, pageUrl) {
    var quick = [];
    [].forEach.call(doc.querySelectorAll('a[href]'), function (a) {
      var t = clean(a.textContent);
      if (/^(letzte|aktuelle|n[äa]chste)\b/i.test(t) && /season/i.test(a.getAttribute('href'))) quick.push({ label: t, url: abs(a.getAttribute('href')) });
    });
    var selects = [];
    [].forEach.call(doc.querySelectorAll('select'), function (sel) {
      if (inChrome(sel) || !sel.options.length) return;
      var opts = [].map.call(sel.options, function (o) { return { value: o.value, label: clean(o.textContent), selected: o.selected }; });
      var form = sel.closest('form');
      selects.push({ name: sel.name || sel.id || '', options: opts, form: form ? abs(form.getAttribute('action') || pageUrl) : '' });
    });
    return { quick: quick, selects: selects };
  }

  /** Seiten mit Abschnitten (Kalender, Season): Anime-Links nach vorangehender Überschrift gruppiert. */
  function grouped(doc) {
    var groups = [], cur = null, seen = {};
    function heading(text) {
      cur = { title: text, items: [] };
      groups.push(cur);
    }
    var all = doc.body ? doc.body.querySelectorAll('*') : [];
    [].forEach.call(all, function (el) {
      if (inChrome(el)) return;
      var tag = el.tagName;
      if (/^(H1|H2|H3|H4|TH|CAPTION)$/.test(tag) || (el.children.length === 0 || /^(B|STRONG|SPAN|DIV|TD)$/.test(tag)) && (function () {
        var t = clean(el.textContent);
        return t.length < 45 && (WEEKDAY_RE.test(t) || DATE_RE.test(t)) && !el.querySelector('a[href*="/info/"]');
      })()) {
        var t = clean(el.textContent);
        if (t && t.length < 80 && !el.querySelector('a[href*="/info/"]') && (!cur || cur.title !== t)) heading(t);
        return;
      }
      if (tag !== 'A') return;
      var m = (el.getAttribute('href') || '').match(INFO_RE);
      if (!m) return;
      if (!cur) heading('');
      var key = cur.title + '|' + m[1];
      var item = seen[key];
      var title = titleOf(el);
      if (item) { if (!item.img) item.img = imgOf(el, m[1]); if (!item.title) item.title = title; return; }
      var row = el.closest('tr, li') || (el.parentElement && el.parentElement !== doc.body ? el.parentElement : null);
      var rowText = clean(row && row.textContent);
      var time = (rowText.match(/(?:^|\D)(\d{1,2}:\d{2})(?!\d)/) || [])[1] || '';
      var ep = (rowText.match(/(?:episode|folge|ep\.?)\s*(\d+)/i) || [])[1];
      item = seen[key] = { id: m[1], title: title, img: imgOf(el, m[1]) || imgOf(row, m[1]), time: time, ep: ep ? +ep : null };
      cur.items.push(item);
    });
    return groups.map(function (g) { g.items = g.items.filter(function (i) { return i.title || i.img; }); return g; })
      .filter(function (g) { return g.items.length; });
  }

  function meta(doc, sel) { var m = doc.querySelector(sel); return m ? clean(m.getAttribute('content')) : ''; }

  /** Anime-Infoseite /info/ID */
  function detail(doc, id) {
    var title = meta(doc, 'meta[property="og:title"]') || clean((doc.querySelector('h1') || {}).textContent) ||
      clean(doc.title).replace(/\s*[-|–]\s*Proxer.*$/i, '');
    title = title.replace(/\s*[-|–]\s*Proxer.*$/i, '').replace(/\s*[-|–]\s*(Details|Episoden|Kapitel|Liste)\s*$/i, '');
    var kind = /\((Manga|Mangaserie|One-?Shot|Doujin|H-?Manga|Manhwa|Manhua|Light ?Novel|Webtoon)\)\s*$/i.test(title) ? 'manga'
      : /\((Animeserie|Movie|OVA|Special|Hentai|Anime)\)\s*$/i.test(title) ? 'anime' : '';
    if (!kind && doc.querySelector('a[href*="/chapter/' + id + '/"], a[href*="/read/' + id + '/"]')) kind = 'manga';
    title = title.replace(/\s*\((Animeserie|Movie|OVA|Special|Hentai|Anime|Manga|Mangaserie|One-?Shot|Doujin|H-?Manga|Manhwa|Manhua|Light ?Novel|Webtoon)\)\s*$/i, '');
    var descs = [meta(doc, 'meta[property="og:description"]'), meta(doc, 'meta[name="description"]')];
    [].forEach.call(doc.querySelectorAll('[id*="desc" i], [class*="desc" i], [id*="beschreibung" i], [class*="beschreibung" i]'), function (e) { descs.push(clean(e.textContent)); });
    var desc = descs.filter(Boolean).sort(function (a, b) { return b.length - a.length; })[0] || '';
    var genres = [];
    [].forEach.call(doc.querySelectorAll('a[href*="genre"]'), function (a) { var t = clean(a.textContent); if (t && t.length < 30 && !/^genres?$/i.test(t) && genres.indexOf(t) < 0 && !inChrome(a)) genres.push(t); });
    var img = (doc.body && imgOf(doc.body, id)) || meta(doc, 'meta[property="og:image"]');
    return { id: id, kind: kind, title: title, description: desc, genres: genres.slice(0, 8), img: img || coverGuess(id) };
  }

  /** Steckbrief der Infoseite: zweispaltige Tabellenzeilen "Bezeichnung | Wert". */
  function facts(doc) {
    var out = [], seen = {};
    [].forEach.call(doc.querySelectorAll('tr'), function (tr) {
      if (inChrome(tr) || tr.querySelector('table')) return;
      var cells = [].filter.call(tr.children, function (c) { return /^(TD|TH)$/.test(c.tagName); });
      if (cells.length !== 2) return;
      var label = clean(cells[0].textContent).replace(/:$/, ''), value = clean(cells[1].textContent);
      if (!label || !value || label.length > 30 || value.length > 400 || seen[label] || junk(label)) return;
      if (/^(bewertung|rating)$/i.test(label) && !/\d/.test(value)) return;
      seen[label] = 1;
      out.push({ label: label, value: value });
    });
    return out.slice(0, 25);
  }

  /** Links zu Unterseiten der Infoseite (Verbindungen/Relationen, Empfehlungen). */
  function tabLinks(doc, id) {
    var res = { relations: '', recommendations: '' };
    [].forEach.call(doc.querySelectorAll('a[href*="/info/' + id + '/"]'), function (a) {
      var t = clean(a.textContent) + ' ' + a.getAttribute('href');
      if (!res.relations && /relation|verbindung|zusammenh/i.test(t)) res.relations = abs(a.getAttribute('href'));
      if (!res.recommendations && /empfehl|recommend/i.test(t)) res.recommendations = abs(a.getAttribute('href'));
    });
    if (!res.relations) res.relations = BASE + '/info/' + id + '/relation';
    if (!res.recommendations) res.recommendations = BASE + '/info/' + id + '/recommendations';
    return res;
  }

  /** Folgenliste /info/ID/list: Folgen mit verfügbaren Sprachen + Seitenzahl. */
  function episodes(doc, id) {
    var eps = {}, kind = 'anime';
    [].forEach.call(doc.querySelectorAll('a[href]'), function (a) {
      var m = (a.getAttribute('href') || '').match(MEDIA_RE);
      if (!m || m[2] !== String(id)) return;
      if (m[1].toLowerCase() !== 'watch') kind = 'manga';
      var no = +m[3], lang = m[4].toLowerCase();
      var e = eps[no] || (eps[no] = { no: no, langs: [], title: '' });
      if (e.langs.indexOf(lang) < 0) e.langs.push(lang);
      if (!e.title) {
        var row = a.closest('tr, li');
        var rc = row && row.cloneNode(true);
        if (rc) [].forEach.call(rc.querySelectorAll('a[href*="/watch/"], a[href*="/chapter/"], a[href*="/read/"], img'), function (x) { x.remove(); });
        var t = rc ? clean(rc.textContent.replace(/(ger|eng)\s*(sub|dub)/ig, ' ').replace(/(lesen|read|anschauen|ansehen|watch|stream)\s*$/i, '')
          .replace(/^\s*(episode|folge|ep\.?|chapter|kapitel)?\s*\d+\s*[:.\-–|]?/i, '').replace(/^\s*(episode|folge|ep\.?|chapter|kapitel)\s*\d+\s*[:.\-–|]?/i, '')) : '';
        if (/[a-zäöü]{3}/i.test(t) && t.length < 100) e.title = t;
      }
    });
    var pages = 1;
    [].forEach.call(doc.querySelectorAll('a[href*="/info/' + id + '/list/"]'), function (a) {
      var m = a.getAttribute('href').match(/\/list\/(\d+)/);
      if (m) pages = Math.max(pages, +m[1]);
    });
    return { kind: kind, episodes: Object.keys(eps).map(function (k) { return eps[k]; }), pages: Math.min(pages, 40) };
  }

  /** Manga-Leser /read/ID/KAPITEL/SPRACHE: Bildadressen der Seiten. */
  function readerPages(doc, html, pageUrl) {
    var urls = [];
    var pm = html.match(/var\s+pages\s*=\s*(\[[\s\S]*?\])\s*;/);
    var sm = html.match(/var\s+serverurl\s*=\s*['"]([^'"]+)['"]/);
    if (pm) {
      try {
        var list = JSON.parse(pm[1].replace(/'/g, '"'));
        var base = sm ? sm[1] : '';
        list.forEach(function (p) {
          var f = Array.isArray(p) ? p[0] : (p && typeof p === 'object') ? (p.file || p.name || p.url || p.src) : p;
          if (f) urls.push(abs(/^(https?:)?\/\//.test(f) ? f : base + f));
        });
      } catch (e) {}
    }
    if (!urls.length) {
      // Bilder im Inhaltsbereich; das häufigste Verzeichnis gewinnt (Seiten liegen zusammen)
      var imgs = [].map.call(doc.querySelectorAll('img'), function (im) {
        return im.getAttribute('data-src') || im.getAttribute('src') || '';
      }).filter(function (u) { return /\.(jpe?g|png|webp|gif)(\?|$)/i.test(u) && !/\/(images|img|cover|avatar|smilies|flags?)\//i.test(u); }).map(abs);
      var dirs = {};
      imgs.forEach(function (u) { var d = u.replace(/[^\/]*$/, ''); dirs[d] = (dirs[d] || 0) + 1; });
      var best = Object.keys(dirs).sort(function (a, b) { return dirs[b] - dirs[a]; })[0];
      urls = imgs.filter(function (u) { return u.indexOf(best) === 0; });
    }
    var seen = {};
    urls = urls.filter(function (u) { return !seen[u] && (seen[u] = 1); });
    // Seitenweise Darstellung: Links /read/ID/KAP/SPRACHE/SEITE
    var maxPage = 0, m0 = (pageUrl || '').match(/\/read\/(\d+)\/(\d+)\/([a-z]+)/i);
    if (m0) [].forEach.call(doc.querySelectorAll('a[href*="/read/' + m0[1] + '/' + m0[2] + '/' + m0[3] + '/"]'), function (a) {
      var mm = a.getAttribute('href').match(/\/read\/\d+\/\d+\/[a-z]+\/(\d+)/i); if (mm) maxPage = Math.max(maxPage, +mm[1]);
    });
    var title = clean(doc.title).replace(/\s*[-|–]\s*Proxer.*$/i, '');
    return { pages: urls, maxPage: maxPage, title: title };
  }

  return {
    BASE: BASE, parse: parse, needsLogin: needsLogin, isChallenge: isChallenge, isCaptcha: isCaptcha, isMobile: isMobile,
    animeLinks: animeLinks, bookmarks: bookmarks, seasonNav: seasonNav, junk: junk, searchForm: searchForm, topLink: topLink, nextPage: nextPage, facts: facts, tabLinks: tabLinks, readerPages: readerPages, listRows: listRows, grouped: grouped, detail: detail, episodes: episodes, coverGuess: coverGuess,
    urls: {
      bookmarks: BASE + '/ucp?s=reminder',
      calendar: BASE + '/calendar',
      season: BASE + '/season',
      info: function (id) { return BASE + '/info/' + id; },
      list: function (id, p) { return BASE + '/info/' + id + '/list' + (p > 1 ? '/' + p : ''); },
      searchPage: BASE + '/search',
      read: function (id, ch, lang, page) { return BASE + '/read/' + id + '/' + ch + '/' + lang + '/' + (page || 1); },
      chapter: function (id, ch, lang) { return BASE + '/chapter/' + id + '/' + ch + '/' + lang; },
      browse: function (kind, cat, sort, letter, page) { return BASE + '/' + kind + '/' + cat + '/' + (sort || 'rating') + '/' + (letter || 'all') + '/' + (page || 1) + '#top'; },
      search: function (q, manga) { return BASE + '/search?s=search&name=' + encodeURIComponent(q) + '&typ=' + (manga ? 'all-manga' : 'all-anime'); },
    },
  };
})();
