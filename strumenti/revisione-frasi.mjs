/* Sito locale per rivedere una alla volta tutte le frasi del gioco.
     node strumenti/revisione-frasi.mjs        poi aprire http://127.0.0.1:8138
   Le frasi si leggono ogni volta dai file veri del gioco; le scelte vanno in .claude/revisione/frasi.json.
   PORTA cambia la porta, CARTELLA_REVISIONE la cartella dei salvataggi (utile per le prove). */
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import vm from 'node:vm'; import { fileURLToPath, pathToFileURL } from 'node:url';

const qui = path.dirname(fileURLToPath(import.meta.url)), radice = path.join(qui, '..');
const PORTA = +process.env.PORTA || 8138;
const CARTELLA = path.resolve(process.env.CARTELLA_REVISIONE || path.join(radice, '.claude/revisione'));
const SALVATE = path.join(CARTELLA, 'frasi.json'), SEGNALATE = path.join(CARTELLA, 'segnalate.json');
const STATI = ['ok', 'modificata', 'togli', 'proponi'];
const GRIDI = {
  leggero: ['Verso breve: colpo leggero', 'Si sente quando tira un colpo leggero o medio.'],
  forte: ['Grido: colpo forte', 'Si sente quando tira un colpo forte.'],
  presa: ['Grido: presa', 'Si sente quando afferra l’avversario.'],
  speciale: ['Grido: mossa speciale', 'Si sente quando lancia la mossa speciale.'],
  ahi: ['Verso di dolore', 'Si sente quando viene colpito.'],
  ko: ['Urlo da K.O.', 'Si sente quando va al tappeto, sconfitto.'],
  ride: ['Risata', 'Si sente quando vince la sfida a parole.'],
};
const BATTUTE = {
  intro: ['presentazione', 'Presentazione', 'All’inizio dell’incontro, quando si rigioca con «Rivincita» o «Ricomincia». Detta e scritta.'],
  win: ['vince', 'Quando vince', 'Quando vince un round (detta e scritta) e nella schermata finale.'],
  lose: ['perde', 'Quando perde', 'Nella schermata finale, quando ha perso. Per ora si legge soltanto.'],
  hit: ['colpo', 'Quando prende un colpo forte', 'Durante la lotta, ogni tanto, dopo un colpo forte subìto. Detta e scritta.'],
  taunt: ['presa-in-giro', 'Quando prende in giro durante la lotta', 'Durante la lotta, quando fa lo sfottò. Detta e scritta.'],
};

const ANNUNCI = [
  ['jamme', 'JAMME!', 'Scritta grande all’inizio di ogni round.'], ['perfetto', 'PERFETTO!', 'Quando si vince un round senza prendere danni.'], ['perfettosotto', 'Nemmeno uno schizzo di sugo', 'Sotto la scritta PERFETTO!'], ['tempo', 'TEMPO!', 'Quando scade il tempo del round.'],
  ['spareggio', 'SPAREGGIO', 'Prima del round decisivo dopo un pareggio.'], ['contro', 'CONTRO!', 'Quando si colpisce l’avversario mentre sta attaccando.'], ['ko', 'K.O.', 'Quando uno va al tappeto.'], ['doppioko', 'Doppio K.O.!', 'Quando cadono tutti e due insieme.'],
  ['rispostaok', 'L’ha lasciato muto!', 'Nella sfida a parole, se si sceglie la risposta giusta.'], ['rispostano', 'Figuraccia!', 'Nella sfida a parole, se si sceglie la risposta sbagliata.'], ['carico', 'parte carico: il primo colpo fa più male.', 'Dopo la sfida a parole, preceduta dal nome di chi l’ha vinta.'],
  ['finale', 'Hai battuto tutti. Ma qualcuno ti guardava dalle stelle…', 'Nel torneo, prima della finale contro il Cosmico.'], ['campione', 'ha battuto tutti, pure le stelle.', 'Alla fine del torneo, preceduta dal nome del vincitore.'], ['pari', 'Nel torneo serve una vittoria.', 'Nel torneo, dopo un pareggio.'],
  ['caso', 'Decide il forno', 'Nella scelta dei lottatori, sotto «A caso».'], ['forno', 'Si scalda il forno…', 'Mentre si carica un lottatore.'],
];

