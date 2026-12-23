/* Il gioco a schermo: caricamento, menu, incontro, barre, annunci e suoni. Le regole stanno in js/motore, il disegno in js/grafica. */
(function () {
'use strict';
const PF = globalThis.PF, $ = q => document.querySelector(q), TITOLI = Object.fromEntries(PF.roster.CHARS.map(c => [c.id, c])), CASI = { facile: 'Facile', normale: 'Normale', difficile: 'Difficile' };
const G = PF.gioco = { stato: 'carica', ora: 0, inc: null, cpu: [null, null], lento: 0, opzioni: { difficolta: 'normale', musica: true, voci: true }, misure: [] };
try { Object.assign(G.opzioni, JSON.parse(localStorage.getItem('pft2') || '{}')); } catch (_) { /* senza memoria si gioca lo stesso */ }
const salva = () => { try { localStorage.setItem('pft2', JSON.stringify(G.opzioni)); } catch (_) { /* idem */ } };
const A = PF.audio, suono = (...nomi) => { for (const n of nomi) A.effetto(n); }, aCaso = l => l[Math.floor(Math.random() * l.length)];
/* un suono che viene dal punto dell'arena in cui succede */
const da = (x, ...nomi) => { const lato = (x - G.scena.C.x) / 4; for (const n of nomi) A.effetto(n, { lato }); };
const grida = (f, k, probabile = 1) => Math.random() < probabile && A.voce(f.indice, f.id, k, { lato: (f.x - G.scena.C.x) / 5 });
const volumi = () => A.volumi({ musica: G.opzioni.musica ? 0.7 : 0, voci: G.opzioni.voci ? 1 : 0 });
const AUDIO = [['tutto', true, true], ['senza musica', false, true], ['senza voci', true, false], ['solo effetti', false, false]], qualeAudio = () => AUDIO.findIndex(a => a[1] === G.opzioni.musica && a[2] === G.opzioni.voci);

/* ---------------- avvio ---------------- */
async function avvia() {
  PF.tasti.avvia(); schermoTattile(); await new Promise(r => setTimeout(r, 30)); await Promise.all(['passante1', 'passante2', 'passante3', 'passante4'].map(PF.apriModello));
  const S = G.scena = new PF.Scena($('#tela')); S.arena.pubblico(); G.modelli = {};
  /* la scheda grafica persa e ritrovata: Three.js rimette a posto il suo, i luoghi e le faccine nelle barre tocca a noi */
  $('#tela').addEventListener('webglcontextrestored', () => { S.arena.rifai(); if (G.inc) barre(); });
  const misura = () => { const r = $('#schermo').getBoundingClientRect(); S.misura(r.width, r.height, Math.min(1.5, devicePixelRatio || 1) * S.qualita); }; addEventListener('resize', misura); G.misura = misura; misura();
  await Promise.all(['porzione', 'tramontoscuro'].map(carica)); titolo(); A.prepara(); addEventListener('keydown', tasto); for (const t of ['pointerdown', 'pointerup', 'click']) addEventListener(t, () => { A.avvia(); volumi(); musica(); });
  $('#carica').classList.add('via'); requestAnimationFrame(giro);
}
/* Un lottatore si carica la prima volta che serve: modello, arma e ritratto. Poi resta pronto */
const IDS = PF.roster.selectable().map(c => c.id).filter(id => PF.lottatori[id]), inArrivo = {}, RITRATTI = {};
const script = src => new Promise((si, no) => { const s = document.createElement('script'); s.src = src; s.onload = si; s.onerror = () => no(Error('Manca ' + src)); document.head.append(s); });
function carica(id) {
  return inArrivo[id] || (inArrivo[id] = (async () => { if (!(PF.modelli || {})[id]) await script(`modelli/${id}.js`); await PF.apriModello(id); const S = G.scena, m = new PF.Modello(id, { iride: PF.pizzaioli.PIZZAIOLI[id].iride }); PF.pizzaioli.arma(m, id); S.strato(m.gruppo); S.strato(m.gonna.maglia); m.gruppo.visible = m.gonna.maglia.visible = false; S.fondo.add(m.gruppo, m.gonna.maglia); G.modelli[id] = m; })().catch(e => { delete inArrivo[id]; throw e; }));
}
for (const id of [...IDS, PF.roster.boss().id]) { const i = RITRATTI[id] = new Image(); i.src = `ritratti/${id}.webp`; }
function mostra(...ids) { for (const id in G.modelli) { const m = G.modelli[id]; m.gruppo.visible = m.gonna.maglia.visible = ids.includes(id); } }
function prepara(a, b, opz = {}) {
  mostra(a, b);
  G.inc = new PF.Incontro({ a, b, seme: (Date.now() ^ (Math.random() * 1e9)) >>> 0, ...opz }); G.attori = G.inc.L.map(f => new PF.Animatore(f, G.modelli[f.id])); G.scena.effetti.pulisci(); G.lento = 0; G.scena.mFine.uniforms.grigio.value = 0;
}
/* Il cartello col nome del posto: copre anche il momento in cui il luogo si costruisce */
function sipario(poi) {
  const d = $('#sipario'), att = G.attesa = {}; d.querySelector('b').textContent = PF.luoghi[G.dove].dati.nome; d.classList.add('giu'); setTimeout(() => { if (G.attesa !== att) { d.classList.remove('giu'); return; } G.attesa = null; try { poi(); } catch (e) { console.error(e); setTimeout(() => { titolo(); nota('Qualcosa è andato storto: riprova'); }); } requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(() => d.classList.remove('giu'), 420))); }, 260);
}
/* Dove si combatte: contro la CPU in casa dell'avversario, altrimenti in casa di uno dei due. La rivincita resta dov'era */
function luogo(a, b, cpu, resta) { const case_ = [a, b].map(id => PF.CASA[id]), umani = cpu.filter(c => !c).length; if (!(resta && case_.includes(G.dove))) G.dove = umani === 1 ? case_[cpu.indexOf(1)] : aCaso(case_); }
/* Ritratto di un lottatore già caricato, rivolto a destra: serve a strumenti/ritratti.mjs, che li salva in ritratti/ */
G.ritrai = (id, lato = 320) => {
  const S = G.scena, c = S.cam; S.arena.vai('mergellina'); prepara(id, id === 'porzione' ? 'tramontoscuro' : 'porzione'); mostra(id); const f = G.inc.L[0]; f.vai('fermo'); f.x = 0; G.inc.L[1].x = 3; for (let i = 0; i < 40; i++) G.attori[0].passo(0);
  c.fov = 30; c.position.set(0.74, 1.66, 0.7); c.lookAt(0.05, 1.63, 0); c.updateProjectionMatrix(); c.updateMatrixWorld(); S.disegna(0); const k = document.createElement('canvas'); k.width = k.height = lato; const l = S.H * 0.98; k.getContext('2d').drawImage(S.R.domElement, (S.W - l) / 2, (S.H - l) / 2, l, l, 0, 0, lato, lato); return k;
};

