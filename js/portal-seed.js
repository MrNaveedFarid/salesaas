/* EKSEMPELDATA for kundeportalen v3. Alle bedrifter og personer er fiktive.
   De tre første sitatene (Kvamme, Solli, Tverrlinje) er de opprinnelige casenotatene, ordrett.
   Demo-dato: fredag 13. november 2026. */
(function () {
  'use strict';

  var THEMES = [
    { id: 'ventetid', label: 'Treg hjelp fra dagens leverandør' },
    { id: 'innhold', label: 'Vil se hva som inngår' },
    { id: 'selv', label: 'Løser mye selv i dag' },
    { id: 'binding', label: 'Bindingstid og vilkår' },
    { id: 'pris', label: 'Pris per bruker' },
    { id: 'personvern', label: 'Personvern og data' }
  ];

  var STAGES = [
    { id: 'ny', label: 'Ikke kontaktet', tone: 'faint' },
    { id: 'kontaktet', label: 'Kontaktet', tone: 'muted' },
    { id: 'interessert', label: 'Interessert', tone: 'ink' },
    { id: 'venter', label: 'Venter på dere', tone: 'attn' },
    { id: 'mote', label: 'Møte booket', tone: 'accent' },
    { id: 'overlevert', label: 'Overlevert', tone: 'ok' },
    { id: 'ikke', label: 'Ikke nå', tone: 'faint' }
  ];

  var companies = [
    { id: 'kvamme', name: 'Advokatfirmaet Kvamme', sector: 'Juridiske tjenester', city: 'Bergen', size: 24, contact: 'Hanne Kvamme', role: 'Daglig leder', stage: 'venter', waitingFor: 'Prisindikasjon for 25 brukere' },
    { id: 'solli', name: 'Solli Eiendomsforvaltning', sector: 'Eiendomsforvaltning', city: 'Oslo', size: 40, contact: 'Thomas Aas', role: 'Driftssjef', stage: 'interessert' },
    { id: 'tverr', name: 'Tverrlinje Rådgivning', sector: 'Rådgivning', city: 'Trondheim', size: 12, contact: 'Marte Lie', role: 'Partner', stage: 'kontaktet' },
    { id: 'aurora', name: 'Aurora Arkitekter', sector: 'Arkitektur', city: 'Oslo', size: 30, contact: 'Jonas Berg', role: 'Kontorsjef', stage: 'mote' },
    { id: 'nordhagen', name: 'Nordhagen Regnskap', sector: 'Regnskap', city: 'Drammen', size: 18, contact: 'Ole Nordhagen', role: 'Daglig leder', stage: 'mote' },
    { id: 'fyr', name: 'Fyrlykta Tannklinikk', sector: 'Helse', city: 'Stavanger', size: 15, contact: 'Sara Nilsen', role: 'Klinikksjef', stage: 'mote' },
    { id: 'havbris', name: 'Havbris Logistikk', sector: 'Logistikk', city: 'Ålesund', size: 55, contact: 'Kari Øien', role: 'Økonomisjef', stage: 'mote' },
    { id: 'sentrum', name: 'Sentrumslegene', sector: 'Helse', city: 'Tromsø', size: 9, contact: 'Ingrid Hansen', role: 'Daglig leder', stage: 'venter', waitingFor: 'Hvordan behandles pasientdata?' },
    { id: 'tinde', name: 'Tinde Revisjon', sector: 'Revisjon', city: 'Bergen', size: 28, contact: 'Nina Solheim', role: 'Partner', stage: 'interessert' },
    { id: 'kobber', name: 'Kobber Design', sector: 'Design', city: 'Oslo', size: 8, contact: 'Emil Strand', role: 'Partner', stage: 'interessert' },
    { id: 'bolgen', name: 'Bølgen Barnehager', sector: 'Barnehager', city: 'Sandnes', size: 60, contact: 'Anne Vik', role: 'Styrer', stage: 'interessert' },
    { id: 'elv', name: 'Elvebredden Kontorfellesskap', sector: 'Kontorfellesskap', city: 'Fredrikstad', size: 25, contact: 'Gunn Rud', role: 'Daglig leder', stage: 'interessert' },
    { id: 'fjell', name: 'Fjellvang Hotell', sector: 'Reiseliv', city: 'Lillehammer', size: 45, contact: 'Morten Dahl', role: 'Driftsdirektør', stage: 'kontaktet' },
    { id: 'stien', name: 'Stien Fysioterapi', sector: 'Helse', city: 'Gjøvik', size: 7, contact: 'Mari Haugen', role: 'Daglig leder', stage: 'kontaktet' },
    { id: 'lunde', name: 'Lunde Bygg', sector: 'Bygg', city: 'Kristiansand', size: 70, contact: 'Per Lunde', role: 'Daglig leder', stage: 'ikke' },
    { id: 'vidde', name: 'Vidde Reiser', sector: 'Reiseliv', city: 'Bodø', size: 22, contact: 'Lise Moen', role: 'Daglig leder', stage: 'ikke' },
    { id: 'polar', name: 'Polarlys Sjømat', sector: 'Sjømat', city: 'Tromsø', size: 80, contact: 'Kjetil Mo', role: 'IT-ansvarlig', stage: 'ikke' },
    { id: 'mollen', name: 'Møllen Maskin', sector: 'Industri', city: 'Hamar', size: 35, contact: 'Rune Bakken', role: 'Økonomisjef', stage: 'ny' },
    { id: 'granli', name: 'Granli Bilverksted', sector: 'Bilbransjen', city: 'Moss', size: 16, contact: 'Even Granli', role: 'Daglig leder', stage: 'overlevert' },
    { id: 'strand', name: 'Strandkanten Hotell', sector: 'Reiseliv', city: 'Kristiansund', size: 38, contact: 'Hege Lund', role: 'Hotellsjef', stage: 'overlevert' }
  ];

  /* Aktiviteter med sitat (kundens ord) */
  var A = [];
  function act(company, type, at, text, themes, dur, extra) {
    var o = { company: company, type: type, at: at, text: text || '', themes: themes || [], dur: dur || null, by: 'Ida Rønning' };
    if (extra) for (var k in extra) o[k] = extra[k];
    A.push(o);
  }
  act('kvamme', 'samtale', '2026-11-11T09:10', 'Vi har en IT-leverandør i dag, men det tar ofte lang tid å få hjelp. Vi vil se hva en annen avtale kan innebære.', ['ventetid'], 7, { quote: true });
  act('kvamme', 'epost-inn', '2026-11-11T15:20', 'Kan dere sende en prisindikasjon for 25 brukere?', ['pris'], null, { quote: true });
  act('solli', 'samtale', '2026-11-12T14:32', 'IT-avtalen vår skal vurderes neste kvartal. Vi vil ha en oversikt over hva som inngår før vi bestemmer oss for et møte.', ['innhold'], 6, { quote: true });
  act('tverr', 'samtale', '2026-11-06T15:47', 'Vi løser mye selv i dag. Send kort informasjon, men vi har ikke bestemt at vi skal bytte.', ['selv'], 4, { quote: true });
  act('tverr', 'epost-ut', '2026-11-06T16:30', 'Kort informasjon om IT-drift og brukerstøtte sendt.', [], null);
  act('aurora', 'samtale', '2026-11-09T10:05', 'Vi har store filer og treg deling. Vil gjerne høre hva dere anbefaler.', ['ventetid'], 9, { quote: true });
  act('aurora', 'booking', '2026-11-09T10:15', 'Møte booket tors. 19. nov 09:30', [], null);
  act('nordhagen', 'samtale', '2026-11-06T11:20', 'Vi har en person som gjør IT ved siden av regnskap. Det blir for mye.', ['selv'], 8, { quote: true });
  act('nordhagen', 'booking', '2026-11-06T11:30', 'Møte booket fre. 20. nov 10:00', [], null);
  act('fyr', 'samtale', '2026-11-10T08:45', 'Journalsystemet er kritisk. Vi trenger noen som svarer raskt når det stopper.', ['ventetid'], 6, { quote: true });
  act('fyr', 'booking', '2026-11-10T08:55', 'Møte booket tirs. 24. nov 13:00', [], null);
  act('havbris', 'samtale', '2026-11-13T13:10', 'Avtalen vår går ut i februar. Vi ser på alternativer nå.', ['ventetid', 'binding'], 11, { quote: true });
  act('havbris', 'booking', '2026-11-13T13:25', 'Møte booket tors. 26. nov 14:00', [], null);
  act('sentrum', 'samtale', '2026-11-12T12:15', 'Hvordan håndterer dere pasientdata? Det må vi vite før noe annet.', ['personvern'], 5, { quote: true });
  act('tinde', 'samtale', '2026-11-10T14:00', 'Bindingstid er det første jeg vil vite.', ['binding'], 5, { quote: true });
  act('kobber', 'samtale', '2026-11-11T10:30', 'Vi er bare åtte, er vi for små for dere?', ['pris'], 4, { quote: true });
  act('bolgen', 'samtale', '2026-11-12T09:40', 'Vi har mange enheter og ingen felles oppsett. Hvor begynner man?', ['innhold'], 8, { quote: true });
  act('elv', 'samtale', '2026-11-09T13:25', 'Vi deler alt med tre andre firma. Hvem eier avtalen da?', ['binding'], 6, { quote: true });
  act('fjell', 'samtale', '2026-11-10T11:00', 'Send noe skriftlig, så ser jeg på det etter sesongstart.', ['innhold'], 3, { quote: true });
  act('stien', 'epost-inn', '2026-11-09T16:05', 'Hva koster det per bruker? Vi er sju.', ['pris'], null, { quote: true });
  act('lunde', 'samtale', '2026-11-04T09:15', 'Vi har nettopp signert ny avtale. Ta kontakt om et år.', ['binding'], 2, { quote: true });
  act('vidde', 'samtale', '2026-11-05T14:40', 'Vi har intern IT-person. Ikke aktuelt nå.', ['selv'], 2, { quote: true });
  act('polar', 'samtale', '2026-11-03T10:20', 'Vi har egen IT-avdeling.', ['selv'], 3, { quote: true });
  act('granli', 'samtale', '2026-10-21T10:00', 'Datamaskinene på verkstedet går ned flere ganger i uka. Vi trenger hjelp raskt.', ['ventetid'], 10, { quote: true });
  act('granli', 'booking', '2026-10-21T10:12', 'Møte booket tirs. 27. okt 10:00', [], null);
  act('granli', 'overlevert', '2026-10-27T12:00', 'Møte gjennomført og overlevert til oppdragsgiver med brief.', [], null);
  act('strand', 'samtale', '2026-10-29T13:40', 'Resepsjonen kan ikke vente på hjelp når systemet stopper en fredag kveld.', ['ventetid'], 9, { quote: true });
  act('strand', 'booking', '2026-10-29T13:52', 'Møte booket tors. 5. nov 11:00', [], null);
  act('strand', 'overlevert', '2026-11-05T13:00', 'Møte gjennomført og overlevert til oppdragsgiver med brief.', [], null);

  /* Kortere samtaler og ringeforsøk for å gi realistisk ukevolum (uke 42–46). Deterministisk. */
  var weeks = [
    { mon: '2026-10-12', calls: 4, tries: 9 },
    { mon: '2026-10-19', calls: 7, tries: 14 },
    { mon: '2026-10-26', calls: 11, tries: 19 },
    { mon: '2026-11-02', calls: 13, tries: 22 },
    { mon: '2026-11-09', calls: 12, tries: 24 }
  ];
  var pool = ['tverr', 'solli', 'tinde', 'kobber', 'bolgen', 'elv', 'fjell', 'stien', 'lunde', 'vidde', 'polar', 'kvamme', 'havbris', 'aurora', 'nordhagen', 'fyr', 'sentrum'];
  var shortTexts = [
    ['Ba om å bli ringt opp igjen neste uke.', []],
    ['Henviste til daglig leder. Ny samtale avtalt.', []],
    ['Fornøyd med dagens leverandør, men vil høre om responstid.', ['ventetid']],
    ['Spurte hva som inngår i brukerstøtten.', ['innhold']],
    ['Har en egen person på IT, men han slutter til våren.', ['selv']],
    ['Lurte på om det er bindingstid.', ['binding']],
    ['Vil ha pris per bruker før videre prat.', ['pris']],
    ['Opplever lang ventetid på hjelp i dag.', ['ventetid']],
    ['Ønsket oversikt over tjenesten på e-post.', ['innhold']]
  ];
  var seed = 7;
  function rnd() { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function addDays(iso, d) { var t = new Date(iso + 'T12:00'); t.setDate(t.getDate() + d); return t.getFullYear() + '-' + pad(t.getMonth() + 1) + '-' + pad(t.getDate()); }
  var existingCalls = {};
  A.forEach(function (a) { if (a.type === 'samtale') { var w = weeks.filter(function (x) { return a.at >= x.mon && a.at < addDays(x.mon, 7); })[0]; if (w) existingCalls[w.mon] = (existingCalls[w.mon] || 0) + 1; } });
  weeks.forEach(function (w) {
    var extraCalls = Math.max(0, w.calls - (existingCalls[w.mon] || 0));
    for (var i = 0; i < extraCalls; i++) {
      var day = Math.floor(rnd() * 5), h = 8 + Math.floor(rnd() * 8), m = Math.floor(rnd() * 12) * 5;
      var t = shortTexts[Math.floor(rnd() * shortTexts.length)];
      act(pool[Math.floor(rnd() * pool.length)], 'samtale', addDays(w.mon, day) + 'T' + pad(h) + ':' + pad(m), t[0], t[1], 2 + Math.floor(rnd() * 6));
    }
    for (var j = 0; j < w.tries; j++) {
      var d2 = Math.floor(rnd() * 5), h2 = 8 + Math.floor(rnd() * 8), m2 = Math.floor(rnd() * 12) * 5;
      act(pool[Math.floor(rnd() * pool.length)], 'forsok', addDays(w.mon, d2) + 'T' + pad(h2) + ':' + pad(m2), 'Ringte, ikke svar.', [], null);
    }
  });

  var meetings = [
    { company: 'granli', start: '2026-10-27T10:00', dur: 45, with: 'Even Granli, daglig leder', topic: 'Ustabile maskiner på verkstedet' },
    { company: 'strand', start: '2026-11-05T11:00', dur: 45, with: 'Hege Lund, hotellsjef', topic: 'Hjelp utenfor kontortid' },
    { company: 'aurora', start: '2026-11-19T09:30', dur: 45, with: 'Jonas Berg, kontorsjef', topic: 'Treg fildeling, store filer' },
    { company: 'nordhagen', start: '2026-11-20T10:00', dur: 45, with: 'Ole Nordhagen, daglig leder', topic: 'IT ved siden av regnskap' },
    { company: 'fyr', start: '2026-11-24T13:00', dur: 45, with: 'Sara Nilsen, klinikksjef', topic: 'Rask hjelp når journalsystemet stopper' },
    { company: 'havbris', start: '2026-11-26T14:00', dur: 60, with: 'Kari Øien, økonomisjef', topic: 'Avtale går ut i februar' }
  ];

  var tasks = [
    { company: 'kvamme', title: 'Godkjenne prisindikasjon for 25 brukere', due: '2026-11-13', who: 'Dere', done: false },
    { company: 'sentrum', title: 'Fagansvarlig svarer om behandling av pasientdata', due: '2026-11-16', who: 'Dere', done: false },
    { company: 'solli', title: 'Sende kort tjenesteoversikt', due: '2026-11-13', who: 'Selger', done: true },
    { company: 'solli', title: 'Spørre hva oversikten bør dekke', due: '2026-11-19', who: 'Selger', done: false },
    { company: 'tverr', title: 'Følge opp: hva vil de vite om ekstern IT?', due: '2026-11-16', who: 'Selger', done: false },
    { company: 'tinde', title: 'Få standardsvar om bindingstid', due: '2026-11-16', who: 'Dere', done: false },
    { company: 'kobber', title: 'Sjekke minste avtalestørrelse', due: '2026-11-12', who: 'Selger', done: false },
    { company: 'aurora', title: 'Skrive møtebrief til oppdragsgiver', due: '2026-11-18', who: 'Selger', done: false },
    { company: 'nordhagen', title: 'Skrive møtebrief til oppdragsgiver', due: '2026-11-19', who: 'Selger', done: false },
    { company: 'fyr', title: 'Avklare hvem hos oppdragsgiver som tar møtet', due: '2026-11-20', who: 'Dere', done: false },
    { company: 'mollen', title: 'Første samtale', due: '2026-11-16', who: 'Selger', done: false }
  ];

  var drafts = {
    kvamme: 'Hei Hanne,\n\ntakk for samtalen onsdag. Jeg har bedt om en prisindikasjon for 25 brukere og kommer tilbake så snart den er godkjent.\n\nFor å gjøre den mest mulig treffende: hvilke typer henvendelser er det som tar lengst tid i dag?\n\nVennlig hilsen\nIda Rønning',
    solli: 'Hei Thomas,\n\ntakk for praten torsdag. Som avtalt sender jeg en kort oversikt over hva IT-drift og brukerstøtte omfatter.\n\nEr det noe dere vil at oversikten skal dekke spesielt, før dere vurderer avtalen neste kvartal?\n\nVennlig hilsen\nIda Rønning'
  };

  window.PORTAL_SEED = {
    version: 3,
    today: '2026-11-13T15:30',
    client: 'IT-selskapet',
    assignment: 'Nye bedriftskunder til IT-drift og brukerstøtte',
    seller: 'Ida Rønning',
    start: '2026-10-12',
    themes: THEMES,
    stages: STAGES,
    companies: companies,
    activities: A,
    meetings: meetings,
    tasks: tasks,
    drafts: drafts
  };
})();