/* ---------------- lettura dei file del gioco (si rileggono quando cambiano) ---------------- */
const memoria = new Map();
function letto(file, trasforma) {
  const m = fs.statSync(file).mtimeMs, c = memoria.get(file); if (c && c.m === m) return c.v;
  const v = trasforma(fs.readFileSync(file, 'utf8')); memoria.set(file, { m, v }); return v;
}
/* roster.js e dati.js sono script da pagina web: si eseguono in un ambiente a parte */
function gioco() {
  const finto = {}; finto.window = finto; finto.globalThis = finto; finto.PF = {};
  const contesto = vm.createContext(finto);
  for (const f of ['js/roster.js', 'js/motore/dati.js']) letto(path.join(radice, f), t => new vm.Script(t, { filename: f })).runInContext(contesto);
  return finto.PF;
}
const modulo = nome => { const f = path.join(qui, nome); return import(pathToFileURL(f).href + '?v=' + fs.statSync(f).mtimeMs); };
function voci(id) {
  const f = path.join(radice, 'suoni', `voce-${id}.js`); if (!fs.existsSync(f)) return {};
  return letto(f, t => JSON.parse(t.slice(t.indexOf('] = {') + 4).trim().replace(/;$/, '')));
}

/* ---------------- elenco delle frasi ---------------- */
async function elenco() {
  const PF = gioco(), { VOCI } = await modulo('suoni.mjs'), { pronuncia } = await modulo('pronuncia.mjs');
  const R = PF.roster, chi = Object.fromEntries(R.CHARS.map(c => [c.id, c])), frasi = [], audio = new Map();
  const metti = (o, voce) => {
    const f = { chiId: null, chi: 'Il gioco', aId: null, a: null, coppia: null, soloSentita: false, haPronuncia: true, ...o };
    f.pronuncia = !f.haPronuncia ? null : f.soloSentita ? f.testo : pronuncia(f.testo);
    const trovata = voce?.find(([id, chiave, n = 0]) => voci(id)[chiave]?.[n]); f.haVoce = !!trovata; if (trovata) audio.set(f.id, trovata);
    frasi.push(f);
  };
  for (const c of R.CHARS) {
    const q = c.quotes, io = { chiId: c.id, chi: c.name };
    for (const [k, [tipo, etichetta, quando]] of Object.entries(BATTUTE)) [].concat(q[k] || []).forEach((t, i) =>
      metti({ ...io, id: `${c.id}.${k}.${i}`, gruppo: 'Battute dei personaggi', tipo, etichetta, quando, testo: t }, [[c.id, t]]));
    metti({ ...io, id: `${c.id}.soprannome`, gruppo: 'Soprannomi', tipo: 'soprannome', etichetta: 'Soprannome', quando: 'Si legge nella scelta del lottatore e nel torneo.', testo: c.title, haPronuncia: false });
    const mossa = PF.lottatori[c.id]?.speciale?.nome;
    if (mossa) metti({ ...io, id: `${c.id}.mossa`, gruppo: 'Nomi delle mosse speciali', tipo: 'mossa', etichetta: 'Nome della mossa speciale', quando: 'Si legge nella scelta del lottatore e a schermo quando fa la mossa.', testo: mossa, haPronuncia: false });
    for (const b of R.CHARS) {
      const s = R.INSULTS[c.id]?.[b.id];
      if (!s || (!c.boss && b.boss)) continue;   // il boss non viene mai sfidato a parole: quelle coppie nel gioco non capitano
      const coppia = `sfida.${c.id}.${b.id}`;
      metti({ ...io, aId: b.id, a: b.name, coppia, id: coppia + '.i', gruppo: 'Sfida a parole: sfottò', tipo: 'sfotto', etichetta: 'Sfottò', quando: 'Nella sfida a parole, prima delle botte: è lo sfottò di partenza.', testo: s.i }, [[c.id, s.i]]);
      metti({ chiId: b.id, chi: b.name, aId: c.id, a: c.name, coppia, id: coppia + '.ok', gruppo: 'Sfida a parole: risposte giuste', tipo: 'risposta', etichetta: 'Risposta giusta', quando: 'Nella sfida a parole: la risposta vincente, una delle tre da scegliere.', testo: s.ok }, [[b.id, s.ok]]);
    }
    for (const [k, lista] of Object.entries(VOCI[c.id]?.grida || {})) lista.forEach((t, i) =>
      metti({ ...io, id: `grido.${c.id}.${k}.${i}`, gruppo: 'Grida (si sentono soltanto)', tipo: 'grido', etichetta: GRIDI[k]?.[0] || k, quando: (GRIDI[k]?.[1] || 'Grido durante la lotta.') + ' Si sente soltanto, non è scritta.', testo: t, soloSentita: true }, [[c.id, k, i]]));
  }
  R.WRONG_POOL.forEach((t, i) => metti({ id: `sbagliata.${i}`, chi: 'Chiunque risponda (uguale per tutti)', gruppo: 'Risposte sbagliate', tipo: 'sbagliata', etichetta: 'Risposta sbagliata', quando: 'Nella sfida a parole: una delle risposte sbagliate tra cui scegliere.', testo: t }, R.CHARS.map(c => [c.id, t])));
  /* gli annunci stanno in gioco.js: se uno cambia o sparisce lì, qui non compare più */
  const sorgente = fs.readFileSync(path.join(radice, 'js/gioco.js'), 'utf8');
  for (const [n, t, quando] of ANNUNCI) if (sorgente.includes(t)) metti({ id: 'annuncio.' + n, gruppo: 'Annunci', tipo: 'annuncio', etichetta: 'Annuncio', quando: quando + ' Si legge soltanto.', testo: t, haPronuncia: false });
  return { frasi, audio, personaggi: R.CHARS.map(c => ({ id: c.id, nome: c.name })), pronuncia };
}