G.salvaRitratti = async () => { G.fermo = true; for (const id of [...IDS, PF.roster.boss().id]) { await carica(id); const b = await new Promise(r => G.ritrai(id).toBlob(r, 'image/webp', 0.86)); await fetch('http://127.0.0.1:8139/' + id, { method: 'POST', body: b }); } await fetch('http://127.0.0.1:8139/fine', { method: 'POST' }).catch(() => {}); G.fermo = false; titolo(); return 'fatto'; };

/* ---------------- telefono ---------------- */
function schermoTattile() {
  PF.tocco.avvia({ cambia: () => { if (G.stato === 'titolo' && G.scena && !G.scelta && !G.torneo && document.querySelector('#menu .logo')) titolo(); }, pausa: () => pausa() });
  /* un tocco sul gioco manda avanti presentazioni e battute, come Invio */
  $('#schermo').addEventListener('pointerup', e => { if (e.pointerType !== 'touch' || G.attesa) return; if (G.stato === 'sfida' && G.sfida && G.sfida.fase !== 'scelta') G.invio = 1; }); $('#tocco').addEventListener('pointerdown', () => { if (G.stato === 'lotta' && G.inc.fase === 'intro') G.inc.tf = 999; });
  document.addEventListener('visibilitychange', () => { if (document.hidden && PF.tocco.attivo && (G.stato === 'lotta' || G.stato === 'sfida') && !G.attesa) pausa(); });
}
const inVerticale = () => PF.tocco.attivo && innerHeight > innerWidth;
/* a schermo intero si chiede anche l'orizzontale; dove non si può (iPhone) la voce non compare */
function schermoIntero() { if (document.fullscreenElement) { document.exitFullscreen(); return; } document.body.requestFullscreen().then(() => screen.orientation && screen.orientation.lock && PF.tocco.attivo && screen.orientation.lock('landscape')).catch(() => {}); }

