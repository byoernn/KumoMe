// Setzt auf der Proxer-Folgenseite das Lesezeichen für die aktuelle Folge,
// indem der Lesezeichen-Knopf der Seite selbst ausgelöst wird.
(function () {
  function attr(e) { return (e.getAttribute('onclick') || '') + ' ' + (e.getAttribute('href') || '') + ' ' + (e.id || '') + ' ' + (e.className || ''); }
  var els = [].slice.call(document.querySelectorAll('a, button, span[onclick], div[onclick], input[type=button]'))
    .filter(function (e) { return !/delete|remove|entfern|l[öo]sch/i.test(attr(e) + ' ' + (e.textContent || '')); });
  function txt(e) { return (e.textContent || e.value || '').replace(/\s+/g, ' ').trim(); }
  // Nie "nächste Episode" – das Lesezeichen soll auf DIESE Folge zeigen
  els = els.filter(function (e) { return !/n[äa]chste/i.test(txt(e)); });
  var el = els.filter(function (e) { return /(watchlist|lesezeichen)\s*:?\s*diese/i.test(txt(e)); })[0]
        || els.filter(function (e) { return /reminder/i.test(attr(e)) && txt(e).length < 60; })[0]
        || els.filter(function (e) { return /^(\S+\s+)?(lesezeichen|watchlist)(\s+setzen)?$/i.test(txt(e)); })[0];
  if (!el) return 'none';
  el.click();
  return 'clicked: ' + (el.textContent || '').trim().slice(0, 40);
})();
