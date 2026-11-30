/* Felles: meny, animasjon ved scroll, dybdeeffekt, kontaktskjema (sender ingenting) og oppdragsguide. */
(function () {
  'use strict';
  document.documentElement.classList.remove('no-js');
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* Tema: lys eller mørk. Følger systemet til besøkeren velger selv, og husker valget. */
  var root = document.documentElement, tbtn = document.querySelector('.theme-btn');
  function curTheme() { return root.getAttribute('data-theme') || (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'); }
  function syncTheme() { if (tbtn) tbtn.setAttribute('aria-pressed', String(curTheme() === 'dark')); }
  if (tbtn) {
    syncTheme();
    tbtn.addEventListener('click', function () {
      var next = curTheme() === 'dark' ? 'light' : 'dark';
      root.setAttribute('data-theme', next);
      try { localStorage.setItem('salesas-theme', next); } catch (e) { /* uten lagring virker bryteren i denne økten */ }
      syncTheme();
    });
    if (window.matchMedia) window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', syncTheme);
  }

  /* Mobilmeny */
  var btn = document.querySelector('.menu-btn'), nav = document.getElementById('nav');
  if (btn && nav) {
    btn.addEventListener('click', function () {
      var open = btn.getAttribute('aria-expanded') === 'true';
      btn.setAttribute('aria-expanded', String(!open));
      nav.classList.toggle('open', !open);
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && nav.classList.contains('open')) { nav.classList.remove('open'); btn.setAttribute('aria-expanded', 'false'); btn.focus(); }
    });
  }

  /* Animasjon ved scroll */
  var rv = document.querySelectorAll('.rv');
  if (reduce || !('IntersectionObserver' in window)) rv.forEach(function (e) { e.classList.add('in'); });
  else {
    var io = new IntersectionObserver(function (es) { es.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } }); }, { rootMargin: '0px 0px -8% 0px', threshold: 0.06 });
    /* Det som allerede er synlig ved innlasting, vises med en gang (uavhengig av observatøren) */
    requestAnimationFrame(function () {
      rv.forEach(function (e) { var r = e.getBoundingClientRect(); if (r.top < window.innerHeight && r.bottom > 0) e.classList.add('in'); });
    });
    rv.forEach(function (e) { io.observe(e); });
    /* Sikkerhetsnett: hvis observatøren ikke slår til (f.eks. skjult fane), vis alt */
    setTimeout(function () { if (!document.querySelector('.rv.in')) rv.forEach(function (e) { e.classList.add('in'); }); }, 1200);
  }

  /* Dybdeeffekt */
  var px = document.querySelectorAll('[data-parallax]');
  if (!reduce && px.length) {
    var tick = false;
    var run = function () {
      var vh = window.innerHeight;
      px.forEach(function (el) { var r = el.getBoundingClientRect(), k = parseFloat(el.getAttribute('data-parallax')) || 0.06; el.style.transform = 'translate3d(0,' + ((r.top + r.height / 2 - vh / 2) * -k).toFixed(1) + 'px,0)'; });
      tick = false;
    };
    window.addEventListener('scroll', function () { if (!tick) { tick = true; requestAnimationFrame(run); } }, { passive: true });
    run();
  }

  /* Kontaktskjema: valideres lokalt, sender ingenting */
  var form = document.getElementById('contact-form');
  if (form) {
    var status = document.getElementById('contact-status');
    var m = /[?&]emne=(salg|jobb)/.exec(window.location.search);
    if (m) { var r = form.querySelector('input[name="emne"][value="' + m[1] + '"]'); if (r) r.checked = true; }
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var first = null;
      [['name', 'Skriv navnet ditt.'], ['email', 'Skriv en e-postadresse vi kan svare på.']].forEach(function (f) {
        var input = form.elements[f[0]], err = document.getElementById(f[0] + '-error'), v = input.value.trim(), msg = '';
        if (!v) msg = f[1];
        else if (f[0] === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) msg = 'E-postadressen ser ikke riktig ut.';
        err.textContent = msg; input.setAttribute('aria-invalid', msg ? 'true' : 'false');
        if (msg && !first) first = input;
      });
      if (first) { status.textContent = ''; first.focus(); return; }
      status.textContent = 'Skjemaet er fylt ut riktig. Det er ennå ikke koblet til mottak, så ingenting er sendt.';
    });
  }

  /* Oppdragsguide */
  var guide = document.getElementById('guide-form');
  if (guide) {
    var out = document.getElementById('guide-output'), wrap = document.getElementById('guide-result'), gs = document.getElementById('guide-status');
    guide.addEventListener('submit', function (e) {
      e.preventDefault();
      var help = Array.prototype.slice.call(guide.querySelectorAll('input[name="help"]:checked')).map(function (i) { return i.value; });
      out.value = ['Salgsoppdrag – kort beskrivelse', '', 'Hva vi selger: ' + (guide.elements.sell.value.trim() || '(ikke fylt ut)'), 'Hvem vi vil selge til: ' + (guide.elements.who.value.trim() || '(ikke fylt ut)'), 'Hva vi trenger hjelp med: ' + (help.length ? help.join(', ') : '(ikke valgt)')].join('\n');
      wrap.hidden = false; gs.textContent = 'Oppsummeringen er laget. Du kan redigere og kopiere den. Ingenting er sendt.'; out.focus();
    });
    var copy = document.getElementById('guide-copy');
    if (copy) copy.addEventListener('click', function () {
      out.select();
      var done = function () { gs.textContent = 'Teksten er kopiert. Ingenting er sendt.'; };
      if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(out.value).then(done, function () { gs.textContent = 'Kunne ikke kopiere automatisk. Marker teksten og kopier manuelt.'; });
      else { try { document.execCommand('copy'); done(); } catch (err) { gs.textContent = 'Marker teksten og kopier manuelt.'; } }
    });
  }
})();