/* ---------------- menu ---------------- */
let voci = [], scelta = 0;
function menu(html, elenco, centro, inizio = 0) { const m = $('#menu'); m.hidden = false; m.className = centro ? 'centro' : ''; m.innerHTML = html + '<div class="voci"></div>'; voci = elenco; scelta = inizio; const d = m.querySelector('.voci'); elenco.forEach(([t, f], i) => { const b = document.createElement('button'); b.innerHTML = t; b.onclick = () => { scelta = i; suono('conferma'); f(); }; b.onpointerenter = () => { scelta = i; segna(); }; d.append(b); }); segna(); }
const segna = () => document.querySelectorAll('.voci button').forEach((b, i) => b.classList.toggle('su', i === scelta));
const LOGO = '<div class="logo">PIZZA<br>FIGHTER<br><em>TURBO</em></div>';
function titolo(dove) {
  G.stato = 'titolo'; G.sfida = null; G.scelta = null; G.attesa = null; G.torneo = null; G.livello = null; $('#sfida').hidden = true; $('#hud').hidden = true; $('#battuta').hidden = true; $('#annuncio').innerHTML = ''; G.scena.arena.vai('mergellina'); prepara('porzione', 'tramontoscuro'); for (const f of G.inc.L) { f.vai('fermo'); f.x = f.indice ? 1.35 : 0.1; } musica();
  menu(LOGO, [[G.salvato ? `Torneo: <i>riprendi con ${TITOLI[G.salvato.io].name}</i>` : 'Torneo', () => G.salvato ? riprendiTorneo() : scegli([0, 1], true)], ['Un giocatore', () => scegli([0, 1])], ...(PF.tocco.attivo ? [] : [['Due giocatori', () => scegli([0, 0])]]), ['Guarda CPU contro CPU', () => { const l = mischia(IDS); sfida(l[0], l[1], [1, 1]); }], [`Difficoltà: <i>${CASI[G.opzioni.difficolta]}</i>`, () => { const k = Object.keys(CASI); G.opzioni.difficolta = k[(k.indexOf(G.opzioni.difficolta) + 1) % 3]; salva(); titolo('Difficoltà'); }], [`Audio: <i>${AUDIO[qualeAudio()][0]}</i>`, () => { const a = AUDIO[(qualeAudio() + 1) % 4]; G.opzioni.musica = a[1]; G.opzioni.voci = a[2]; salva(); volumi(); titolo('Audio'); }], ['Comandi', () => comandi(() => titolo('Comandi'))], ...(PF.tocco.attivo && document.fullscreenEnabled ? [['Schermo intero', schermoIntero]] : [])], false); if (dove) { scelta = Math.max(0, voci.findIndex(v => v[0].startsWith(dove))); segna(); }
}
const mischia = l => { const v = [...l]; for (let i = v.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [v[i], v[j]] = [v[j], v[i]]; } return v; };
/* Scelta dei lottatori: prima il proprio, poi l'avversario. Il modello vero si vede dietro la griglia */
const CELLE = [...IDS, 'caso'];
function scegli(cpu, torneo = false) {
  const m = $('#menu'), due = !cpu[1]; G.scelta = { cpu, torneo, presi: [], su: 0, vede: [null, null] }; m.hidden = false; m.className = 'scelta'; m.innerHTML = '<h2></h2><div class="scheda sin"></div><div class="scheda des"></div><div class="griglia"></div><button class="torna">‹ Indietro</button><p class="aiuto dito">Tocca una faccia per vederla, toccala ancora per sceglierla</p><p class="aiuto tasti"><kbd>←</kbd> <kbd>→</kbd> scegli &nbsp; <kbd>Invio</kbd> conferma &nbsp; <kbd>Esc</kbd> indietro</p>';
  CELLE.forEach((id, i) => { const b = document.createElement('button'); if (id === 'caso') b.innerHTML = '<b>?</b><span>A caso</span>'; else { const k = new Image(); k.src = RITRATTI[id].src; k.alt = ''; const n = document.createElement('span'); n.textContent = TITOLI[id].name; b.append(k, n); } b.onpointerenter = e => { if (e.pointerType !== 'touch') cella(i); }; b.onclick = () => { const prima = PF.tocco.attivo && G.scelta.su !== i; cella(i); if (!prima) prendi(); }; m.querySelector('.griglia').append(b); }); G.scelta.due = due; m.querySelector('.torna').onclick = indietro; cella(0);
}
function cella(i) {
  const s = G.scelta; if (!s) return; if (s.presi.includes(CELLE[i])) return; s.su = i; const id = CELLE[i], p = s.presi.length; $('#menu h2').textContent = p ? (s.due ? 'Giocatore 2, scegli il tuo' : 'Contro chi?') : s.due ? 'Giocatore 1, scegli il tuo' : s.torneo ? 'Torneo: con chi lo vinci?' : 'Con chi combatti?';
  document.querySelectorAll('.griglia button').forEach((b, k) => { b.classList.toggle('su', k === i); b.classList.toggle('preso', s.presi.includes(CELLE[k])); }); [0, 1].forEach(k => scheda(k, k < p ? s.presi[k] : k === p ? id : null));
  s.vede = [s.presi[0] || null, null]; s.vede[p] = id === 'caso' ? null : id; if (id !== 'caso') carica(id).then(() => { if (G.scelta === s && s.vede[p] === id) scena2(); }).catch(e => nota(e.message)); scena2();
}
/* mette in scena chi è già scelto e chi si sta guardando */
function scena2() { const s = G.scelta, v = s.vede.map(id => id && G.modelli[id] ? id : null), chiave = v.join(); if (s.chiave === chiave) return; s.chiave = chiave; const altri = Object.keys(G.modelli).filter(k => !v.includes(k)), a = v[0] || altri.shift(), b = v[1] || altri.shift(); prepara(a, b); mostra(...v.filter(Boolean)); for (const f of G.inc.L) { f.vai('fermo'); f.x = f.indice ? 0.95 : -0.95; } }
const BARRE = [['Forza', d => (d.mosse.H.danno / 95 - 0.8) / 0.4], ['Velocità', d => (d.avanti - 0.0195) / 0.0095], ['Peso', d => (d.peso - 0.78) / 0.42]];
function scheda(lato, id) {
  const e = document.querySelectorAll('.scheda')[lato]; e.replaceChildren(); if (!id) return; const n = (t, x) => { const q = document.createElement(t); q.textContent = x; return q; }; if (id === 'caso') { e.append(n('b', 'A caso'), n('i', 'Decide il forno')); return; }
  const d = PF.lottatori[id]; e.append(n('b', d.nome), n('i', TITOLI[id].title), n('span', d.speciale.nome)); for (const [t, f] of BARRE) { const r = n('div', t), b = document.createElement('u'); b.style.setProperty('--v', Math.max(0.12, Math.min(1, f(d))).toFixed(2)); r.append(b); e.append(r); }
}
function prendi() {
  const s = G.scelta; let id = CELLE[s.su]; if (id === 'caso') id = aCaso(IDS.filter(k => !s.presi.includes(k))); if (s.presi.includes(id)) return; suono('conferma'); s.presi.push(id); A.apriVoce(id); if (s.torneo) { nuovoTorneo(id); return; }
  if (s.presi.length === 2) { const [a, b] = s.presi, cpu = s.cpu; sfida(a, b, cpu); return; } carica(id).catch(() => {}); let i = s.su; do i = (i + 1) % CELLE.length; while (s.presi.includes(CELLE[i])); cella(i);
}
function indietro() { const s = G.scelta; if (s.presi.length) { const id = s.presi.pop(); cella(CELLE.indexOf(id)); } else titolo(); }
function comandi(poi) {
  if (PF.tocco.attivo) { menu('<h2>Comandi</h2><p><b>Leva a sinistra:</b> muovi, salta, abbassati. Per parare tienila lontano dall’avversario, in basso contro i calci bassi. Due colpetti nello stesso verso fanno lo scatto.<br><b>Pulsanti a destra:</b> leggero, medio e forte si legano fra loro se vanno a segno. La presa funziona da vicino.<br><b>Speciale:</b> la barra sotto la vita si riempie col tempo. Quando è piena si illumina e hai fino a tre speciali; finite quelle, aspetta che si riempia di nuovo.</p>', [['Indietro', poi]], true); return; }
  const k = t => `<kbd>${t}</kbd>`; menu(`<h2>Comandi</h2><table class="tab"><tr><th></th><th>Giocatore 1</th><th>Giocatore 2</th></tr><tr><td>Muovi, salta, abbassati</td><td>${k('A')} ${k('D')} ${k('W')} ${k('S')}</td><td>${k('←')} ${k('→')} ${k('↑')} ${k('↓')}</td></tr><tr><td>Leggero, medio, forte</td><td>${k('J')} ${k('K')} ${k('L')}</td><td>${k(',')} ${k('.')} ${k('-')} <small>(a destra del punto)</small></td></tr><tr><td>Speciale</td><td>${k('U')} oppure ↓ ↘ → e un colpo</td><td>${k('M')} oppure ↓ ↙ ← e un colpo</td></tr><tr><td>Presa</td><td>${k('J')} + ${k('K')} da vicino</td><td>${k(',')} + ${k('.')} da vicino</td></tr><tr><td>Sfottò</td><td>${k('I')}</td><td>${k('N')}</td></tr></table>
  <p><b>Parata:</b> tieni indietro. Accovacciato per i colpi bassi, in piedi per quelli dall'alto.<br><b>Catena:</b> leggero, medio, forte, speciale, premendo appena il colpo va a segno.<br><b>Scatto:</b> due tocchi nella stessa direzione.<br><b>Speciali:</b> la barra sotto la vita si riempie col tempo. Piena, si illumina e ne hai fino a tre; finite quelle, deve riempirsi di nuovo.<br>${k('Esc')} pausa &nbsp; ${k('0')} muto &nbsp; ${k('F')} schermo intero</p>`, [['Indietro', poi]], true);
}
function tasto(e) {
  A.avvia(); volumi(); const K = PF.tasti.GLOBALI; if (e.repeat) return;
  if (e.code === K.muto) { nota(A.silenzia() ? 'Muto' : 'Audio acceso'); return; } if (e.code === K.schermo) { schermoIntero(); return; } if (e.code === K.colpi) { G.vedi = !G.vedi; return; }
  if (e.code === K.pausa) { if (G.stato === 'lotta' || G.stato === 'sfida') pausa(); else if (G.stato === 'pausa') riprendi(); else if (G.scelta) indietro(); else if (G.stato === 'titolo') titolo(); return; }
  if (G.scelta) { musica(); const s = G.scelta, d = { ArrowRight: 1, KeyD: 1, ArrowLeft: -1, KeyA: -1, ArrowDown: 1, KeyS: 1, ArrowUp: -1, KeyW: -1 }[e.code]; if (d) { let i = s.su; do i = (i + d + CELLE.length) % CELLE.length; while (s.presi.includes(CELLE[i])); suono('menu'); cella(i); } else if (e.code === K.conferma || e.code === 'Space') { e.preventDefault(); prendi(); } return; }
  if (G.attesa) return;
  if (G.stato === 'sfida') { musica(); if (e.code === K.conferma) G.invio = 1; return; }
  if ($('#menu').hidden) { if (e.code === K.conferma && G.stato === 'lotta' && G.inc.fase === 'intro') G.inc.tf = 999; return; } musica();
  const d = { ArrowDown: 1, KeyS: 1, ArrowUp: -1, KeyW: -1 }[e.code]; if (d) { scelta = (scelta + d + voci.length) % voci.length; suono('menu'); segna(); } else if (e.code === K.conferma || e.code === 'Space') { e.preventDefault(); suono('conferma'); voci[scelta][1](); }
}
let notaT; const nota = t => { $('#nota').textContent = t; clearTimeout(notaT); notaT = setTimeout(() => { $('#nota').textContent = ''; }, 1400); };
function musica() { const c = G.stato === 'titolo' || G.stato === 'sfida' ? 'titoli' : G.stato === 'lotta' ? 'incontro' : null; if (!c || !A.stato.ctx) return; if (G.canzone !== c) { G.canzone = c; A.musica(c); if (c === 'titoli') A.scalda('incontro'); } }