/* ---------------- file di revisione ---------------- */
function leggiJson(file) {
  let t; try { t = fs.readFileSync(file, 'utf8'); } catch (e) { if (e.code === 'ENOENT') return {}; throw e; }
  const d = JSON.parse(t); if (!d || typeof d !== 'object' || Array.isArray(d)) throw Error('contenuto inatteso in ' + path.basename(file)); return d;
}
/* una scrittura alla volta, su file temporaneo e poi rinominato, tenendo la versione di prima */
let fila = Promise.resolve();
function scrivi(id, voce) {
  const lavoro = fila.then(() => {
    const tutte = leggiJson(SALVATE);   // se il file è rovinato ci si ferma qui: non lo si sovrascrive
    if (voce) tutte[id] = voce; else delete tutte[id];
    fs.mkdirSync(CARTELLA, { recursive: true });
    if (fs.existsSync(SALVATE)) fs.copyFileSync(SALVATE, SALVATE + '.copia');
    fs.writeFileSync(SALVATE + '.tmp', JSON.stringify(tutte, null, 1)); fs.renameSync(SALVATE + '.tmp', SALVATE);
  });
  fila = lavoro.catch(() => {}); return lavoro;
}

/* ---------------- server ---------------- */
const NOSTRI = [`127.0.0.1:${PORTA}`, `localhost:${PORTA}`];
const manda = (res, codice, corpo, tipo = 'application/json; charset=utf-8') => {
  res.writeHead(codice, { 'Content-Type': tipo, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'self'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'" });
  res.end(typeof corpo === 'string' || Buffer.isBuffer(corpo) ? corpo : JSON.stringify(corpo));
};
const errore = (codice, messaggio) => Object.assign(Error(messaggio), { codice });
async function corpo(req) {
  if (!/^application\/json\b/.test(req.headers['content-type'] || '')) throw errore(415, 'serve JSON');
  const pezzi = []; let n = 0;
  for await (const p of req) { n += p.length; if (n > 16384) throw errore(413, 'troppo lungo'); pezzi.push(p); }
  try { const d = JSON.parse(Buffer.concat(pezzi).toString('utf8')); if (d && typeof d === 'object') return d; } catch { /* sotto */ }
  throw errore(400, 'JSON non valido');
}
const stringa = (v, max = 1000) => { if (v === undefined || v === null) return ''; if (typeof v !== 'string' || v.length > max) throw errore(400, 'campo non valido'); return v; };

async function rispondi(req, res) {
  const { host, origin } = req.headers;
  if (!NOSTRI.includes(host) || (origin && !NOSTRI.some(h => origin === 'http://' + h))) return manda(res, 403, { errore: 'richiesta rifiutata' });
  const via = req.url.split('?')[0];
  if (req.method === 'GET') {
    if (via === '/') return manda(res, 200, fs.readFileSync(path.join(qui, 'revisione-frasi.html')), 'text/html; charset=utf-8');
    if (via === '/dati') {
      const { frasi, personaggi } = await elenco(); let segnalate = {}, avviso = null;
      try { segnalate = leggiJson(SEGNALATE); } catch { avviso = 'Il file delle frasi segnalate non si legge: per ora non le vedi in evidenza.'; }
      return manda(res, 200, { frasi, personaggi, segnalate, salvate: leggiJson(SALVATE), avviso });
    }
    const ritratto = /^\/ritratti\/([a-z]+)\.webp$/.exec(via);
    if (ritratto) {
      const f = path.join(radice, 'ritratti', ritratto[1] + '.webp');
      return fs.existsSync(f) ? manda(res, 200, fs.readFileSync(f), 'image/webp') : manda(res, 404, { errore: 'manca' });
    }
    if (via.startsWith('/voce/')) {
      const { audio } = await elenco(), v = audio.get(via.slice(6)); if (!v) return manda(res, 404, { errore: 'voce non registrata' });
      return manda(res, 200, Buffer.from(voci(v[0])[v[1]][v[2] || 0], 'base64'), 'audio/mpeg');
    }
  }
  if (req.method === 'POST' && via === '/pronuncia') {
    const d = await corpo(req), { pronuncia } = await modulo('pronuncia.mjs');
    return manda(res, 200, { pronuncia: pronuncia(stringa(d.testo)) });
  }
  if (req.method === 'POST' && via === '/salva') {
    const d = await corpo(req), id = stringa(d.id, 120), f = (await elenco()).frasi.find(f => f.id === id);
    if (!f) throw errore(400, 'frase sconosciuta');
    if (d.stato === null) { await scrivi(id, null); return manda(res, 200, { voce: null }); }
    if (!STATI.includes(d.stato)) throw errore(400, 'stato non valido');
    const voce = { stato: d.stato, originale: stringa(d.originale) || f.testo, testo: stringa(d.testo), pronuncia: f.haPronuncia ? stringa(d.pronuncia) : '', nota: stringa(d.nota), quando: new Date().toISOString() };
    await scrivi(id, voce); return manda(res, 200, { voce });
  }
  manda(res, 404, { errore: 'non esiste' });
}

http.createServer((req, res) => rispondi(req, res).catch(e => {
  if (!e.codice) console.error(e.message);
  manda(res, e.codice || 500, { errore: e.codice ? e.message : 'errore del server: ' + e.message });
})).listen(PORTA, '127.0.0.1', () => console.log(`Revisione delle frasi: apri http://127.0.0.1:${PORTA}  (per chiudere: Ctrl+C)`))
  .on('error', e => { console.error(e.code === 'EADDRINUSE' ? `La porta ${PORTA} è occupata: forse è già aperto. Prova http://127.0.0.1:${PORTA}` : e.message); process.exit(1); });
