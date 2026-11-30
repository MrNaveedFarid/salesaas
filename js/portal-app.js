/* Salesas kundeportal v3 – fungerende demo.
   Alt kjører i nettleseren og lagres lokalt (localStorage). Ingenting sendes.
   Forslagene er regelbaserte i demoen og merket slik. */
(function () {
  'use strict';
  var SEED = window.PORTAL_SEED;
  var root = document.querySelector('[data-portal]');
  if (!SEED || !root) return;
  var KEY = 'salesas-portal-v3';

  /* ---------- Verktøy ---------- */
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function uid(p) { return (p || 'x') + Math.random().toString(36).slice(2, 9); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function D(iso) { return new Date(iso.length === 10 ? iso + 'T00:00' : iso); }
  function dayIso(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function dtIso(d) { return dayIso(d) + 'T' + pad(d.getHours()) + ':' + pad(d.getMinutes()); }
  function addDays(iso, n) { var d = D(iso.slice(0, 10)); d.setDate(d.getDate() + n); return dayIso(d); }
  function monday(iso) { var d = D(iso.slice(0, 10)); var w = (d.getDay() + 6) % 7; d.setDate(d.getDate() - w); return dayIso(d); }
  function daysBetween(a, b) { return Math.round((D(b.slice(0, 10)) - D(a.slice(0, 10))) / 86400000); }
  function weekNo(iso) { var d = D(iso.slice(0, 10)); d.setDate(d.getDate() + 3 - (d.getDay() + 6) % 7); var w1 = new Date(d.getFullYear(), 0, 4); return 1 + Math.round(((d - w1) / 86400000 - 3 + (w1.getDay() + 6) % 7) / 7); }
  var WD = ['søn.', 'man.', 'tirs.', 'ons.', 'tors.', 'fre.', 'lør.'];
  var MO = ['jan.', 'feb.', 'mars', 'apr.', 'mai', 'juni', 'juli', 'aug.', 'sep.', 'okt.', 'nov.', 'des.'];
  function fDay(iso) { var d = D(iso); return WD[d.getDay()] + ' ' + d.getDate() + '. ' + MO[d.getMonth()]; }
  function fDT(iso) { var d = D(iso); return fDay(iso) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()); }
  function fTime(iso) { var d = D(iso); return pad(d.getHours()) + ':' + pad(d.getMinutes()); }
  function plural(n, a, b) { return n + ' ' + (n === 1 ? a : b); }

  /* ---------- Tilstand ---------- */
  function fresh() {
    var s = clone(SEED);
    s.activities.forEach(function (a) { a.id = uid('a'); });
    s.meetings.forEach(function (m) { m.id = uid('m'); });
    s.tasks.forEach(function (t) { t.id = uid('t'); });
    s.role = 'leder'; s.decisions = {}; s.tourDone = false; s.draftOk = {};
    return s;
  }
  var S;
  try { S = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { S = null; }
  if (!S || S.version !== SEED.version) S = fresh();
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* privat modus: demoen virker, men lagres ikke */ } }

  var UI = { route: 'oversikt', drawer: null, tab: 'oversikt', sort: { k: 'stage', d: 1 }, q: '', fStage: '', fSector: '', calWeek: monday(SEED.today), taskWho: '', slot: null, confirmReset: false, confirmDel: false, search: '', tour: 0, newCo: false };
  var TODAY = S.today, TODAY_DAY = TODAY.slice(0, 10);
  var STAGES = S.stages, STAGE = {}; STAGES.forEach(function (s, i) { STAGE[s.id] = { label: s.label, tone: s.tone, i: i }; });
  var THEME = {}; S.themes.forEach(function (t) { THEME[t.id] = t.label; });
  function co(id) { for (var i = 0; i < S.companies.length; i++) if (S.companies[i].id === id) return S.companies[i]; return null; }
  function acts(cid) { return S.activities.filter(function (a) { return a.company === cid; }).sort(function (a, b) { return a.at < b.at ? 1 : -1; }); }
  function last(cid) { var a = acts(cid).filter(function (x) { return x.type !== 'status'; }); return a[0] || null; }
  function nextMeeting(cid) { return S.meetings.filter(function (m) { return m.company === cid && m.start >= TODAY; }).sort(function (a, b) { return a.start < b.start ? -1 : 1; })[0] || null; }
  function stTag(stage) { var s = STAGE[stage] || STAGE.ny; return '<span class="st ' + s.tone + '">' + esc(s.label) + '</span>'; }
  function inRange(iso, from, to) { return iso >= from && iso < to; }
  function count(type, from, to) { return S.activities.filter(function (a) { return a.type === type && inRange(a.at, from, to); }).length; }
  function weeksSinceStart() { var out = [], m = monday(S.start); while (m <= TODAY_DAY) { out.push(m); m = addDays(m, 7); } return out; }

  var toastT;
  function toast(msg) { var t = root.querySelector('.toast'); if (!t) return; t.textContent = msg; clearTimeout(toastT); toastT = setTimeout(function () { t.textContent = ''; }, 3200); }
  function logStatus(cid, text) { S.activities.push({ id: uid('a'), company: cid, type: 'status', at: TODAY, text: text, themes: [], by: S.role === 'leder' ? 'Oppdragsgiver' : S.seller }); }

  /* ---------- Regelbaserte forslag ---------- */
  var THEME_ADVICE = {
    ventetid: 'Åpne samtalen med responstid, ikke pris',
    innhold: 'Lag en én-sides tjenesteoversikt',
    binding: 'Bestem et standardsvar om bindingstid',
    pris: 'Avklar hvordan pris per bruker skal forklares',
    selv: 'Forklar hvordan tjenesten avlaster egen IT-person',
    personvern: 'Lag et kort svar om databehandling'
  };
  function themeCounts(from) {
    var c = {}, total = 0;
    S.activities.forEach(function (a) { if ((a.type === 'samtale' || a.type === 'epost-inn') && a.at >= from) { total++; (a.themes || []).forEach(function (t) { c[t] = (c[t] || 0) + 1; }); } });
    return { list: Object.keys(c).map(function (k) { return { id: k, n: c[k] }; }).sort(function (a, b) { return b.n - a.n; }), total: total };
  }
  function suggestions() {
    var out = [];
    S.companies.forEach(function (c) {
      var l = last(c.id), age = l ? daysBetween(l.at, TODAY) : null;
      if (c.stage === 'venter' && age !== null && age >= 2) out.push({ id: 'wait-' + c.id, kind: 'wait', co: c.id, title: c.name + ' har ventet ' + age + ' dager på svar fra dere', why: c.waitingFor || 'Selgeren trenger svar før dialogen kan fortsette.', ev: 'Siste kontakt ' + fDay(l.at) });
      if (c.stage === 'interessert' && age !== null && age >= 4) out.push({ id: 'follow-' + c.id + '-' + l.at, kind: 'follow', co: c.id, title: 'Følg opp ' + c.name, why: 'Bedriften er interessert, men det er ' + age + ' dager siden siste kontakt.', ev: 'Siste kontakt ' + fDay(l.at) });
    });
    var tc = themeCounts(addDays(TODAY_DAY, -35));
    tc.list.slice(0, 3).forEach(function (t) {
      if (t.n >= 3 && THEME_ADVICE[t.id]) out.push({ id: 'theme-' + t.id, kind: 'theme', title: THEME_ADVICE[t.id], why: '«' + THEME[t.id] + '» er tatt opp i ' + t.n + ' av ' + tc.total + ' samtaler og e-poster siste fem uker.', ev: t.n + ' av ' + tc.total });
    });
    var over = S.tasks.filter(function (t) { return !t.done && t.due < TODAY_DAY; });
    if (over.length) out.push({ id: 'over-' + over.length, kind: 'over', title: plural(over.length, 'oppgave er forfalt', 'oppgaver er forfalt'), why: over.map(function (t) { return t.title; }).slice(0, 2).join(' · '), ev: 'Frist før ' + fDay(TODAY) });
    return out.filter(function (s) { return S.decisions[s.id] !== 'avvist'; });
  }

  /* ---------- Skall ---------- */
  var LOGO = '<svg viewBox="0 0 64 64" aria-hidden="true"><rect class="lg-tile" width="64" height="64" rx="16"/><path class="lg-s" d="M45 21c0-6-7-9-13-9s-13 3-13 9c0 14 26 8 26 22 0 6-7 9-13 9s-13-3-13-9" fill="none" stroke-width="6" stroke-linecap="round"/><circle class="lg-dot" cx="46" cy="14" r="5"/></svg>';
  var ROUTES = [
    ['oversikt', 'Oversikt'], ['lop', 'Salgsløpet'], ['bedrifter', 'Bedrifter'], ['kalender', 'Kalender'], ['oppgaver', 'Oppgaver'], ['rapporter', 'Rapporter']
  ];
  root.classList.add('pv3');
  root.innerHTML =
    '<div class="pv3-note"><b>Eksempeldata</b><span>Fiktive bedrifter og personer. Alt lagres bare i din nettleser, og ingenting sendes.</span><button type="button" data-a="tour-open">Vis omvisning</button></div>' +
    '<div class="pv3-top">' +
      '<span class="pv3-brand">' + LOGO + '<b>salesas</b><span class="pv3-ctx"><strong>' + esc(S.client) + '</strong> · ' + esc(S.assignment) + '</span></span>' +
      '<div class="pv3-search"><svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="9" cy="9" r="6" fill="none" stroke="currentColor" stroke-width="2"/><path d="M14 14l4 4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg><label class="sr" for="pv3-q">Søk etter bedrift eller person</label><input id="pv3-q" type="search" placeholder="Søk bedrift eller person" autocomplete="off" data-a="search"><div class="pv3-results" hidden></div></div>' +
      '<div class="pv3-seg" role="group" aria-label="Rolle"><button type="button" data-a="role" data-v="leder">Leder</button><button type="button" data-a="role" data-v="selger">Selger</button></div>' +
      '<span class="pv3-date" title="Demoen bruker en fast dato">DEMO · ' + esc(fDay(TODAY).toUpperCase()) + ' · UKE ' + weekNo(TODAY) + '</span>' +
    '</div>' +
    '<div class="pv3-body"><nav class="pv3-side" aria-label="Portalmeny"></nav><main class="pv3-main" tabindex="-1"></main></div>' +
    '<div class="pv3-layer"></div><div class="toast" role="status" aria-live="polite"></div>';
  var side = root.querySelector('.pv3-side'), main = root.querySelector('.pv3-main'), layer = root.querySelector('.pv3-layer');

  function renderSide() {
    var waiting = S.companies.filter(function (c) { return c.stage === 'venter'; }).length;
    var openT = S.tasks.filter(function (t) { return !t.done && t.due <= TODAY_DAY; }).length;
    var nums = { lop: S.companies.length, bedrifter: S.companies.length, kalender: S.meetings.filter(function (m) { return m.start >= TODAY; }).length, oppgaver: openT };
    side.innerHTML = ROUTES.map(function (r) {
      var badge = r[0] === 'oversikt' ? (waiting ? '<em class="w" title="Venter på dere">' + waiting + '</em>' : '') : (nums[r[0]] != null ? '<em>' + nums[r[0]] + '</em>' : '');
      return '<a href="#/' + r[0] + '" data-a="go" data-v="' + r[0] + '"' + (UI.route === r[0] ? ' aria-current="page"' : '') + '><span>' + r[1] + '</span>' + badge + '</a>';
    }).join('') +
    '<div class="grow"></div><div class="tools">' +
      '<button type="button" class="btn s" data-a="csv" data-v="bedrifter">Eksporter bedrifter (CSV)</button>' +
      '<button type="button" class="btn s" data-a="csv" data-v="aktiviteter">Eksporter aktivitet (CSV)</button>' +
      (UI.confirmReset ? '<button type="button" class="btn s d" data-a="reset-yes">Bekreft: nullstill alt</button><button type="button" class="btn s" data-a="reset-no">Avbryt</button>' : '<button type="button" class="btn s" data-a="reset">Nullstill demo</button>') +
    '</div>';
    root.querySelectorAll('[data-a="role"]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.v === S.role)); });
  }

  /* ---------- Visning: Oversikt ---------- */
  function spark(series) {
    var w = 100, h = 24, max = Math.max.apply(null, series.concat([1]));
    var pts = series.map(function (v, i) { return (i * w / Math.max(1, series.length - 1)).toFixed(1) + ',' + (h - 3 - v / max * (h - 6)).toFixed(1); }).join(' ');
    return '<svg class="spark" viewBox="0 0 ' + w + ' ' + h + '" preserveAspectRatio="none" aria-hidden="true"><polyline points="' + pts + '"/></svg>';
  }
  function kpis() {
    var wk = weeksSinceStart().slice(-5), mon = monday(TODAY), next = addDays(mon, 7), prev = addDays(mon, -7);
    function series(type) { return wk.map(function (m) { return count(type, m, addDays(m, 7)); }); }
    var calls = count('samtale', mon, next), callsP = count('samtale', prev, mon);
    var tries = count('forsok', mon, next) + calls;
    var book = count('booking', mon, next), bookP = count('booking', prev, mon);
    var waiting = S.companies.filter(function (c) { return c.stage === 'venter'; }).length;
    function delta(a, b) { var d = a - b; return (d > 0 ? '+' : d < 0 ? '−' : '±') + Math.abs(d) + ' mot uke ' + weekNo(prev); }
    return '<div class="card c12"><div class="kpis">' +
      '<div class="kpi"><span class="lbl">Samtaler</span><strong>' + calls + '</strong><em>' + delta(calls, callsP) + '</em>' + spark(series('samtale')) + '</div>' +
      '<div class="kpi"><span class="lbl">Ringeforsøk totalt</span><strong>' + tries + '</strong><em>' + (tries ? Math.round(calls / tries * 100) : 0) + ' % fikk svar</em>' + spark(wk.map(function (m) { return count('forsok', m, addDays(m, 7)) + count('samtale', m, addDays(m, 7)); })) + '</div>' +
      '<div class="kpi"><span class="lbl">Møter booket</span><strong>' + book + '</strong><em>' + delta(book, bookP) + '</em>' + spark(series('booking')) + '</div>' +
      '<div class="kpi' + (waiting ? ' w' : '') + '"><span class="lbl">Venter på dere</span><strong>' + waiting + '</strong><em>' + (waiting ? 'se listen' : 'ingen åpne saker') + '</em></div>' +
    '</div></div>';
  }
  function summary() {
    var mon = monday(TODAY), next = addDays(mon, 7);
    var calls = count('samtale', mon, next), book = S.activities.filter(function (a) { return a.type === 'booking' && inRange(a.at, mon, next); });
    var waiting = S.companies.filter(function (c) { return c.stage === 'venter'; });
    var tc = themeCounts(addDays(TODAY_DAY, -35)), top = tc.list[0];
    var s = [];
    s.push(plural(calls, 'samtale', 'samtaler') + ' og ' + plural(book.length, 'nytt møte', 'nye møter') + ' denne uken' + (book.length ? ': ' + book.map(function (b) { return '<button type="button" class="link" data-a="open" data-v="' + b.company + '">' + esc(co(b.company).name) + '</button>'; }).join(', ') : '') + '.');
    if (waiting.length) s.push(plural(waiting.length, 'sak venter', 'saker venter') + ' på svar fra dere: ' + waiting.map(function (c) { return '<button type="button" class="link" data-a="open" data-v="' + c.id + '">' + esc(c.name) + '</button>'; }).join(' og ') + '.');
    else s.push('Ingen saker venter på svar fra dere.');
    if (top) s.push('Det kundene oftest tar opp er «' + esc(THEME[top.id].toLowerCase()) + '» (' + top.n + ' av ' + tc.total + ').');
    return '<div class="card c8"><div class="card-h"><h3>Uken som gikk</h3><span class="rule">Automatisk · regelbasert i demoen</span></div><div class="card-b" style="font-size:14.5px;line-height:1.6">' + s.map(function (x) { return '<p style="margin:0 0 6px">' + x + '</p>'; }).join('') +
      '<p class="sub" style="margin:8px 0 0">Bygget fra aktivitetene i portalen. I en ekte løsning lager KI teksten, og selgeren kontrollerer den.</p></div></div>';
  }
  function waitingCard() {
    var w = S.companies.filter(function (c) { return c.stage === 'venter'; });
    return '<div class="card c4"><div class="card-h"><h3>Venter på dere</h3><span class="m num">' + w.length + ' åpne</span></div>' +
      (w.length ? '<ul class="list">' + w.map(function (c) {
        var l = last(c.id);
        return '<li><b>' + esc(c.waitingFor || 'Svar fra oppdragsgiver') + '</b><div class="sub">' + esc(c.name) + (l ? ' · siden ' + esc(fDay(l.at)) : '') + '</div><div class="actions">' +
          (S.role === 'leder' ? '<button type="button" class="btn s k" data-a="answer" data-v="' + c.id + '">Marker som besvart</button>' : '<span class="wline">Venter på leder</span>') +
          '<button type="button" class="btn s" data-a="open" data-v="' + c.id + '">Åpne</button></div></li>';
      }).join('') + '</ul>' : '<p class="empty">Ingenting venter på dere nå.</p>') + '</div>';
  }
  function suggestCard(full) {
    var list = suggestions();
    return '<div class="card ' + (full ? 'c12' : 'c8') + '"><div class="card-h"><h3>Forslag</h3><span class="rule">Regelbasert i demoen</span></div>' +
      (list.length ? '<ul class="list">' + list.map(function (s) {
        var d = S.decisions[s.id];
        var acts2 = '';
        if (s.kind === 'theme') acts2 = d === 'ok' ? '<span class="okline">✓ Godkjent · legges i oppdragsbriefen</span><button type="button" class="btn s" data-a="undo" data-v="' + s.id + '">Angre</button>' : d === 'disk' ? '<span class="wline">Tas opp på neste statusmøte</span><button type="button" class="btn s" data-a="undo" data-v="' + s.id + '">Angre</button>' :
          (S.role === 'leder' ? '<button type="button" class="btn s p" data-a="decide" data-v="' + s.id + '" data-d="ok">Godkjenn</button><button type="button" class="btn s" data-a="decide" data-v="' + s.id + '" data-d="disk">Diskuter</button>' : '<span class="sub">Lederen godkjenner</span>') + '<button type="button" class="btn s" data-a="decide" data-v="' + s.id + '" data-d="avvist">Avvis</button>';
        if (s.kind === 'wait') acts2 = (S.role === 'leder' ? '<button type="button" class="btn s k" data-a="answer" data-v="' + s.co + '">Marker som besvart</button>' : '') + '<button type="button" class="btn s" data-a="open" data-v="' + s.co + '">Åpne</button>';
        if (s.kind === 'follow') acts2 = '<button type="button" class="btn s p" data-a="mktask" data-v="' + s.co + '" data-sid="' + s.id + '">Lag oppgave</button><button type="button" class="btn s" data-a="open" data-v="' + s.co + '">Åpne</button><button type="button" class="btn s" data-a="decide" data-v="' + s.id + '" data-d="avvist">Avvis</button>';
        if (s.kind === 'over') acts2 = '<button type="button" class="btn s" data-a="go" data-v="oppgaver">Se oppgaver</button>';
        return '<li><div class="row"><b>' + esc(s.title) + '</b><span class="ev">' + esc(s.ev) + '</span></div><div class="sub" style="margin-top:2px">' + esc(s.why) + '</div><div class="actions">' + acts2 + '</div></li>';
      }).join('') + '</ul>' : '<p class="empty">Ingen forslag akkurat nå.</p>') + '</div>';
  }
  function meetingsCard() {
    var m = S.meetings.filter(function (x) { return x.start >= TODAY; }).sort(function (a, b) { return a.start < b.start ? -1 : 1; });
    return '<div class="card c4"><div class="card-h"><h3>Kommende møter</h3><button type="button" class="btn s" data-a="go" data-v="kalender">Kalender</button></div>' +
      (m.length ? '<ul class="list">' + m.slice(0, 5).map(function (x) { return '<li><div class="row"><button type="button" class="link" data-a="open" data-v="' + x.company + '" data-tab="moter">' + esc(co(x.company) ? co(x.company).name : '–') + '</button><span class="sub num">' + esc(fDT(x.start)) + '</span></div><div class="sub">' + esc(x.topic || '') + '</div></li>'; }).join('') + '</ul>' : '<p class="empty">Ingen møter booket.</p>') + '</div>';
  }
  function workCard() {
    var mon = monday(TODAY), next = addDays(mon, 7);
    var calls = count('samtale', mon, next), mails = count('epost-ut', mon, next), book = count('booking', mon, next);
    var drafts = Object.keys(S.drafts || {}).length;
    return '<div class="card c4"><div class="card-h"><h3>Hvem gjorde arbeidet</h3><span class="m">uke ' + weekNo(TODAY) + '</span></div><div class="card-b">' +
      '<div class="lbl" style="margin-bottom:4px">' + esc(S.seller) + ', selger</div><div class="row sub"><span>Samtaler</span><b class="num">' + calls + '</b></div><div class="row sub"><span>E-poster sendt</span><b class="num">' + mails + '</b></div><div class="row sub"><span>Møter booket</span><b class="num">' + book + '</b></div>' +
      '<div class="lbl" style="margin:12px 0 4px">KI-støtte</div><div class="row sub"><span>Samtaleoppsummeringer</span><b class="num">' + calls + '</b></div><div class="row sub"><span>Utkast til oppfølging</span><b class="num">' + drafts + '</b></div>' +
      '<p class="sub" style="margin:10px 0 0">KI ringer ikke og sender ingenting selv. Alle utkast godkjennes av selgeren.</p></div></div>';
  }
  function myDay() {
    var due = S.tasks.filter(function (t) { return !t.done && t.who === 'Selger' && t.due <= TODAY_DAY; }).sort(function (a, b) { return a.due < b.due ? -1 : 1; });
    var drafts = Object.keys(S.drafts || {}).filter(function (k) { return !S.draftOk[k]; });
    return '<div class="card c8"><div class="card-h"><h3>Min dag</h3><span class="m">' + esc(fDay(TODAY)) + '</span></div>' +
      (due.length ? '<div>' + due.map(taskRow).join('') + '</div>' : '<p class="empty">Ingen oppgaver i dag.</p>') + '</div>' +
      '<div class="card c4"><div class="card-h"><h3>Utkast som venter</h3><span class="m">' + drafts.length + '</span></div>' +
      (drafts.length ? '<ul class="list">' + drafts.map(function (k) { return '<li><div class="row"><b>' + esc(co(k).name) + '</b><span class="ai">KI-utkast</span></div><div class="actions"><button type="button" class="btn s" data-a="open" data-v="' + k + '" data-tab="oversikt">Les og godkjenn</button></div></li>'; }).join('') + '</ul>' : '<p class="empty">Ingen utkast venter.</p>') + '</div>';
  }
  function vOversikt() {
    var lead = S.role === 'leder';
    return '<div class="pv3-h1"><div><h2>' + (lead ? 'Oversikt for oppdragsgiver' : 'Selgerens arbeidsflate') + '</h2><p>' + (lead ? 'Ukens viktigste, det som venter på dere, og forslag dere kan bestemme.' : 'Dagens oppgaver, utkast og bedrifter som bør følges opp.') + '</p></div></div>' +
      '<div class="grid">' + (lead ? summary() + waitingCard() + kpis() + suggestCard(false) + meetingsCard() + workCard()
        : myDay() + kpis() + suggestCard(false) + meetingsCard() + workCard()) + '</div>';
  }

  /* ---------- Visning: Salgsløpet ---------- */
  function vLop() {
    var cols = STAGES.map(function (s) {
      var list = S.companies.filter(function (c) { return c.stage === s.id; });
      return '<section class="col" data-stage="' + s.id + '" aria-label="' + esc(s.label) + '"><h4><span class="st ' + s.tone + '">' + esc(s.label) + '</span><em>' + list.length + '</em></h4>' +
        list.map(function (c) {
          var l = last(c.id), age = l ? daysBetween(l.at, TODAY) : null, nm = nextMeeting(c.id);
          return '<button type="button" class="kc" draggable="true" data-a="open" data-v="' + c.id + '" data-drag="' + c.id + '"><b>' + esc(c.name) + '</b><span>' + esc(c.city) + ' · ' + c.size + ' ansatte</span>' +
            (nm ? '<span class="age">Møte ' + esc(fDT(nm.start)) + '</span>' : (age !== null ? '<span class="age' + (age >= 4 && (c.stage === 'interessert' || c.stage === 'venter') ? ' old' : '') + '">Sist ' + (age === 0 ? 'i dag' : age + ' d siden') + '</span>' : '<span class="age">Ingen kontakt</span>')) + '</button>';
        }).join('') + '</section>';
    }).join('');
    return '<div class="pv3-h1"><div><h2>Salgsløpet</h2><p>Dra en bedrift til en ny fase. Endringen logges. Du kan også åpne bedriften og endre fasen der.</p></div><button type="button" class="btn p" data-a="newco">+ Ny bedrift</button></div><div class="kanban">' + cols + '</div>';
  }

  /* ---------- Visning: Bedrifter ---------- */
  function vBedrifter() {
    var sectors = Array.from(new Set(S.companies.map(function (c) { return c.sector; }))).sort();
    var q = UI.q.toLowerCase();
    var list = S.companies.filter(function (c) {
      return (!UI.fStage || c.stage === UI.fStage) && (!UI.fSector || c.sector === UI.fSector) && (!q || (c.name + ' ' + c.contact + ' ' + c.city).toLowerCase().indexOf(q) !== -1);
    });
    var k = UI.sort.k, d = UI.sort.d;
    list.sort(function (a, b) {
      var va, vb;
      if (k === 'stage') { va = STAGE[a.stage].i; vb = STAGE[b.stage].i; }
      else if (k === 'last') { va = (last(a.id) || {}).at || ''; vb = (last(b.id) || {}).at || ''; }
      else if (k === 'size') { va = a.size; vb = b.size; }
      else { va = String(a[k]).toLowerCase(); vb = String(b[k]).toLowerCase(); }
      return va < vb ? -d : va > vb ? d : 0;
    });
    function th(key, label) { var on = UI.sort.k === key; return '<th><button type="button" data-a="sort" data-v="' + key + '"' + (on ? ' aria-sort="' + (d > 0 ? 'ascending' : 'descending') + '"' : '') + '>' + label + (on ? (d > 0 ? ' ↑' : ' ↓') : '') + '</button></th>'; }
    return '<div class="pv3-h1"><div><h2>Bedrifter</h2><p>' + plural(list.length, 'bedrift', 'bedrifter') + ' vises av ' + S.companies.length + '.</p></div><button type="button" class="btn p" data-a="newco">+ Ny bedrift</button></div>' +
      '<div class="filters"><label class="sr" for="pv3-f-q">Filtrer</label><input id="pv3-f-q" type="search" placeholder="Filtrer på navn, person eller by" value="' + esc(UI.q) + '" data-a="fq">' +
      '<label class="sr" for="pv3-f-s">Fase</label><select id="pv3-f-s" data-a="fstage"><option value="">Alle faser</option>' + STAGES.map(function (s) { return '<option value="' + s.id + '"' + (UI.fStage === s.id ? ' selected' : '') + '>' + esc(s.label) + '</option>'; }).join('') + '</select>' +
      '<label class="sr" for="pv3-f-b">Bransje</label><select id="pv3-f-b" data-a="fsector"><option value="">Alle bransjer</option>' + sectors.map(function (s) { return '<option' + (UI.fSector === s ? ' selected' : '') + '>' + esc(s) + '</option>'; }).join('') + '</select>' +
      ((UI.q || UI.fStage || UI.fSector) ? '<button type="button" class="btn s" data-a="fclear">Nullstill filter</button>' : '') + '</div>' +
      '<div class="card tbl-wrap"><table class="tbl"><thead><tr>' + th('name', 'Bedrift') + th('stage', 'Fase') + th('city', 'By') + th('size', 'Ansatte') + th('contact', 'Kontakt') + th('last', 'Siste kontakt') + '<th>Neste møte</th></tr></thead><tbody>' +
      (list.length ? list.map(function (c) { var l = last(c.id), nm = nextMeeting(c.id); return '<tr' + (UI.drawer === c.id ? ' class="sel"' : '') + '><td><button type="button" class="link" data-a="open" data-v="' + c.id + '">' + esc(c.name) + '</button><div class="sub">' + esc(c.sector) + '</div></td><td>' + stTag(c.stage) + '</td><td>' + esc(c.city) + '</td><td class="num">' + c.size + '</td><td>' + esc(c.contact) + '<div class="sub">' + esc(c.role) + '</div></td><td class="num">' + (l ? esc(fDay(l.at)) : '–') + '</td><td class="num">' + (nm ? esc(fDT(nm.start)) : '–') + '</td></tr>'; }).join('')
        : '<tr><td colspan="7" class="empty">Ingen bedrifter passer filteret.</td></tr>') + '</tbody></table></div>';
  }

  /* ---------- Visning: Kalender ---------- */
  var HOURS = [8, 9, 10, 11, 12, 13, 14, 15, 16];
  function vKalender() {
    var mon = UI.calWeek, days = [0, 1, 2, 3, 4].map(function (i) { return addDays(mon, i); });
    var h = '<div class="pv3-h1"><div><h2>Kalender · uke ' + weekNo(mon) + '</h2><p>' + esc(fDay(days[0])) + ' – ' + esc(fDay(days[4])) + '. Klikk på et ledig tidspunkt for å booke et møte.</p></div><div class="actions" style="margin:0"><button type="button" class="btn" data-a="wk" data-v="-1" aria-label="Forrige uke">←</button><button type="button" class="btn" data-a="wk" data-v="0">Denne uken</button><button type="button" class="btn" data-a="wk" data-v="1" aria-label="Neste uke">→</button></div></div>';
    var g = '<div class="cal" role="grid" aria-label="Ukekalender"><div class="hd"></div>' + days.map(function (d) { return '<div class="hd' + (d === TODAY_DAY ? ' today' : '') + '">' + esc(fDay(d)) + '</div>'; }).join('');
    HOURS.forEach(function (hr) {
      g += '<div class="tm">' + pad(hr) + ':00</div>';
      days.forEach(function (d) {
        var slotIso = d + 'T' + pad(hr) + ':00';
        var evs = S.meetings.filter(function (m) { return m.start.slice(0, 10) === d && D(m.start).getHours() === hr; });
        g += '<div style="position:relative"><button type="button" class="slot" style="width:100%" data-a="slot" data-v="' + slotIso + '" aria-label="Book møte ' + esc(fDay(d)) + ' ' + pad(hr) + ':00"></button>' +
          evs.map(function (m) { var c = co(m.company); var top = D(m.start).getMinutes() / 60 * 48 + 2, ht = Math.max(22, m.dur / 60 * 48 - 4); return '<button type="button" class="ev-b' + (m.start < TODAY ? ' past' : '') + '" style="top:' + top + 'px;height:' + ht + 'px" data-a="open" data-v="' + m.company + '" data-tab="moter"><b>' + esc(c ? c.name : '–') + '</b>' + esc(fTime(m.start)) + ' · ' + m.dur + ' min</button>'; }).join('') + '</div>';
      });
    });
    g += '</div>';
    var form = '';
    if (UI.slot) {
      form = '<div class="card" style="margin-top:12px"><div class="card-h"><h3>Book møte ' + esc(fDT(UI.slot)) + '</h3><button type="button" class="btn s" data-a="slot-cancel">Avbryt</button></div><form novalidate class="card-b form" data-form="book-slot">' +
        '<div class="f2"><div class="f"><label for="bs-co">Bedrift</label><select id="bs-co" name="company" required>' + S.companies.filter(function (c) { return c.stage !== 'ikke'; }).map(function (c) { return '<option value="' + c.id + '">' + esc(c.name) + '</option>'; }).join('') + '</select></div>' +
        '<div class="f"><label for="bs-dur">Varighet</label><select id="bs-dur" name="dur"><option value="30">30 min</option><option value="45" selected>45 min</option><option value="60">60 min</option></select></div></div>' +
        '<div class="f"><label for="bs-topic">Tema</label><input id="bs-topic" name="topic" placeholder="Hva skal møtet handle om?"></div>' +
        '<p class="err" data-err hidden></p><div><button class="btn p" type="submit">Book møtet</button></div></form></div>';
    }
    return h + '<div class="tbl-wrap">' + g + '</div>' + form;
  }

  /* ---------- Visning: Oppgaver ---------- */
  function taskRow(t) {
    var c = t.company ? co(t.company) : null, over = !t.done && t.due < TODAY_DAY;
    return '<div class="task' + (t.done ? ' done' : '') + '"><input type="checkbox" id="tk-' + t.id + '" data-a="tdone" data-v="' + t.id + '"' + (t.done ? ' checked' : '') + '><label for="tk-' + t.id + '">' + esc(t.title) + '<span class="who' + (t.who === 'Dere' ? ' dere' : '') + '">' + esc(t.who) + '</span>' + (c ? '<div class="sub"><button type="button" class="link" style="font-weight:500" data-a="open" data-v="' + c.id + '" data-tab="oppgaver">' + esc(c.name) + '</button></div>' : '') + '</label><span class="due' + (over ? ' over' : '') + '">' + (over ? 'Forfalt · ' : '') + esc(fDay(t.due)) + '</span></div>';
  }
  function taskForm(cid) {
    return '<form novalidate class="form" data-form="task" style="padding:12px 14px;border-top:1px solid var(--line)">' + (cid ? '<input type="hidden" name="company" value="' + cid + '">' : '') +
      '<div class="f"><label for="tf-t' + (cid || '') + '">Ny oppgave</label><input id="tf-t' + (cid || '') + '" name="title" required placeholder="Hva skal gjøres?"></div>' +
      '<div class="f2">' + (cid ? '' : '<div class="f"><label for="tf-c">Bedrift</label><select id="tf-c" name="company"><option value="">Ingen</option>' + S.companies.map(function (c) { return '<option value="' + c.id + '">' + esc(c.name) + '</option>'; }).join('') + '</select></div>') +
      '<div class="f"><label for="tf-d' + (cid || '') + '">Frist</label><input id="tf-d' + (cid || '') + '" type="date" name="due" value="' + addDays(TODAY_DAY, 1) + '" required></div>' +
      '<div class="f"><label for="tf-w' + (cid || '') + '">Ansvarlig</label><select id="tf-w' + (cid || '') + '" name="who"><option>Selger</option><option>Dere</option></select></div></div>' +
      '<p class="err" data-err hidden></p><div><button class="btn p" type="submit">Legg til oppgave</button></div></form>';
  }
  function vOppgaver() {
    var list = S.tasks.filter(function (t) { return !UI.taskWho || t.who === UI.taskWho; });
    function grp(title, arr) { return '<div class="card" style="margin-bottom:12px"><div class="card-h"><h3>' + title + '</h3><span class="m num">' + arr.length + '</span></div>' + (arr.length ? arr.map(taskRow).join('') : '<p class="empty">Ingen.</p>') + '</div>'; }
    var by = function (a, b) { return a.due < b.due ? -1 : 1; };
    return '<div class="pv3-h1"><div><h2>Oppgaver</h2><p>Kryss av når noe er gjort. Oppgaver merket «Dere» venter på oppdragsgiver.</p></div><div class="pv3-seg" role="group" aria-label="Ansvarlig"><button type="button" data-a="twho" data-v="" aria-pressed="' + (!UI.taskWho) + '">Alle</button><button type="button" data-a="twho" data-v="Selger" aria-pressed="' + (UI.taskWho === 'Selger') + '">Selger</button><button type="button" data-a="twho" data-v="Dere" aria-pressed="' + (UI.taskWho === 'Dere') + '">Dere</button></div></div>' +
      '<div class="grid"><div class="c8">' +
      grp('Forfalt', list.filter(function (t) { return !t.done && t.due < TODAY_DAY; }).sort(by)) +
      grp('I dag', list.filter(function (t) { return !t.done && t.due === TODAY_DAY; }).sort(by)) +
      grp('Kommende', list.filter(function (t) { return !t.done && t.due > TODAY_DAY; }).sort(by)) +
      grp('Ferdig', list.filter(function (t) { return t.done; }).sort(by)) +
      '</div><div class="c4"><div class="card">' + taskForm(null) + '</div></div></div>';
  }

  /* ---------- Visning: Rapporter ---------- */
  function vRapporter() {
    var wk = weeksSinceStart();
    var data = wk.map(function (m) { var n = addDays(m, 7); return { w: weekNo(m), s: count('samtale', m, n), f: count('forsok', m, n), b: count('booking', m, n) }; });
    var max = Math.max.apply(null, data.map(function (d) { return d.s + d.f; }).concat([1]));
    var W = 620, H = 220, pl = 28, pb = 24, bw = (W - pl) / data.length;
    var svg = '<svg class="chart" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Aktivitet per uke">';
    [0, .5, 1].forEach(function (f) { var y = H - pb - f * (H - pb - 10); svg += '<line x1="' + pl + '" x2="' + W + '" y1="' + y + '" y2="' + y + '" style="stroke:var(--line-2)"/><text x="0" y="' + (y + 3) + '">' + Math.round(f * max) + '</text>'; });
    data.forEach(function (d, i) {
      var x = pl + i * bw + bw * .2, w = bw * .6, sc = (H - pb - 10) / max;
      var hf = d.f * sc, hs = d.s * sc;
      svg += '<rect x="' + x + '" y="' + (H - pb - hs - hf) + '" width="' + w + '" height="' + hf + '" style="fill:var(--line-strong)" rx="3"/>';
      svg += '<rect x="' + x + '" y="' + (H - pb - hs) + '" width="' + w + '" height="' + hs + '" style="fill:var(--ink)" rx="3"/>';
      if (d.b) svg += '<circle cx="' + (x + w / 2) + '" cy="' + (H - pb - hs - hf - 9) + '" r="7" style="fill:var(--accent-fill)"/><text x="' + (x + w / 2) + '" y="' + (H - pb - hs - hf - 6) + '" text-anchor="middle" style="fill:#fff;font-weight:600">' + d.b + '</text>';
      svg += '<text x="' + (x + w / 2) + '" y="' + (H - 6) + '" text-anchor="middle">U' + d.w + '</text>';
    });
    svg += '</svg>';
    var order = ['kontaktet', 'interessert', 'mote', 'overlevert'];
    var reached = function (stageIdx) { return S.companies.filter(function (c) { var i = c.stage === 'ikke' ? STAGE.kontaktet.i : STAGE[c.stage].i; return i >= stageIdx; }).length; };
    var rows = [{ l: 'I listen', n: S.companies.length }].concat(order.map(function (s) { return { l: STAGE[s].label, n: reached(STAGE[s].i) }; }));
    var fun = rows.map(function (r, i) { return '<div><span>' + esc(r.l) + '</span><i style="--w:' + Math.max(2, r.n / rows[0].n * 100) + '%"></i><b>' + r.n + '</b><span class="sub num" style="text-align:right">' + (i ? Math.round(r.n / Math.max(1, rows[i - 1].n) * 100) + ' %' : '') + '</span></div>'; }).join('');
    var tc = themeCounts(S.start), mx = tc.list.length ? tc.list[0].n : 1;
    var th = tc.list.map(function (t) { return '<div><span>' + esc(THEME[t.id]) + '</span><i style="--w:' + (t.n / mx * 100) + '%"></i><b>' + t.n + '</b></div>'; }).join('');
    var tot = { s: count('samtale', S.start, '2100'), f: count('forsok', S.start, '2100'), b: count('booking', S.start, '2100') };
    return '<div class="pv3-h1"><div><h2>Rapporter</h2><p>Alt regnes ut fra aktivitetene i portalen siden oppstart ' + esc(fDay(S.start)) + '. Tallene endrer seg når du logger noe nytt.</p></div></div>' +
      '<div class="grid"><div class="card c7"><div class="card-h"><h3>Aktivitet per uke</h3><span class="m num">' + tot.s + ' samtaler · ' + tot.b + ' møter</span></div><div class="card-b">' + svg + '<div class="legend"><span><i style="background:var(--ink)"></i>Samtaler</span><span><i style="background:var(--line-strong)"></i>Ringeforsøk uten svar</span><span><i style="background:var(--accent-fill);border-radius:50%"></i>Møter booket</span></div></div></div>' +
      '<div class="card c5"><div class="card-h"><h3>Hva kundene tar opp</h3><span class="m num">av ' + tc.total + '</span></div><div class="card-b bars">' + (th || '<p class="empty">Ingen data.</p>') + '</div></div>' +
      '<div class="card c12"><div class="card-h"><h3>Salgsløpet</h3><span class="m">Hvor mange som har nådd hver fase · «Ikke nå» telles som kontaktet</span></div><div class="card-b funnel">' + fun + '</div></div></div>';
  }

  /* ---------- Skuff: bedrift ---------- */
  function drawer() {
    if (UI.newCo) return newCoDrawer();
    var c = co(UI.drawer); if (!c) return '';
    var tabs = [['oversikt', 'Oversikt'], ['logg', 'Logg'], ['moter', 'Møter'], ['oppgaver', 'Oppgaver'], ['rediger', 'Rediger']];
    var body = '';
    if (UI.tab === 'oversikt') {
      var quotes = acts(c.id).filter(function (a) { return a.quote; }).slice(0, 3);
      var themes = Array.from(new Set([].concat.apply([], acts(c.id).map(function (a) { return a.themes || []; }))));
      var draft = S.drafts && S.drafts[c.id];
      body = '<div class="card"><div class="card-h"><h3>Fase</h3>' + stTag(c.stage) + '</div><div class="card-b"><label class="sr" for="dr-stage">Endre fase</label><select id="dr-stage" data-a="setstage" data-v="' + c.id + '" style="width:100%;height:34px;border:1px solid var(--field-line);background:var(--surface);border-radius:8px;padding:0 8px">' + STAGES.map(function (s) { return '<option value="' + s.id + '"' + (s.id === c.stage ? ' selected' : '') + '>' + esc(s.label) + '</option>'; }).join('') + '</select>' +
        (c.stage === 'venter' ? '<p class="wline" style="margin:8px 0 0">Venter på: ' + esc(c.waitingFor || 'svar fra oppdragsgiver') + '</p>' + (S.role === 'leder' ? '<div class="actions"><button type="button" class="btn s k" data-a="answer" data-v="' + c.id + '">Marker som besvart</button></div>' : '') : '') + '</div></div>' +
        '<div class="card"><div class="card-h"><h3>Kundens ord</h3><span class="m">siste ' + quotes.length + '</span></div><div class="card-b" style="display:grid;gap:10px">' + (quotes.length ? quotes.map(function (a) { return '<div><div class="sub">' + esc(TYPE[a.type]) + ' · ' + esc(fDT(a.at)) + '</div><p class="q" style="margin-top:3px">' + esc(a.text) + '</p></div>'; }).join('') : '<p class="empty" style="padding:0">Ingen samtaler ennå.</p>') + '</div></div>' +
        '<div class="card"><div class="card-h"><h3>Sammendrag</h3><span class="rule">Regelbasert i demoen</span></div><div class="card-b"><p style="margin:0">' + esc(c.name) + ' (' + esc(c.sector.toLowerCase()) + ', ' + c.size + ' ansatte) er i fasen «' + esc(STAGE[c.stage].label.toLowerCase()) + '».' + (themes.length ? ' Tema som er tatt opp: ' + themes.map(function (t) { return esc(THEME[t].toLowerCase()); }).join(', ') + '.' : '') + '</p><p class="sub" style="margin:6px 0 0">Basert på ' + plural(acts(c.id).filter(function (a) { return a.type === 'samtale'; }).length, 'samtale', 'samtaler') + '. Ikke en vurdering av kjøpsvilje.</p></div></div>' +
        (draft ? '<div class="card"><div class="card-h"><h3>Utkast til oppfølging</h3><span class="ai">KI-utkast</span></div><div class="card-b"><label class="sr" for="dr-draft">Utkast</label><textarea id="dr-draft" data-a="draft" data-v="' + c.id + '" style="width:100%;min-height:170px;border:1px solid var(--line);border-radius:8px;padding:9px;background:var(--paper);font-size:13px;line-height:1.5">' + esc(draft) + '</textarea><div class="actions">' +
          (S.draftOk[c.id] ? '<span class="okline">✓ Godkjent av selger · sendes ikke i demoen</span><button type="button" class="btn s" data-a="draft-undo" data-v="' + c.id + '">Angre</button>' : (c.stage === 'venter' ? '<span class="wline">Kan ikke godkjennes før dere har svart</span>' : '<button type="button" class="btn s p" data-a="draft-ok" data-v="' + c.id + '">Godkjenn utkast</button>')) + '</div></div></div>' : '');
    }
    if (UI.tab === 'logg') {
      body = '<div class="card"><form novalidate class="card-b form" data-form="log" style="padding-top:14px"><input type="hidden" name="company" value="' + c.id + '">' +
        '<div class="f2"><div class="f"><label for="lg-type">Type</label><select id="lg-type" name="type"><option value="samtale">Samtale</option><option value="forsok">Ringeforsøk uten svar</option><option value="epost-ut">E-post sendt</option><option value="epost-inn">E-post mottatt</option><option value="notat">Notat</option></select></div>' +
        '<div class="f"><label for="lg-dur">Varighet (min)</label><input id="lg-dur" name="dur" type="number" min="0" max="240" placeholder="valgfritt"></div></div>' +
        '<div class="f"><label for="lg-text">Hva sa kunden? (ordrett hvis mulig)</label><textarea id="lg-text" name="text" placeholder="Skriv kundens ord eller et kort notat"></textarea></div>' +
        '<fieldset class="f" style="border:0;padding:0;margin:0"><legend style="font-size:12px;font-weight:600;margin-bottom:4px">Tema</legend><div class="actions" style="margin:0">' + S.themes.map(function (t) { return '<label style="display:inline-flex;gap:6px;align-items:center;font-size:12.5px;border:1px solid var(--line);border-radius:999px;padding:3px 10px;background:#fff"><input type="checkbox" name="themes" value="' + t.id + '">' + esc(t.label) + '</label>'; }).join('') + '</div></fieldset>' +
        '<p class="err" data-err hidden></p><div><button class="btn p" type="submit">Logg aktivitet</button></div></form></div>' +
        '<div class="card"><div class="card-h"><h3>Historikk</h3><span class="m num">' + acts(c.id).length + '</span></div><ol class="tl">' + acts(c.id).map(function (a) { return '<li class="' + a.type + '"><div class="meta">' + esc(TYPE[a.type] || a.type) + ' · ' + esc(fDT(a.at)) + (a.dur ? ' · ' + a.dur + ' min' : '') + ' · ' + esc(a.by || '') + '</div>' + (a.text ? (a.quote ? '<p class="q" style="margin-top:3px">' + esc(a.text) + '</p>' : '<div>' + esc(a.text) + '</div>') : '') + '</li>'; }).join('') + '</ol></div>';
    }
    if (UI.tab === 'moter') {
      var ms = S.meetings.filter(function (m) { return m.company === c.id; }).sort(function (a, b) { return a.start < b.start ? -1 : 1; });
      body = '<div class="card"><div class="card-h"><h3>Møter</h3><span class="m num">' + ms.length + '</span></div>' + (ms.length ? '<ul class="list">' + ms.map(function (m) { return '<li><div class="row"><b class="num">' + esc(fDT(m.start)) + ' · ' + m.dur + ' min</b>' + (m.start < TODAY ? '<span class="sub">Gjennomført</span>' : '<button type="button" class="btn s d" data-a="delmeet" data-v="' + m.id + '">Avlys</button>') + '</div><div class="sub">' + esc(m.with || '') + (m.topic ? ' · ' + esc(m.topic) : '') + '</div></li>'; }).join('') + '</ul>' : '<p class="empty">Ingen møter.</p>') + '</div>' +
        '<div class="card"><form novalidate class="card-b form" data-form="book" style="padding-top:14px"><input type="hidden" name="company" value="' + c.id + '"><div class="f2"><div class="f"><label for="bk-d">Dato</label><input id="bk-d" type="date" name="date" value="' + addDays(TODAY_DAY, 3) + '" min="' + TODAY_DAY + '" required></div><div class="f"><label for="bk-t">Tid</label><input id="bk-t" type="time" name="time" value="10:00" min="08:00" max="16:00" step="900" required></div></div>' +
        '<div class="f2"><div class="f"><label for="bk-w">Med</label><input id="bk-w" name="with" value="' + esc(c.contact + ', ' + c.role.toLowerCase()) + '"></div><div class="f"><label for="bk-u">Varighet</label><select id="bk-u" name="dur"><option value="30">30 min</option><option value="45" selected>45 min</option><option value="60">60 min</option></select></div></div>' +
        '<div class="f"><label for="bk-tp">Tema</label><input id="bk-tp" name="topic" placeholder="Hva skal møtet handle om?"></div><p class="err" data-err hidden></p><div><button class="btn p" type="submit">Book møte</button></div></form></div>';
    }
    if (UI.tab === 'oppgaver') {
      var ts = S.tasks.filter(function (t) { return t.company === c.id; });
      body = '<div class="card"><div class="card-h"><h3>Oppgaver</h3><span class="m num">' + ts.filter(function (t) { return !t.done; }).length + ' åpne</span></div>' + (ts.length ? ts.map(taskRow).join('') : '<p class="empty">Ingen oppgaver.</p>') + taskForm(c.id) + '</div>';
    }
    if (UI.tab === 'rediger') {
      body = '<div class="card"><form novalidate class="card-b form" data-form="edit" style="padding-top:14px"><input type="hidden" name="id" value="' + c.id + '">' + coFields(c) + '<p class="err" data-err hidden></p><div class="actions"><button class="btn p" type="submit">Lagre endringer</button></div></form></div>' +
        '<div class="card"><div class="card-b" style="padding-top:14px">' + (UI.confirmDel ? '<p style="margin:0 0 8px"><b>Slette ' + esc(c.name) + '?</b> All aktivitet, møter og oppgaver for bedriften slettes også.</p><div class="actions"><button type="button" class="btn d" data-a="delco-yes" data-v="' + c.id + '">Ja, slett</button><button type="button" class="btn" data-a="delco-no">Avbryt</button></div>' : '<button type="button" class="btn d" data-a="delco">Slett bedriften</button>') + '</div></div>';
    }
    return '<div class="drawer-bg" data-a="close"></div><aside class="drawer" role="dialog" aria-modal="true" aria-labelledby="dr-h"><div class="drawer-h"><div class="row"><div><h2 id="dr-h" tabindex="-1">' + esc(c.name) + '</h2><div class="sub">' + esc(c.sector) + ' · ' + esc(c.city) + ' · ' + c.size + ' ansatte · ' + esc(c.contact) + ', ' + esc(c.role.toLowerCase()) + '</div></div><button type="button" class="btn s" data-a="close" aria-label="Lukk">Lukk ✕</button></div>' +
      '<div class="tabs" role="tablist">' + tabs.map(function (t) { return '<button type="button" role="tab" data-a="tab" data-v="' + t[0] + '" aria-selected="' + (UI.tab === t[0]) + '">' + t[1] + '</button>'; }).join('') + '</div></div><div class="drawer-b">' + body + '</div></aside>';
  }
  function coFields(c) {
    c = c || {};
    return '<div class="f"><label for="cf-n">Bedrift</label><input id="cf-n" name="name" required value="' + esc(c.name || '') + '"></div>' +
      '<div class="f2"><div class="f"><label for="cf-s">Bransje</label><input id="cf-s" name="sector" required value="' + esc(c.sector || '') + '"></div><div class="f"><label for="cf-c">By</label><input id="cf-c" name="city" required value="' + esc(c.city || '') + '"></div></div>' +
      '<div class="f2"><div class="f"><label for="cf-p">Kontaktperson</label><input id="cf-p" name="contact" required value="' + esc(c.contact || '') + '"></div><div class="f"><label for="cf-r">Rolle</label><input id="cf-r" name="role" value="' + esc(c.role || '') + '"></div></div>' +
      '<div class="f2"><div class="f"><label for="cf-a">Ansatte</label><input id="cf-a" name="size" type="number" min="1" max="100000" value="' + esc(c.size || '') + '"></div><div class="f"><label for="cf-st">Fase</label><select id="cf-st" name="stage">' + STAGES.map(function (s) { return '<option value="' + s.id + '"' + ((c.stage || 'ny') === s.id ? ' selected' : '') + '>' + esc(s.label) + '</option>'; }).join('') + '</select></div></div>' +
      '<div class="f"><label for="cf-w">Venter på (hvis fasen er «Venter på dere»)</label><input id="cf-w" name="waitingFor" value="' + esc(c.waitingFor || '') + '" placeholder="For eksempel: prisgodkjenning"></div>';
  }
  function newCoDrawer() {
    return '<div class="drawer-bg" data-a="close"></div><aside class="drawer" role="dialog" aria-modal="true" aria-labelledby="dr-h"><div class="drawer-h"><div class="row"><h2 id="dr-h" tabindex="-1">Ny bedrift</h2><button type="button" class="btn s" data-a="close">Lukk ✕</button></div></div><div class="drawer-b"><div class="card"><form novalidate class="card-b form" data-form="newco" style="padding-top:14px">' + coFields(null) + '<p class="err" data-err hidden></p><div><button class="btn p" type="submit">Legg til bedrift</button></div></form></div></div></aside>';
  }
  var TYPE = { samtale: 'Samtale', forsok: 'Ringeforsøk', 'epost-ut': 'E-post sendt', 'epost-inn': 'E-post mottatt', notat: 'Notat', booking: 'Møte booket', overlevert: 'Overlevert', status: 'Statusendring' };

  /* ---------- Omvisning ---------- */
  var TOUR = [
    ['Velkommen til kundeportalen', 'Dette er en fungerende demo med fiktive bedrifter. Alt du gjør lagres bare i din nettleser, og du kan nullstille når som helst.'],
    ['Leder eller selger', 'Bytt rolle øverst til høyre. Lederen ser oversikt, det som venter og forslag. Selgeren ser dagens oppgaver og utkast.'],
    ['Prøv salgsløpet', 'Dra en bedrift til en ny fase under «Salgsløpet». Tall, grafer og forslag oppdateres med en gang.'],
    ['Logg, book og eksporter', 'Åpne en bedrift for å logge en samtale, booke et møte eller lage en oppgave. Du kan eksportere alt som CSV fra menyen.']
  ];
  function tour() {
    if (S.tourDone && !UI.tourOpen) return '';
    var i = UI.tour, t = TOUR[i];
    return '<div class="tour-bg"><div class="tour" role="dialog" aria-modal="true" aria-labelledby="tour-h"><div class="dots" aria-hidden="true">' + TOUR.map(function (_, k) { return '<i' + (k === i ? ' class="on"' : '') + '></i>'; }).join('') + '</div><h2 id="tour-h" tabindex="-1">' + esc(t[0]) + '</h2><p>' + esc(t[1]) + '</p><div class="row"><button type="button" class="btn" data-a="tour-skip">Hopp over</button><span class="actions" style="margin:0">' + (i ? '<button type="button" class="btn" data-a="tour-prev">Tilbake</button>' : '') + '<button type="button" class="btn p" data-a="tour-next">' + (i === TOUR.length - 1 ? 'Kom i gang' : 'Neste') + '</button></span></div></div></div>';
  }

  /* ---------- Rendering ---------- */
  var VIEWS = { oversikt: vOversikt, lop: vLop, bedrifter: vBedrifter, kalender: vKalender, oppgaver: vOppgaver, rapporter: vRapporter };
  function render(opts) {
    opts = opts || {};
    var a = document.activeElement, key = null;
    if (a && root.contains(a)) { key = a.id ? '#' + a.id : (a.dataset && a.dataset.a ? '[data-a="' + a.dataset.a + '"]' + (a.dataset.v != null ? '[data-v="' + a.dataset.v + '"]' : '') + (a.dataset.d ? '[data-d="' + a.dataset.d + '"]' : '') : null); }
    renderSide();
    main.innerHTML = VIEWS[UI.route]();
    layer.innerHTML = (UI.drawer || UI.newCo ? drawer() : '') + tour();
    bindDnD();
    if (opts.focus) { var f = root.querySelector(opts.focus); if (f) f.focus(); }
    else if (key) { try { var el = root.querySelector(key); if (el) el.focus(); } catch (e) { /* ugyldig selektor */ } }
    save();
  }

  /* ---------- Dra og slipp ---------- */
  function bindDnD() {
    root.querySelectorAll('.kc[draggable]').forEach(function (k) {
      k.addEventListener('dragstart', function (e) { e.dataTransfer.setData('text/plain', k.dataset.drag); e.dataTransfer.effectAllowed = 'move'; k.classList.add('drag'); });
      k.addEventListener('dragend', function () { k.classList.remove('drag'); });
    });
    root.querySelectorAll('.col').forEach(function (col) {
      col.addEventListener('dragover', function (e) { e.preventDefault(); col.classList.add('over'); });
      col.addEventListener('dragleave', function () { col.classList.remove('over'); });
      col.addEventListener('drop', function (e) { e.preventDefault(); col.classList.remove('over'); setStage(e.dataTransfer.getData('text/plain'), col.dataset.stage); });
    });
  }
  function setStage(cid, stage) {
    var c = co(cid); if (!c || !STAGE[stage] || c.stage === stage) return;
    var from = c.stage; c.stage = stage;
    if (stage !== 'venter') delete c.waitingFor;
    logStatus(cid, 'Fase endret fra «' + STAGE[from].label + '» til «' + STAGE[stage].label + '»');
    render();
    toast(c.name + ' er flyttet til «' + STAGE[stage].label + '».' + (stage === 'mote' && !nextMeeting(cid) ? ' Husk å booke møtet i kalenderen.' : ''));
  }

  /* ---------- CSV ---------- */
  function csv(kind) {
    var rows, sep = ';';
    if (kind === 'bedrifter') rows = [['Bedrift', 'Bransje', 'By', 'Ansatte', 'Kontakt', 'Rolle', 'Fase', 'Siste kontakt', 'Neste møte']].concat(S.companies.map(function (c) { var l = last(c.id), m = nextMeeting(c.id); return [c.name, c.sector, c.city, c.size, c.contact, c.role, STAGE[c.stage].label, l ? l.at.replace('T', ' ') : '', m ? m.start.replace('T', ' ') : '']; }));
    else rows = [['Tidspunkt', 'Bedrift', 'Type', 'Tekst', 'Tema', 'Varighet (min)', 'Av']].concat(S.activities.slice().sort(function (a, b) { return a.at < b.at ? -1 : 1; }).map(function (a) { return [a.at.replace('T', ' '), (co(a.company) || {}).name || '', TYPE[a.type] || a.type, a.text, (a.themes || []).map(function (t) { return THEME[t]; }).join(', '), a.dur || '', a.by || '']; }));
    var text = '﻿' + rows.map(function (r) { return r.map(function (v) { v = String(v == null ? '' : v); return /[";\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(sep); }).join('\r\n');
    var url = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
    var a = document.createElement('a'); a.href = url; a.download = 'salesas-demo-' + kind + '.csv'; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    toast('CSV-fil med ' + (rows.length - 1) + ' rader er laget.');
  }

  /* ---------- Søk ---------- */
  function search(q) {
    var box = root.querySelector('.pv3-results'); q = q.trim().toLowerCase();
    if (!q) { box.hidden = true; box.innerHTML = ''; return; }
    var hits = S.companies.filter(function (c) { return (c.name + ' ' + c.contact + ' ' + c.city + ' ' + c.sector).toLowerCase().indexOf(q) !== -1; }).slice(0, 8);
    box.innerHTML = hits.length ? hits.map(function (c) { return '<button type="button" data-a="open" data-v="' + c.id + '">' + esc(c.name) + '<small>' + esc(c.contact) + ' · ' + esc(c.city) + ' · ' + esc(STAGE[c.stage].label) + '</small></button>'; }).join('') : '<p class="empty">Ingen treff.</p>';
    box.hidden = false;
  }

  /* ---------- Hendelser ---------- */
  root.addEventListener('click', function (e) {
    var t = e.target.closest('[data-a]'); if (!t || !root.contains(t)) return;
    var a = t.dataset.a, v = t.dataset.v;
    if (a === 'search' || a === 'tdone' || a === 'setstage' || a === 'fq' || a === 'fstage' || a === 'fsector' || a === 'draft') return;
    if (t.tagName === 'A') e.preventDefault();
    switch (a) {
      case 'go': UI.route = v; UI.drawer = null; UI.newCo = false; UI.slot = null; render({ focus: '.pv3-main' }); break;
      case 'role': S.role = v; render(); toast(v === 'leder' ? 'Du ser portalen som leder hos oppdragsgiver.' : 'Du ser portalen som selger.'); break;
      case 'open': UI.drawer = v; UI.newCo = false; UI.tab = t.dataset.tab || 'oversikt'; UI.confirmDel = false; var r = root.querySelector('.pv3-results'); if (r) r.hidden = true; render({ focus: '#dr-h' }); break;
      case 'close': UI.drawer = null; UI.newCo = false; render({ focus: '.pv3-main' }); break;
      case 'tab': UI.tab = v; UI.confirmDel = false; render(); break;
      case 'newco': UI.newCo = true; UI.drawer = null; render({ focus: '#cf-n' }); break;
      case 'answer': var c1 = co(v); c1.stage = 'interessert'; logStatus(v, 'Oppdragsgiver har svart: ' + (c1.waitingFor || 'avklart')); delete c1.waitingFor; S.tasks.forEach(function (tk) { if (tk.company === v && tk.who === 'Dere') tk.done = true; }); render(); toast(c1.name + ' er markert som besvart. Selgeren kan gå videre.'); break;
      case 'decide': S.decisions[v] = t.dataset.d; render(); toast(t.dataset.d === 'ok' ? 'Forslaget er godkjent.' : t.dataset.d === 'disk' ? 'Satt opp til neste statusmøte.' : 'Forslaget er avvist og skjult.'); break;
      case 'undo': delete S.decisions[v]; render(); toast('Angret.'); break;
      case 'mktask': var c2 = co(v); S.tasks.push({ id: uid('t'), company: v, title: 'Følge opp ' + c2.name, due: addDays(TODAY_DAY, 1), who: 'Selger', done: false }); S.decisions[t.dataset.sid] = 'avvist'; render(); toast('Oppgave laget med frist ' + fDay(addDays(TODAY_DAY, 1)) + '.'); break;
      case 'sort': UI.sort = { k: v, d: UI.sort.k === v ? -UI.sort.d : 1 }; render(); break;
      case 'fclear': UI.q = ''; UI.fStage = ''; UI.fSector = ''; render(); break;
      case 'wk': UI.calWeek = v === '0' ? monday(TODAY) : addDays(UI.calWeek, 7 * +v); UI.slot = null; render(); break;
      case 'slot': UI.slot = v; render({ focus: '#bs-co' }); break;
      case 'slot-cancel': UI.slot = null; render(); break;
      case 'twho': UI.taskWho = v; render(); break;
      case 'delmeet': S.meetings = S.meetings.filter(function (m) { return m.id !== v; }); render(); toast('Møtet er avlyst.'); break;
      case 'draft-ok': S.draftOk[v] = true; render(); toast('Utkastet er godkjent. I demoen sendes ingenting.'); break;
      case 'draft-undo': delete S.draftOk[v]; render(); break;
      case 'delco': UI.confirmDel = true; render(); break;
      case 'delco-no': UI.confirmDel = false; render(); break;
      case 'delco-yes': var nm = co(v).name; S.companies = S.companies.filter(function (x) { return x.id !== v; }); S.activities = S.activities.filter(function (x) { return x.company !== v; }); S.meetings = S.meetings.filter(function (x) { return x.company !== v; }); S.tasks = S.tasks.filter(function (x) { return x.company !== v; }); UI.drawer = null; UI.confirmDel = false; render({ focus: '.pv3-main' }); toast(nm + ' er slettet.'); break;
      case 'csv': csv(v); break;
      case 'reset': UI.confirmReset = true; render({ focus: '[data-a="reset-yes"]' }); break;
      case 'reset-no': UI.confirmReset = false; render(); break;
      case 'reset-yes': S = fresh(); S.tourDone = true; UI.confirmReset = false; UI.drawer = null; UI.route = 'oversikt'; render(); toast('Demoen er nullstilt til eksempeldataene.'); break;
      case 'tour-open': UI.tourOpen = true; UI.tour = 0; render({ focus: '#tour-h' }); break;
      case 'tour-next': if (UI.tour < TOUR.length - 1) { UI.tour++; render({ focus: '#tour-h' }); } else { S.tourDone = true; UI.tourOpen = false; render(); } break;
      case 'tour-prev': UI.tour = Math.max(0, UI.tour - 1); render({ focus: '#tour-h' }); break;
      case 'tour-skip': S.tourDone = true; UI.tourOpen = false; render(); break;
    }
  });
  root.addEventListener('change', function (e) {
    var t = e.target, a = t.dataset.a;
    if (a === 'tdone') { var tk = S.tasks.filter(function (x) { return x.id === t.dataset.v; })[0]; if (tk) { tk.done = t.checked; render(); toast(t.checked ? 'Oppgaven er fullført.' : 'Oppgaven er åpnet igjen.'); } }
    if (a === 'setstage') setStage(t.dataset.v, t.value);
    if (a === 'fstage') { UI.fStage = t.value; render(); }
    if (a === 'fsector') { UI.fSector = t.value; render(); }
  });
  root.addEventListener('input', function (e) {
    var t = e.target, a = t.dataset.a;
    if (a === 'search') search(t.value);
    if (a === 'fq') { UI.q = t.value; var pos = t.selectionStart; render(); var f = root.querySelector('#pv3-f-q'); if (f) { f.focus(); f.setSelectionRange(pos, pos); } }
    if (a === 'draft') { S.drafts[t.dataset.v] = t.value; delete S.draftOk[t.dataset.v]; save(); }
  });
  root.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') {
      if (!root.querySelector('.pv3-results').hidden) { root.querySelector('.pv3-results').hidden = true; return; }
      if (UI.drawer || UI.newCo) { UI.drawer = null; UI.newCo = false; render({ focus: '.pv3-main' }); }
    }
  });
  root.addEventListener('submit', function (e) {
    e.preventDefault();
    var f = e.target, kind = f.dataset.form, fd = new FormData(f), err = f.querySelector('[data-err]');
    function fail(msg) { if (err) { err.textContent = msg; err.hidden = false; } }
    function val(n) { return String(fd.get(n) || '').trim(); }
    if (kind === 'log') {
      var type = val('type'), text = val('text');
      if ((type === 'samtale' || type === 'notat' || type === 'epost-inn') && !text) return fail('Skriv kort hva som ble sagt.');
      S.activities.push({ id: uid('a'), company: val('company'), type: type, at: TODAY, text: text || (type === 'forsok' ? 'Ringte, ikke svar.' : ''), themes: fd.getAll('themes'), dur: val('dur') ? +val('dur') : null, by: S.seller, quote: type === 'samtale' || type === 'epost-inn' });
      var c = co(val('company')); if (c && c.stage === 'ny' && type !== 'notat') { c.stage = 'kontaktet'; logStatus(c.id, 'Fase endret fra «Ikke kontaktet» til «Kontaktet»'); }
      render({ focus: '#lg-type' }); toast(TYPE[type] + ' er logget. Tall og rapporter er oppdatert.');
    }
    if (kind === 'book' || kind === 'book-slot') {
      var start = kind === 'book' ? val('date') + 'T' + val('time') : UI.slot;
      if (!start || start.length < 16) return fail('Velg dato og tid.');
      if (start < TODAY) return fail('Velg et tidspunkt fram i tid.');
      var hr = D(start).getHours(); if (hr < 8 || hr > 16) return fail('Velg et tidspunkt mellom 08:00 og 16:00.');
      var cid = val('company'), cc = co(cid);
      var clash = S.meetings.filter(function (m) { return m.start === start; })[0];
      if (clash) return fail('Det er allerede et møte ' + fDT(start) + '.');
      S.meetings.push({ id: uid('m'), company: cid, start: start, dur: +val('dur') || 45, with: val('with') || (cc.contact + ', ' + cc.role.toLowerCase()), topic: val('topic') });
      S.activities.push({ id: uid('a'), company: cid, type: 'booking', at: TODAY, text: 'Møte booket ' + fDT(start), themes: [], by: S.seller });
      if (cc.stage !== 'mote' && cc.stage !== 'overlevert') { logStatus(cid, 'Fase endret fra «' + STAGE[cc.stage].label + '» til «Møte booket»'); cc.stage = 'mote'; }
      UI.slot = null; render(); toast('Møte booket med ' + cc.name + ' ' + fDT(start) + '.');
    }
    if (kind === 'task') {
      if (!val('title')) return fail('Skriv hva som skal gjøres.');
      if (!val('due')) return fail('Velg en frist.');
      S.tasks.push({ id: uid('t'), company: val('company') || null, title: val('title'), due: val('due'), who: val('who') || 'Selger', done: false });
      render(); toast('Oppgaven er lagt til.');
    }
    if (kind === 'newco' || kind === 'edit') {
      if (!val('name') || !val('sector') || !val('city') || !val('contact')) return fail('Fyll ut bedrift, bransje, by og kontaktperson.');
      var dup = S.companies.filter(function (x) { return x.name.toLowerCase() === val('name').toLowerCase() && x.id !== val('id'); })[0];
      if (dup) return fail('Det finnes allerede en bedrift med dette navnet.');
      var data = { name: val('name'), sector: val('sector'), city: val('city'), contact: val('contact'), role: val('role') || 'Kontaktperson', size: Math.max(1, +val('size') || 1), stage: val('stage') || 'ny' };
      if (data.stage === 'venter') data.waitingFor = val('waitingFor') || 'Svar fra oppdragsgiver';
      if (kind === 'newco') { data.id = uid('c'); S.companies.push(data); logStatus(data.id, 'Bedriften er lagt til'); UI.newCo = false; UI.drawer = data.id; UI.tab = 'oversikt'; render({ focus: '#dr-h' }); toast(data.name + ' er lagt til.'); }
      else { var ce = co(val('id')), old = ce.stage; for (var k in data) ce[k] = data[k]; if (data.stage !== 'venter') delete ce.waitingFor; if (old !== data.stage) logStatus(ce.id, 'Fase endret fra «' + STAGE[old].label + '» til «' + STAGE[data.stage].label + '»'); render(); toast('Endringene er lagret.'); }
    }
  });

  if (!S.tourDone) UI.tour = 0;
  render();
  window.SalesasPortal = { state: function () { return S; }, ui: UI, render: render, reset: function () { S = fresh(); render(); } };
})();