/* ---------------- sfida a parole ---------------- */
/* Contro la CPU è lei a sfottere e il giocatore risponde; in due tocca una volta a testa; CPU contro CPU a caso */
const GESTI = { insulto: ['sfotto', 'fermo'], scelta: ['fermo', 'fermo'], risposta: ['fermo', 'sfotto'] };
/* si aspetta che modelli e voci siano pronti; se nel frattempo si torna al menu, l'attesa cade. Le voci dopo un po' non si aspettano più:
   si comincia senza e arrivano quando arrivano. Se manca il modello compare un modo per tornare indietro, che col dito non c'era */
const PAZIENZA = 8000;
async function pronti(a, b, poi) {
  const att = G.attesa = {}; G.scelta = null; $('#menu').hidden = true; const t = setTimeout(() => { if (G.attesa === att) nota('Si scalda il forno…'); }, 250);
  const t2 = setTimeout(() => { if (G.attesa === att) menu('<h2>Si scalda il forno…</h2><p>Ci sta mettendo più del solito: forse la connessione è lenta.</p>', [['Torna al menu', () => titolo()]], true); }, PAZIENZA + 1500), basta = () => { clearTimeout(t); clearTimeout(t2); };
  try { await Promise.all([carica(a), carica(b), Promise.race([Promise.all([A.apriVoce(a), A.apriVoce(b)]), new Promise(r => setTimeout(r, PAZIENZA))])]); } catch (e) { basta(); if (G.attesa === att) { titolo(); nota(e.message); } return; } basta(); if (G.attesa !== att) return; G.attesa = null; $('#menu').hidden = true; $('#nota').textContent = ''; poi();
}
function sfida(a, b, cpu) { pronti(a, b, () => { luogo(a, b, cpu); sipario(() => iniziaSfida(a, b, cpu)); }); }
/* passi che servono a leggere una frase con calma; se la voce dura di più comanda lei */
const lettura = t => Math.round(50 + t.length * 3), tempoFrase = (id, t) => { const v = A.durata(id, t); return v ? Math.max(60, Math.round(v * 60) + 10) : lettura(t); };
function iniziaSfida(a, b, cpu) {
  G.stato = 'sfida'; PF.tasti.dimentica(); G.invio = 0; G.ultimo = [a, b, cpu]; $('#menu').hidden = true; $('#hud').hidden = true; $('#battuta').hidden = true; $('#annuncio').innerHTML = ''; A.zittisci(); G.scena.arena.vai(G.dove); prepara(a, b); musica();
  const umani = cpu.filter(c => !c).length, chi = umani === 1 ? cpu.indexOf(1) : umani ? (G.turno = 1 - (G.turno === undefined ? 1 : G.turno)) : Math.random() < 0.5 ? 0 : 1, ids = [a, b];
  G.sfida = new PF.Sfida({ chi, frasi: PF.roster.getInsult(ids[chi], ids[1 - chi]), cpu: cpu[1 - chi] ? G.livello || G.opzioni.difficolta : null, durata: (i, t) => tempoFrase(ids[i], t) });
}
function passoSfida() {
  const D = G.sfida, L = G.inc.L, t = [0, 1].map(i => PF.tasti.leggi(i)), umano = [0, 1].filter(i => !G.ultimo[2][i]), invio = G.invio, colpo = (umano.length ? umano : [0]).some(i => t[i].L || t[i].M || t[i].H); G.invio = 0;
  /* da soli si può rispondere con i tasti di entrambi i lati */
  const r = umano.length === 1 ? Object.fromEntries(['L', 'M', 'H', 'su', 'giu'].map(k => [k, t[0][k] || t[1][k]])) : t[D.risponde]; for (const f of L) f.t++;
  /* durante la scelta conferma solo Invio: i colpi scelgono direttamente la loro risposta */
  for (const e of D.passo(r, invio || (colpo && (D.cpu || D.fase !== 'scelta')) ? 1 : 0)) eventoSfida(e);
  if (G.stato === 'sfida') mostraSfida();
}
function eventoSfida(e) {
  const D = G.sfida, L = G.inc.L, a = L[D.chi], b = L[D.risponde];
  if (GESTI[e.tipo]) { const [ga, gb] = GESTI[e.tipo]; a.vai(ga, 78); b.vai(gb, 78); }
  switch (e.tipo) {
    case 'insulto': grida(a, D.frasi.i); break; case 'scelta': suono('gong'); break; case 'sposta': suono('menu'); break; case 'conto': suono('sconti'); break; case 'tardi': suono('tempo'); break;
    case 'risposta': suono('conferma'); A.zittisci(a.indice); grida(b, D.risposte[D.scelta].testo); break;
    case 'esito': { const v = L[D.vince], p = L[1 - D.vince]; v.vai('vittoria'); p.vai('sconfitta'); suono(D.vince === D.risponde ? 'esulta' : 'ooh', 'schiaffo'); G.eccitati = 170; grida(v, 'ride'); break; }
    case 'finita': iniziaBotte(); break;
  }
}
function iniziaBotte() { const v = G.sfida.vince; G.sfida = null; $('#sfida').hidden = true; combatti(...G.ultimo, v); }
const TASTI_RISPOSTA = [['J', 'K', 'L'], [',', '.', '-']];
function mostraSfida() {
  const D = G.sfida, d = $('#sfida'), chiave = D.fase + D.chi + D.scelta, nome = i => TITOLI[G.inc.L[i].id].name;
  if (d._sfida !== D || d._chiave !== chiave) { d._sfida = D; d._chiave = chiave; d.hidden = false; d.className = D.fase; const n = (tag, testo, classe) => { const e = document.createElement(tag); if (classe) e.className = classe; e.textContent = testo; return e; }; d.replaceChildren(n('h2', 'Sfida a parole'));
    const fumetto = (i, testo, classe = '') => { const f = n('div', '', 'fumetto ' + (i ? 'des ' : 'sin ') + classe); f.append(n('b', nome(i)), n('span', '«' + testo + '»')); d.append(f); };
    if (D.fase === 'insulto' || D.fase === 'scelta') fumetto(D.chi, D.frasi.i); if (D.fase === 'risposta' || D.fase === 'esito') fumetto(D.risponde, D.risposte[D.scelta].testo, D.fase === 'esito' ? (D.vince === D.risponde ? 'giusta' : 'sbagliata') : '');
    if (D.fase === 'scelta') { const p = n('div', '', 'risposte'), umani = G.ultimo[2].filter(c => !c).length; p.append(n('p', D.cpu ? nome(D.risponde) + ' ci pensa…' : umani > 1 ? `Giocatore ${D.risponde + 1}, rispondi!` : 'Come rispondi?')); D.risposte.forEach((r, i) => { const b = n('button', ''); b.append(n('kbd', D.cpu ? String(i + 1) : TASTI_RISPOSTA[umani > 1 ? D.risponde : 0][i]), n('span', r.testo)); if (!D.cpu) { b.onclick = () => D.t > 18 && scegliRisposta(i); b.onpointerenter = () => { D.su = i; }; } p.append(b); }); if (!D.cpu) { const s = n('div', '', 'miccia'); s.append(document.createElement('i')); p.append(s); } d.append(p); }
    if (D.fase === 'esito') { const e = n('div', '', 'verdetto'); e.append(n('b', D.vince === D.risponde ? 'L’ha lasciato muto!' : 'Figuraccia!'), n('span', `${nome(D.vince)} parte carico: il primo colpo fa più male.`)); d.append(e); } }
  if (D.fase === 'scelta' && !D.cpu) { d.querySelectorAll('.risposte button').forEach((b, i) => scrivi(b, 'su', i === D.su)); const m = d.querySelector('.miccia i'); scrivi(m, 'x', (D.tempo / PF.Sfida.DURATE.scelta).toFixed(3)); scrivi(m, 'poca', D.tempo < 240); }
}
/* scelta col mouse: gli eventi si raccolgono come quelli da tastiera */
function scegliRisposta(i) { const D = G.sfida; if (!D || G.stato !== 'sfida') return; D.eventi = []; if (D.scegli(i)) for (const e of D.eventi) eventoSfida(e); }

