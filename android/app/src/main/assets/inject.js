// Wird auf jeder proxer.me-Seite ausgeführt: Home-Knopf, TV-taugliche Darstellung.
(function () {
  if (window.__pfInject) return;
  window.__pfInject = true;
  // Captcha: Proxers Originalseite (mobil) unverändert lassen; nur erkennen, wann die Prüfung erledigt ist
  if (window.PF && PF.captchaActive && PF.captchaActive()) {
    var capSel = '.g-recaptcha, .h-captcha, .cf-turnstile, iframe[src*="recaptcha"], iframe[src*="hcaptcha"], iframe[src*="challenges.cloudflare.com"]';
    var capRe = /captcha[\s-]*(eingabe|pr(ü|ue)fung)|ich bin kein roboter|dass du kein bot bist/i;
    if (!document.querySelector(capSel) && !capRe.test((document.body && document.body.textContent) || '')) PF.captchaDone();
    return;
  }
  var tv = window.PF && PF.isTv();

  var css = document.createElement('style');
  css.textContent =
    '#pf-home{position:fixed;left:12px;bottom:12px;z-index:2147483647;background:#5aa9ff;color:#04121f;border:0;border-radius:24px;' +
    'padding:8px 18px;font:600 15px system-ui,sans-serif;box-shadow:0 4px 16px #0008;text-align:left;line-height:1.2}' +
    '#pf-home small{display:block;font-weight:400;font-size:11px;opacity:.8}' +
    (tv ? 'html{zoom:1.15}' : '');
  document.head.appendChild(css);

  var b = document.createElement('button');
  b.id = 'pf-home';
  b.innerHTML = '<small>Du bist auf proxer.me</small>☁ Zurück zu KumoMe';
  b.onclick = function () { PF.home(); };
  document.body.appendChild(b);

  // Proxer liefert die Desktop-Seite ohne Viewport: für Login/Captcha auf Handy-Breite umstellen, sonst ist alles winzig
  function mobileViewport() {
    var vp = document.querySelector('meta[name=viewport]');
    if (!vp) { vp = document.createElement('meta'); vp.name = 'viewport'; document.head.appendChild(vp); }
    vp.content = 'width=device-width, initial-scale=1';
  }

  // Anmeldung: nur das Proxer-Login-Formular zeigen, im KumoMe-Stil. Die Daten gehen direkt an proxer.me.
  if (window.PF && PF.loginActive && PF.loginActive() &&
      !document.querySelector('a[href*="logout" i], form[action*="logout" i], input[name="task"][value*="logout" i]')) {
    var pws = document.querySelectorAll('input[type=password]');
    var pw = pws[pws.length - 1];
    var lf = pw && pw.closest('form');
    // Nur ein echtes Anmeldeformular (ein Passwortfeld, kein Registrierungsformular)
    if (lf && (lf.querySelectorAll('input[type=password]').length !== 1 || /register|registrier/i.test(location.pathname + ' ' + (lf.getAttribute('action') || '')))) lf = null;
    if (lf) {
      mobileViewport();
      var ls = document.createElement('style');
      ls.textContent =
        'html,body{background:#0b0b0f!important;overflow:hidden!important}' +
        '#pf-login{position:fixed;inset:0;overflow-y:auto;-webkit-overflow-scrolling:touch;z-index:1000000;background:radial-gradient(ellipse at top,#5aa9ff33,#0000 60%),#0b0b0f;color:#f2f2f5;' +
        'font:16px/1.45 system-ui,sans-serif;display:flex;flex-direction:column;align-items:center;padding:56px 24px 96px;text-align:center;gap:10px}' +
        '#pf-login .lg{font:800 44px system-ui;letter-spacing:-.5px}#pf-login .lg b{color:#5aa9ff}#pf-login p{margin:0;color:#9a9aa8;max-width:420px;font-size:15px}' +
        '.pf-lform{position:static!important;transform:none!important;text-align:left!important;margin-top:16px!important;' +
        'width:min(380px,100%)!important;padding:0!important;background:none!important;border:0!important;display:flex!important;flex-direction:column!important;gap:12px!important}' +
        '.pf-lform *{float:none!important}' +
        '.pf-lform input[type=text],.pf-lform input[type=email],.pf-lform input[type=password]{width:100%!important;box-sizing:border-box!important;height:auto!important;' +
        'padding:14px 16px!important;font-size:17px!important;border-radius:10px!important;border:1px solid #ffffff33!important;background:#16161d!important;color:#f2f2f5!important;margin:0!important}' +
        '.pf-lform input[type=submit],.pf-lform button{width:100%!important;padding:14px!important;font:700 17px system-ui!important;border:0!important;border-radius:10px!important;' +
        'background:#5aa9ff!important;color:#04121f!important;cursor:pointer;height:auto!important;margin:4px 0 0!important}' +
        '.pf-lform label{color:#c9c9d3!important;font:15px system-ui,sans-serif!important;display:flex!important;align-items:center!important;gap:10px!important;min-height:44px}' +
        '.pf-lform .pf-lb{color:#f2f2f5!important;font:600 15px system-ui,sans-serif!important;margin:4px 0 -6px!important;min-height:0;display:block!important}.pf-lform a{color:#5aa9ff!important}' +
        '.pf-lform input[type=checkbox]{width:24px!important;height:24px!important;margin:0!important;flex:none}' +
        '#pf-login .ft{margin-top:auto;padding-top:28px;font-size:14px;color:#9a9aa8;max-width:420px}' +
        '#pf-login :focus-visible{outline:3px solid #fff!important;outline-offset:2px}';
      document.head.appendChild(ls);
      var lo = document.createElement('div');
      lo.id = 'pf-login';
      lo.setAttribute('role', 'main');
      lo.innerHTML = '<h1 class="lg" style="margin:0"><b>Kumo</b>Me</h1><p>Melde dich mit deinem <b style="color:#f2f2f5">proxer.me</b>-Konto an.</p>' +
        '<div class="ft">Das Formular ist das Original von proxer.me – deine Zugangsdaten gehen direkt an Proxer, nicht an KumoMe. ' +
        'Noch kein Konto? <a href="https://proxer.me/register" style="color:#5aa9ff">Kostenlos registrieren ↗</a></div>';
      document.body.appendChild(lo);
      // Formular in den scrollbaren Bereich verschieben (vor die Fußzeile) – so bleibt alles erreichbar, auch mit Tastatur
      lo.insertBefore(lf, lo.querySelector('.ft'));
      lf.classList.add('pf-lform');
      var user = lf.querySelector('input[type=text], input[type=email], input[name*="user" i]');
      if (user && user.placeholder === '') user.placeholder = 'Benutzername';
      if (user) user.placeholder = 'Benutzername';
      if (pw.placeholder === '') pw.placeholder = 'Passwort';
      // Sichtbare Beschriftungen für die Felder
      function lbl(inp, text) {
        if (!inp) return;
        if (!inp.id) inp.id = 'pf-' + (inp.name || text).replace(/\W/g, '');
        var l = document.createElement('label'); l.className = 'pf-lb'; l.htmlFor = inp.id; l.textContent = text;
        inp.parentNode.insertBefore(l, inp);
        inp.setAttribute('aria-label', text);
      }
      lbl(user, 'Benutzername'); lbl(pw, 'Passwort');
      // „Eingeloggt bleiben?“: Kästchen und Text zusammen in eine Zeile
      var cb = lf.querySelector('input[type=checkbox]');
      if (cb) {
        var cl = (cb.id && lf.querySelector('label[for="' + cb.id + '"]')) || cb.closest('label') ||
          [].filter.call(lf.querySelectorAll('label, span, div, td'), function (e) { return /eingeloggt|angemeldet bleiben|merken|remember/i.test(e.textContent) && !e.querySelector('input:not([type=checkbox])'); }).pop();
        if (!cl || cl === lf) { cl = document.createElement('label'); cl.textContent = 'Angemeldet bleiben'; cb.parentNode.insertBefore(cl, cb); }
        if (cl.tagName !== 'LABEL') { var nl = document.createElement('label'); while (cl.firstChild) nl.appendChild(cl.firstChild); cl.appendChild(nl); cl = nl; }
        cl.insertBefore(cb, cl.firstChild);
      }
      user && user.setAttribute('autocomplete', 'username'); pw.setAttribute('autocomplete', 'current-password');
      [].forEach.call(lf.querySelectorAll('input[type=submit], button[type=submit]'), function (bt) { if (bt.tagName === 'INPUT') bt.value = 'Anmelden'; });
      if (user) setTimeout(function () { user.focus({ preventScroll: true }); }, tv ? 600 : 300);   // TV: Fokus sichtbar im Benutzernamen, Tastatur erst nach OK
      b.innerHTML = '☁ Abbrechen';
    }
  }

  // Folgen-Links markieren, damit klar ist, dass sie im KumoMe-Player starten
  [].forEach.call(document.querySelectorAll('a[href*="/watch/"]'), function (a) { a.title = 'Im KumoMe-Player abspielen'; });
})();
