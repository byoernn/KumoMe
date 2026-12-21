// Wird von StreamResolver auf https://proxer.me/watch/ID/EP/LANG ausgeführt.
// Vorher gesetzt: PF_ID, PF_EP, PF_LANG. Rückgabe: JSON-String.
(function () {
  var html = document.documentElement ? document.documentElement.outerHTML : '';
  var title = document.title || '';
  var body = document.body ? document.body.innerText : '';
  function out(o) { return JSON.stringify(o); }

  // Cloudflare-Prüfseite
  if (/just a moment|einen moment|attention required/i.test(title) || document.querySelector('#challenge-form, #challenge-running, .cf-turnstile, #cf-wrapper')) {
    return out({ state: /attention required/i.test(title) || document.querySelector('.cf-turnstile') ? 'cloudflare' : 'cloudflare-auto' });
  }
  // Proxer-Captcha
  if (document.querySelector('.g-recaptcha, .h-captcha, #captcha, img[src*="captcha"], input[name*="captcha"]')) return out({ state: 'captcha' });

  // Streams sammeln: 1) JS-Variable "streams", 2) im HTML eingebettetes Array, 3) iframes
  var streams = [];
  var list = null;
  try { if (Array.isArray(window.streams)) list = window.streams; } catch (e) {}
  if (!list) {
    var m = html.match(/var\s+streams\s*=\s*(\[[\s\S]*?\])\s*;/);
    if (m) { try { list = JSON.parse(m[1]); } catch (e) {} }
  }
  (list || []).forEach(function (s) {
    var url = s.replace ? String(s.replace).replace('#', s.code || '') : (s.url || s.link || '');
    if (url && url.indexOf('//') === 0) url = 'https:' + url;
    if (url) streams.push({ type: String(s.type || ''), name: String(s.name || ''), url: url });
  });
  [].forEach.call(document.querySelectorAll('iframe[src]'), function (f) {
    var u = f.getAttribute('src');
    if (u && u.indexOf('//') === 0) u = 'https:' + u;
    if (/embed|stream|player/i.test(u) && !streams.some(function (s) { return s.url === u; })) streams.push({ type: 'iframe', name: '', url: u });
  });

  // Links auf Embed-Seiten (z. B. mobile Ansicht)
  [].forEach.call(document.querySelectorAll('a[href*="stream.proxer.me"], a[href*="/embed"]'), function (a) {
    var u = a.href;
    if (!streams.some(function (s) { return s.url === u; })) streams.push({ type: 'link', name: a.textContent.trim(), url: u });
  });
  // Direkt eingebettetes Video
  var vid = document.querySelector('video source[src], video[src]');
  if (vid) streams.push({ type: 'video', name: 'video', url: vid.src || vid.getAttribute('src') });

  // Proxer-eigene Streams (alte und neue Hoster-Adressen), danach die übrigen Einbettungen
  function isProxer(s) { return /stream\.proxer\.me|proxer-stream|^https?:\/\/[^\/]*proxer\.[a-z]+\//i.test(s.url) || /proxer/i.test(s.type + ' ' + s.name); }
  var proxer = streams.filter(isProxer)[0];
  var candidates = streams.filter(isProxer).concat(streams.filter(function (s) { return !isProxer(s) && s.type !== 'link' && !/crunchyroll|netflix|amazon|primevideo|anime.?on.?demand|wakanim|joyn|disney|hidive|funimation|youtube|steam|prosieben|maxx/i.test(s.url + ' ' + s.name + ' ' + s.type); }))
    .map(function (s) { return s.url; }).filter(function (u, i, a) { return /^https?:/.test(u) && a.indexOf(u) === i; }).slice(0, 4);

  // Login-Pflicht erkennen (nur wenn gar keine Streams da sind)
  if (!streams.length) {
    if (/du musst (dich )?(eingeloggt|angemeldet)|bitte (logge|melde) dich/i.test(body) || document.querySelector('form[action*="login"] input[type=password]')) {
      return out({ state: 'login' });
    }
    return out({ state: document.readyState === 'complete' && /keine streams|nicht verf[üu]gbar/i.test(body) ? 'nostream' : 'wait' });
  }

  var name = '';
  var n = document.querySelector('.wName, #wContainer .wName, h1');
  if (n) name = n.textContent.trim();
  if (!name) name = title.replace(/\s*[-|–]\s*Proxer.*$/i, '').replace(/\s*Episode\s*\d+.*$/i, '').trim();

  // Offizielle Anbieter (Crunchyroll, Netflix, …): Name + Link zum Weiterleiten
  var OFFICIAL = /crunchyroll|netflix|amazon|prime ?video|primevideo|anime.?on.?demand|wakanim|prosieben|maxx|joyn|disney|adn|animationdigitalnetwork|hidive|funimation|youtube|steam/i;
  var providers = [];
  function addProv(name, url) {
    if (!url || !/^https?:|^\/\//.test(url)) return;
    if (url.indexOf('//') === 0) url = 'https:' + url;
    if (/proxer\./i.test(url) || providers.some(function (p) { return p.url === url; })) return;
    providers.push({ name: name, url: url });
  }
  streams.forEach(function (s) { if (!isProxer(s) && s.type !== 'iframe') addProv(s.name || s.type, s.url); });
  // Nur falls Proxer keine Liste liefert: Links zu offiziellen Anbietern auf der Seite
  if (!providers.length) [].forEach.call(document.querySelectorAll('a[href]'), function (a) {
    var h = a.href;
    var m = h.match(/crunchyroll\.com|netflix\.com|amazon\.[a-z.]+\/.*(gp\/video|dp\/)|primevideo\.com|anime-on-demand\.de|wakanim\.tv|animationdigitalnetwork|joyn\.de|disneyplus\.com|hidive\.com/i);
    if (m && !a.closest('nav, header, footer, #header, #footer')) addProv(m[0].split('.')[0].replace(/^./, function (c) { return c.toUpperCase(); }), h);
  });

  var nextEp = PF_EP + 1;
  // Gibt es Links auf andere Folgen, aber keinen auf die nächste, ist das vermutlich die letzte Folge.
  // Ohne jegliche Folgen-Links wird es einfach versucht.
  var anyEpLink = !!document.querySelector('a[href*="/watch/' + PF_ID + '/"]');
  var hasNext = !anyEpLink || !!document.querySelector('a[href*="/watch/' + PF_ID + '/' + nextEp + '/"], a[href*="/watch/' + PF_ID + '/' + nextEp + '#"], a[href$="/watch/' + PF_ID + '/' + nextEp + '"]');

  return out({
    state: 'ok', title: name, hasNext: hasNext,
    proxerStream: proxer ? proxer.url : '',
    candidates: candidates,
    providers: providers,
    firstEmbed: streams[0].url,
    streams: streams
  });
})();