/* ---------------- torneo ---------------- */
/* Sette avversari in ordine casuale, sempre più bravi, poi il boss. Si salva a ogni vittoria: chi chiude il gioco riprende da lì */
const SCALA = { facile: ['facile', 'facile', 'facile', 'facile', 'facile', 'normale', 'normale', 'difficile'], normale: ['facile', 'facile', 'normale', 'normale', 'normale', 'difficile', 'difficile', 'boss'], difficile: ['normale', 'normale', 'difficile', 'difficile', 'difficile', 'difficile', 'difficile', 'boss'] };
const BOSS = PF.roster.boss().id;
G.salvato = null; try { const t = JSON.parse(localStorage.getItem('pft2-torneo')); if (t && IDS.includes(t.io) && Array.isArray(t.lista) && t.lista.length === 8 && t.lista.every(id => PF.lottatori[id]) && SCALA[t.difficolta] && t.quanti >= 0 && t.quanti < 8) G.salvato = t; } catch (_) { /* si ricomincia da capo */ }
const segnaTorneo = t => { G.salvato = t; try { t ? localStorage.setItem('pft2-torneo', JSON.stringify(t)) : localStorage.removeItem('pft2-torneo'); } catch (_) { /* idem */ } };
function nuovoTorneo(io) { segnaTorneo({ io, lista: [...mischia(IDS.filter(id => id !== io)), BOSS], quanti: 0, difficolta: G.opzioni.difficolta }); tabellone(); }
function riprendiTorneo() { menu('<h2>Torneo</h2><p></p>', [['Riprendi', tabellone], ['Ricomincia da capo', () => scegli([0, 1], true)], ['Indietro', () => titolo()]], true); $('#menu p').textContent = `${TITOLI[G.salvato.io].name} ha già battuto ${G.salvato.quanti === 1 ? 'un avversario' : G.salvato.quanti + ' avversari'} su 8.`; }
/* Il tabellone fra un incontro e l'altro: chi è caduto, chi tocca adesso, e la sagoma del boss in fondo */
function tabellone() {
  const t = G.torneo = G.salvato, id = t.lista[t.quanti], boss = id === BOSS; G.stato = 'titolo'; G.scelta = null; G.attesa = null; $('#hud').hidden = true; $('#battuta').hidden = true; $('#annuncio').innerHTML = ''; musica(); carica(id).catch(() => {}); A.apriVoce(id); A.apriVoce(t.io);
  menu('<h2></h2><div class="tabellone"></div><p class="prossimo"></p>', [['Combatti', () => { G.livello = SCALA[t.difficolta][t.quanti]; sfida(t.io, id, [0, 1]); }], ['Esci e riprendi dopo', () => titolo()]], true); $('#menu').classList.add('torneo'); $('#menu').classList.toggle('finale', boss); $('#menu h2').textContent = boss ? 'La finale' : `Incontro ${t.quanti + 1} di 8`;
  t.lista.forEach((x, i) => { const b = document.createElement('div'), n = document.createElement('span'), ignoto = x === BOSS && !boss; b.className = (i < t.quanti ? 'battuto ' : i === t.quanti ? 'ora ' : '') + (x === BOSS ? 'boss' : ''); if (ignoto) { const q = document.createElement('b'); q.textContent = '?'; b.append(q); } else { const k = new Image(); k.src = `ritratti/${x}.webp`; k.alt = ''; b.append(k); } n.textContent = ignoto ? '???' : x === BOSS ? 'Cosmico' : TITOLI[x].name; b.append(n); $('.tabellone').append(b); });
  $('.prossimo').textContent = boss ? 'Hai battuto tutti. Ma qualcuno ti guardava dalle stelle…' : `Tocca a ${TITOLI[id].name}, ${TITOLI[id].title}.`;
}
function fineTorneo(v) {
  const t = G.torneo, L = G.inc.L, lui = TITOLI[L[1].id], io = TITOLI[t.io], frase = (c, k) => aCaso([].concat(c.quotes[k]));
  if (v !== 0) { menu('<h2></h2><p></p>', [['Riprova', () => sfida(...G.ultimo)], ['Torna al menu', () => titolo()]]); $('#menu h2').textContent = v === null ? 'Pareggio!' : 'Hai perso!'; $('#menu p').textContent = v === null ? 'Nel torneo serve una vittoria.' : `«${frase(lui, 'win')}» ${lui.name}`; return; }
  if (L[1].id !== BOSS) { segnaTorneo({ ...t, quanti: t.quanti + 1 }); menu('<h2>Hai vinto!</h2><p></p>', [['Avanti', tabellone], ['Esci e riprendi dopo', () => titolo()]]); $('#menu p').textContent = `«${frase(lui, 'lose')}» ${lui.name}`; return; }
  segnaTorneo(null); G.torneo = null; G.livello = null; menu('<h2 class="campione">Campione<br>dell’universo!</h2><p></p><p></p>', [['Un altro torneo', () => scegli([0, 1], true)], ['Torna al menu', () => titolo()]]); const p = document.querySelectorAll('#menu p'); p[0].textContent = `${io.name} ha battuto tutti, pure le stelle.`; p[1].textContent = `«${frase(lui, 'lose')}» ${lui.name}`; suono('esulta');
}

