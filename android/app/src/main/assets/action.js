// Aktionen auf Proxer-Seiten auslösen. Aufruf: PFAction('bookmark' | 'finished')
function PFAction(kind) {
  function txt(e) { return (e.textContent || e.value || e.getAttribute('title') || '').replace(/\s+/g, ' ').trim(); }
  function attr(e) { return (e.getAttribute('onclick') || '') + ' ' + (e.getAttribute('href') || '') + ' ' + (e.id || '') + ' ' + (e.className || ''); }
  if (document.querySelector('input[type=password]') && !document.querySelector('a[href*="logout"]')) return 'login';
  var els = [].slice.call(document.querySelectorAll('a, button, input[type=button], input[type=submit], span[onclick], div[onclick], li[onclick]'))
    .filter(function (e) { return !e.closest('nav, header, footer, #header, #footer') && !/delete|remove|entfern|l[öo]sch/i.test(attr(e) + ' ' + txt(e)); });
  function click(e) { e.click(); return 'clicked: ' + txt(e).slice(0, 50); }

  if (kind === 'bookmark') {
    var pool = els.filter(function (e) { return !/n[äa]chste/i.test(txt(e)); });
    var el = pool.filter(function (e) { return /(watchlist|readlist|lesezeichen)\s*:?\s*dieses?/i.test(txt(e)); })[0]
      || pool.filter(function (e) { return /reminder/i.test(attr(e)) && txt(e).length < 60; })[0]
      || pool.filter(function (e) { return /^(\S+\s+)?(lesezeichen|watchlist|readlist)(\s+setzen)?$/i.test(txt(e)); })[0];
    return el ? click(el) : 'none';
  }

  if (kind === 'finished') {
    var re = /^(als\s+)?(geschaut|abgeschlossen|fertig\s*geschaut|gesehen|beendet|completed|watched)(\s+markieren)?$/i;
    var el2 = els.filter(function (e) { return re.test(txt(e)); })[0]
      || els.filter(function (e) { return /geschaut|abgeschlossen|completed/i.test(txt(e)) && txt(e).length < 40 && /list|ucp|status|state|comment/i.test(attr(e)); })[0];
    if (el2) return click(el2);
    // Auswahlfeld mit Status (z. B. "Geschaut") + Bestätigen
    var sels = [].slice.call(document.querySelectorAll('select'));
    for (var i = 0; i < sels.length; i++) {
      var opt = [].filter.call(sels[i].options, function (o) { return /^(geschaut|abgeschlossen|completed)$/i.test(o.textContent.trim()); })[0];
      if (!opt) continue;
      sels[i].value = opt.value;
      sels[i].dispatchEvent(new Event('change', { bubbles: true }));
      var form = sels[i].closest('form');
      var btn = form && form.querySelector('input[type=submit], button, input[type=button]');
      if (btn) btn.click(); else if (form) form.submit();
      return 'select: ' + opt.textContent.trim();
    }
    return 'none';
  }
  // Aus der Watchlist entfernen: auf der Lesezeichen-Seite das ✕ in der Zeile dieser Serie
  var um = /^unbookmark:(\d+)$/.exec(kind);
  if (um) {
    var link = document.querySelector('a[href*="/watch/' + um[1] + '/"], a[href*="/read/' + um[1] + '/"]');
    if (!link) return 'notfound';
    var row = link.closest('tr, li') || link.parentElement.parentElement;
    var cands = [].slice.call(row.querySelectorAll('a, button, img, span, input[type=button]'));
    var del = cands.filter(function (e) { return /delete|remove|entfern|l[öo]sch|del_?reminder/i.test(attr(e) + ' ' + txt(e) + ' ' + (e.getAttribute('alt') || '') + ' ' + (e.getAttribute('src') || '')); })[0]
      || cands.filter(function (e) { return /^(x|✕|✖|×)$/i.test(txt(e)); })[0];
    if (!del) return 'none';
    if (del.tagName === 'IMG' && del.closest('a, button')) del = del.closest('a, button');
    del.click();
    return 'clicked: entfernen';
  }
  return 'none';
}