/* ---------------- incontro ---------------- */
/* carico = chi ha vinto la sfida a parole: dopo la sfida si va dritti al primo round */
function combatti(a, b, cpu, carico) { G.stato = 'lotta'; G.sfida = null; $('#sfida').hidden = true; PF.tasti.dimentica(); G.ultimo = [a, b, cpu]; $('#menu').hidden = true; A.zittisci(); G.frasi = [a, b].map(id => aCaso(TITOLI[id].quotes.intro)); luogo(a, b, cpu, true); G.scena.arena.vai(G.dove); prepara(a, b, { introduzione: [a, b].map((id, i) => Math.max(105, tempoFrase(id, G.frasi[i]) + 18)) }); G.cpu = G.inc.L.map((f, i) => cpu[i] ? new PF.Cpu(f, G.livello || G.opzioni.difficolta, (Math.random() * 1e9) | 0) : null); G.canzone = null; musica(); A.fretta(false); barre(); $('#hud').hidden = false; $('#annuncio').innerHTML = ''; if (carico === undefined) evento({ tipo: 'intro' }); else { battute = []; G.inc.tf = 9999; G.inc.L[carico].carica = true; } }
function pausa() { G.stato = 'pausa'; $('#sfida').hidden = true; A.zittisci(); menu('<h2>Pausa</h2>', [['Riprendi', riprendi], ['Ricomincia', () => (G.sfida ? sfida : combatti)(...G.ultimo)], ['Comandi', () => comandi(pausa)], ['Torna al menu', () => titolo()]], true); }
function riprendi() { G.stato = G.sfida ? 'sfida' : 'lotta'; $('#sfida').hidden = !G.sfida; PF.tasti.dimentica(); $('#menu').hidden = true; }
function fine() {
  G.stato = 'fine'; $('#hud').hidden = true; const v = G.inc.vincitore, L = G.inc.L, n = v === null ? null : TITOLI[L[v].id]; const solo = G.ultimo[2][0] === 0 && G.ultimo[2][1] === 1; $('#battuta').hidden = true;
  if (G.torneo) { fineTorneo(v); finale(v); return; }
  menu(`<h2>${v === null ? 'Pareggio!' : solo ? (v === 0 ? 'Hai vinto!' : 'Hai perso!') : 'Vince ' + n.short + '!'}</h2>` + (n ? `<p>«${aCaso(n.quotes.win)}»<br><b>${n.name}</b></p><p>«${aCaso(TITOLI[L[1 - v].id].quotes.lose)}»<br><b>${TITOLI[L[1 - v].id].name}</b></p>` : ''), [['Rivincita', () => combatti(...G.ultimo)], ['Torna al menu', () => titolo()]]); finale(v);
}
/* il brano finale parte già mentre il vincitore parla, non dopo */
function finale(v) { const solo = G.ultimo[2][0] === 0 && G.ultimo[2][1] === 1; G.canzone = 'fine'; A.musica(v === null || (solo && v) ? 'perso' : 'vinto'); }
const lati = [document.querySelector('.lato.sin'), document.querySelector('.lato.des')];
function barre() { lati.forEach((l, i) => { const f = G.inc.L[i], c = l.querySelector('.ritratto').getContext('2d'); c.clearRect(0, 0, 160, 160); const r = RITRATTI[f.id]; if (r.complete && r.naturalWidth) c.drawImage(r, 0, 0, 160, 160); l.querySelector('.nome').textContent = TITOLI[f.id].name; l.querySelector('.round').innerHTML = '<i></i>'.repeat(G.inc.roundPerVincere); }); }
const scrivi = (e, k, v) => { if (e['_' + k] !== v) { e['_' + k] = v; k === 't' ? e.textContent = v : k === 'x' ? e.style.transform = `scaleX(${v})` : e.classList.toggle(k, v); } };
function aggiornaHud() {
  const I = G.inc, s = Math.max(0, Math.ceil(I.tempo / 60)); scrivi($('#tempo'), 't', String(s)); scrivi($('#tempo'), 'fretta', s <= 10 && I.siLotta);
  I.L.forEach((f, i) => { const l = lati[i], v = f.vita / PF.regole.vita, q = l.querySelector('.vita'); scrivi(q, 'x', v.toFixed(3)); scrivi(q, 'poca', v < 0.25); scrivi(l.querySelector('.scia'), 'x', (f.vitaRossa / PF.regole.vita).toFixed(3)); l.querySelectorAll('.round i').forEach((d, k) => scrivi(d, 'vinto', k < f.roundVinti)); const C = PF.regole.tempoCarica; l.querySelectorAll('.speciali i').forEach((d, k) => { const q = Math.max(0, Math.min(1, f.energia / C - k)); if (d._e !== (d._e = q.toFixed(2))) d.style.setProperty('--e', d._e); scrivi(d, 'piena', q >= 1); }); scrivi(l.querySelector('.speciali'), 'pronta', f.puoSpeciale); }); const io = I.L[0]; if (PF.tocco.attivo) PF.tocco.energia(io.energia / (PF.regole.cariche * PF.regole.tempoCarica), io.puoSpeciale);
}
function annuncia(t, sotto, ms) { const a = $('#annuncio'); a.innerHTML = `<b>${t}</b>` + (sotto ? `<small>${sotto}</small>` : ''); clearTimeout(annuncia.t); annuncia.t = setTimeout(() => { a.innerHTML = ''; }, ms); }
let battute = []; function parla(f, testo, n = 110) { battute.push({ testo, f, chi: TITOLI[f.id].name, n: Math.max(n, tempoFrase(f.id, testo) + 12) }); }
function mostraBattute() { const b = battute[0], d = $('#battuta'); if (!b) { d.hidden = true; return; } if (!b.via) { b.via = 1; d.innerHTML = `<b></b><span></span>`; d.children[0].textContent = b.chi; d.children[1].textContent = b.testo; d.hidden = false; grida(b.f, b.testo); } if (--b.n <= 0) battute.shift(); }
const comboEl = [$('.combo.sin'), $('.combo.des')], mossaEl = [$('.mossa.sin'), $('.mossa.des')], spegni = (e, ms) => { clearTimeout(e._sp); e._sp = setTimeout(() => e.classList.remove('si'), ms); };

function evento(e) {
  const I = G.inc, S = G.scena, L = I.L; S.effetti.evento(e, L);
  switch (e.tipo) {
    case 'intro': battute = []; L.forEach((f, i) => { parla(f, G.frasi[i]); battute[i].n = I.introduzione[i]; }); break;
    case 'annuncio': battute = []; A.zittisci(); annuncia(I.spareggi ? 'SPAREGGIO' : 'ROUND ' + e.round, e.round === 1 ? S.arena.luogo.dati.nome : '', 1150); suono('gong'); if (e.round > 1) { G.canzone = null; musica(); } A.fretta(false); for (const a of G.attori) a.azzera(); S.mFine.uniforms.grigio.value = 0; break;
    case 'lotta': annuncia('JAMME!', '', 650); suono('campana'); break;
    case 'fendente': { const k = /H$/.test(e.mossa) ? 3 : /M$/.test(e.mossa) ? 2 : e.mossa === 'speciale' ? 0 : 1; if (k) { da(L[e.chi].x, 'aria' + k); grida(L[e.chi], k > 2 ? 'forte' : 'leggero', [0, 0.12, 0.25, 0.5][k]); } break; }
    case 'colpo': { da(e.x, ['leggero', 'medio', 'forte'][Math.min(3, e.forza) - 1]); if (e.forza > 1) da(e.x, 'schiaffo'); if (!e.ko) grida(L[e.su], 'ahi', [0, 0.08, 0.25, 0.6][Math.min(3, e.forza)]); S.colpo(e.forza * (e.ko ? 1.8 : 1)); const m = G.attori[e.su].m.uniformi; m.uLampo.value = 0.03 + 0.022 * e.forza; G.eccitati = Math.max(G.eccitati || 0, 30 + e.forza * 25); if (e.forza > 2) suono('ooh');
      if (e.combo > 1) { const c = comboEl[e.chi]; c.innerHTML = `<b>${e.combo} COLPI</b><small>${L[e.chi].dannoCombo} danni</small>`; c.classList.add('si'); spegni(c, 1100); } else if (e.contro) { const c = comboEl[e.chi]; c.innerHTML = '<b>CONTRO!</b>'; c.classList.add('si'); spegni(c, 800); } if (e.forza > 2 && !e.ko && !battute.length && Math.random() < 0.3) parla(L[e.su], aCaso(TITOLI[L[e.su].id].quotes.hit), 75); if (L.some(f => f.vita > 0 && f.vita < 250)) A.fretta(true); break; }
    case 'parata': da(e.x, 'parata'); S.colpo(e.forza * 0.35); break; case 'presa': da(e.x, 'presa'); grida(L[e.chi], 'presa'); break; case 'sciolta': da(e.x, 'sciolta'); annunciaMossa(0, ''); break;
    case 'barraPiena': { anima(lati[e.chi].querySelector('.speciali'), 'lampo'); if (e.riaperta && !G.cpu[e.chi]) suono('carica'); break; }
    case 'barraVuota': if (!G.cpu[e.chi]) { anima(lati[e.chi].querySelector('.speciali'), 'nega'); suono('menu'); } break;
    case 'speciale': annunciaMossa(e.chi, e.nome); da(e.x, 'forno'); grida(L[e.chi], 'speciale'); break; case 'onda': da(e.x, 'esplosione'); S.colpo(3); break; case 'sparo': da(e.x, 'lancio'); break; case 'proiettileFine': da(e.x, { mattone: 'mattone', impasto: 'colla', fiocco: 'presa', pianeta: 'fuoco' }[e.aspetto] || 'spiaccica'); if (e.deviato) da(e.x, 'sciolta'); break;
    case 'giro': da(e.x, L[e.chi].mossa.devia ? 'pala' : 'forbici'); break; case 'incendio': da(e.x, 'fuoco'); break; case 'impastato': da(e.x, 'colla'); break; case 'ripresa': da(e.x, 'presa'); break;
    case 'tonfo': da(e.x, 'tonfo'); S.colpo(1.6); break; case 'salto': da(L[e.chi].x, 'salto'); break; case 'atterra': da(e.x, 'atterra'); break; case 'scatto': da(L[e.chi].x, 'scatto'); break; case 'conto': suono('sconti'); break;
    case 'sfotto': parla(L[e.chi], TITOLI[L[e.chi].id].quotes.taunt, 85); break; case 'sfottoRiuscito': suono('carica'); G.eccitati = 60; break;
    case 'ko': annuncia('K.O.', e.vince === null ? 'Doppio K.O.!' : '', 1900); suono('colpodigrazia', 'esulta'); for (const f of L) if (f.vita <= 0) grida(f, 'ko'); A.crolla(); G.lento = 80; S.mFine.uniforms.lampo.value = 0.8; G.eccitati = 280; G.canzone = null; battute = []; break;
    case 'tempoScaduto': annuncia('TEMPO!', e.vince === null ? 'Pari' : 'Vince ' + TITOLI[L[e.vince].id].short, 2000); suono('tempo'); A.crolla(); G.canzone = null; G.eccitati = 160; break;
    case 'esulta': { const v = I.L[e.chi]; if (v.roundVinti >= I.roundPerVincere) finale(e.chi); else { G.canzone = null; musica(); } }
      if (e.perfetto) { annuncia('PERFETTO!', 'Nemmeno uno schizzo di sugo', 1500); suono('perfetto'); } parla(L[e.chi], aCaso(TITOLI[L[e.chi].id].quotes.win), 150); break;
    case 'finito': fine(); break;
  }
}
/* fa ripartire da capo un'animazione breve */
function anima(e, classe) { e.classList.remove('lampo', 'nega'); void e.offsetWidth; e.classList.add(classe); }
function annunciaMossa(i, t) { const m = mossaEl[i]; if (!t) return; m.textContent = t; m.classList.add('si'); spegni(m, 1100); }

/* ---------------- un fotogramma ---------------- */
function passo() {
  G.ora++; const I = G.inc, S = G.scena;
  if (G.stato === 'lotta' || G.stato === 'fine') {
    if (G.lento > 0) { G.lento--; if (G.lento % 4) { S.effetti.passo(); return; } }
    if (G.stato === 'lotta') { const t = [0, 1].map(i => G.cpu[i] ? G.cpu[i].pensa(I) : PF.tasti.leggi(i)); for (const e of I.passo(t[0], t[1])) evento(e); if (G.stato === 'lotta') { mostraBattute(); aggiornaHud(); } } else for (const f of I.L) f.t++;
  } else if (G.stato === 'sfida') passoSfida(); else if (G.stato === 'titolo') { for (const f of I.L) f.t++; }
  for (const a of G.attori) { a.passo(I.fermo); a.m.uniformi.uLampo.value *= 0.72; S.effetti.scia(a.f.indice, a.scia); } S.effetti.proiettili(I.proiettili); S.effetti.passo(); if (G.eccitati > 0) G.eccitati--;
}
function modo() { const I = G.inc; if (G.scelta) return { tipo: 'primoPiano', x: 0, d: 4.5, y: 0.82 }; if (G.stato === 'titolo') return { tipo: 'titolo' }; if (G.stato === 'sfida' && G.sfida) { const D = G.sfida, L = I.L, m = (L[0].x + L[1].x) / 2, chi = { insulto: D.chi, risposta: D.risponde, esito: D.vince }[D.fase]; return chi === undefined ? { tipo: 'primoPiano', x: m, d: 4.3, y: 0.98 } : { tipo: 'primoPiano', x: L[chi].x + (m - L[chi].x) * 0.35, d: 3, y: 1.22 }; } if (G.stato === 'fine') { const v = I.vincitore; if (v !== null) return { tipo: 'primoPiano', x: I.L[v].x - 0.55, d: 3.1, y: 1.28 }; } if (G.stato === 'lotta' && I.fase === 'intro') { const s = I.tf < I.introduzione[0] ? 0 : 1; return { tipo: 'primoPiano', x: I.L[s].x + (s ? -0.15 : 0.15), d: 2.75, y: 1.4 }; } if (I.fase === 'fineRound' && I.tf > 95 && I.esito.vince !== null) return { tipo: 'primoPiano', x: I.L[I.esito.vince].x, d: 3.2, y: 1.25 }; return { tipo: 'lotta' }; }
let prima = 0, resto = 0; const P60 = 1 / 60;
function giro(ora) {
  requestAnimationFrame(giro); let dt = Math.min(0.1, (ora - prima) / 1000); prima = ora; if (Math.abs(dt - P60) < 0.0025) dt = P60; const t0 = performance.now(); let n = 0;
  PF.tocco.mostra(G.stato === 'lotta' && !G.attesa); if (inVerticale() && !G.attesa && (G.stato === 'lotta' || G.stato === 'sfida')) pausa();
  if (G.stato !== 'pausa' && !G.fermo) { resto += dt; while (resto >= P60 * 0.999 && n++ < 5) { passo(); resto -= P60; } if (n >= 5) resto = 0; } const S = G.scena; if (G.stato !== 'pausa') S.arena.passo(dt, G.eccitati > 0, S.C.x); S.inquadra(G.inc.L, modo(), ora / 1000, G.stato === 'pausa' ? 0 : dt); if (!G.fermo) S.disegna(ora / 1000);
  G.misure.push([dt * 1000, performance.now() - t0]); if (G.misure.length > 600) G.misure.shift(); adatta(dt);
}
/* Se il computer non ce la fa per due secondi di fila, il disegno scende di definizione (mai sotto la metà).
   Se scendere non serve, il freno non è il disegno (schermo a 30, finestra rallentata): si torna nitidi e non si riprova */
let lente = 0, contate = 0, somma = 0, prova = null, basta = false;
function adatta(dt) {
  if (basta) return; if (document.hidden || G.stato === 'pausa' || dt >= 0.1) { lente = contate = somma = 0; return; } contate++; somma += dt; if (dt > 0.0215) lente++; if (contate < 120) return; const S = G.scena, media = somma / contate, pigro = lente > 70; lente = contate = somma = 0;
  if (prova && media > prova.media * 0.92) { S.qualita = prova.qualita; prova = null; basta = true; G.misura(); return; } prova = null; if (pigro && S.qualita > 0.5) { prova = { media, qualita: S.qualita }; S.qualita = Math.max(0.5, S.qualita - 0.15); G.misura(); }
}
G.carica = carica; G.passo = passo; G.modo = modo; G.combatti = combatti; G.sfidaParole = sfida; G.titolo = titolo; G.scatto = () => { const S = G.scena; for (let i = 0; i < 90; i++) S.inquadra(G.inc.L, modo(), 0, P60); S.disegna(1); };
avvia().catch(e => { console.error(e); $('#carica').innerHTML = '<b>Il forno non si accende</b><span>' + (/WebGL/i.test(e.message) ? 'Questo browser non riesce a usare la grafica 3D (WebGL).' : 'Errore: ' + e.message) + '</span>'; });
})();
