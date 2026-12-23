/* Musiche, effetti e voci. I suoni stanno in suoni/*.js come testo base64, così si caricano anche col doppio clic (file://).
   Nome del suono sconosciuto o non ancora pronto = silenzio, mai un errore: il gioco non aspetta l'audio. */
(() => {
'use strict';
const PF = globalThis.PF = globalThis.PF || {}, caso = (a, b) => a + Math.random() * (b - a);
let ctx = null, uscita, bus = {}, abbassa, muto = false; const livelli = { musica: 0.7, effetti: 0.75, voci: 1 };
const pronti = { effetti: {}, voci: {} };

/* ---------------- lettura ---------------- */
const byte = t => { const s = atob(t), b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); return b.buffer; };
/* pochi lettori per tutti: Safari apre un filo di lavoro per ognuno, e uno per suono voleva dire un centinaio di fili insieme */
const lettori = []; let turno = 0;
const lettore = () => lettori[turno = (turno + 1) % 4] || (lettori[turno] = new (globalThis.OfflineAudioContext || globalThis.webkitOfflineAudioContext)(2, 1, 44100));
const decodifica = t => new Promise((si, no) => { const p = lettore().decodeAudioData(byte(t), si, no); if (p && p.catch) p.catch(no); });
/* alcuni browser lasciano qualche centesimo di silenzio in testa agli mp3: il colpo deve partire subito */
function attacco(b) { const x = b.getChannelData(0); let m = 0; for (const v of x) { const a = Math.abs(v); if (a > m) m = a; } let i = 0; while (i < x.length && Math.abs(x[i]) < m * 0.03) i++; return Math.max(0, i / b.sampleRate - 0.003); }
/* volume percepito di una voce: media delle sole parti in cui si parla. Serve a portarle tutte alla stessa altezza, sopra la musica */
const VOCE = 0.2, SOTTO = 0.65;
function pareggia(b) { const x = b.getChannelData(0), P = Math.round(b.sampleRate * 0.05), q = []; for (let i = 0; i + P <= x.length; i += P) { let s = 0; for (let k = 0; k < P; k++) s += x[i + k] ** 2; q.push(s / P); } const m = Math.max(0, ...q), v = q.filter(s => s > m * 0.01); if (!v.length) return 1; return Math.max(0.6, Math.min(2.2, VOCE / Math.sqrt(v.reduce((a, s) => a + s, 0) / v.length))); }
async function apri(elenco) { const l = []; for (const t of elenco) try { const b = await decodifica(t); l.push({ b, da: attacco(b) }); } catch (e) { console.warn('Suono non leggibile', e); } return l; }
/* gli effetti si leggono in sottofondo appena parte il gioco; le voci quando un lottatore viene scelto */
async function prepara() {
  const S = PF.suoni || {}; await Promise.all(Object.entries(S.effetti || {}).map(async ([n, l]) => { pronti.effetti[n] = await apri(l); }));
}
/* si tengono aperte le voci degli ultimi quattro lottatori: ognuna occupa una ventina di MB */
const aperte = new Map();
function apriVoce(id) {
  let p = aperte.get(id); if (p) aperte.delete(id); else p = scarica('voce-' + id).then(async () => { const v = {}; await Promise.all(Object.entries(PF.suoni['voce-' + id]).map(async ([k, l]) => { v[k] = await apri(l); for (const s of v[k]) s.g = pareggia(s.b); })); pronti.voci[id] = v; });
  aperte.set(id, p); while (aperte.size > 4) { const v = aperte.keys().next().value; aperte.delete(v); delete pronti.voci[v]; } return p.catch(e => { aperte.delete(id); console.warn(e.message); });
}

/* ---------------- uscita ---------------- */
/* i browser fanno partire l'audio solo dopo un tasto o un clic: si chiama a ogni comando, costa niente */
/* su iPhone, dopo una telefonata o Siri, l'audio non è "suspended" ma "interrupted": va ripreso anche da lì */
const riprendi = () => ctx.resume().catch(() => {});
function avvia() {
  if (!ctx) { const C = globalThis.AudioContext || globalThis.webkitAudioContext; if (!C) return; ctx = new C();
    /* la musica non passa dal limitatore di colpi e voci: altrimenti ogni grido la schiaccia e sembra sparire */
    uscita = ctx.createGain(); uscita.gain.value = muto ? 0 : 1; const tetto = ctx.createDynamicsCompressor(); tetto.threshold.value = -1.5; tetto.knee.value = 0; tetto.ratio.value = 20; tetto.attack.value = 0.001; tetto.release.value = 0.06; uscita.connect(tetto); tetto.connect(ctx.destination);
    const limite = ctx.createDynamicsCompressor(); limite.threshold.value = -9; limite.knee.value = 6; limite.ratio.value = 8; limite.attack.value = 0.002; limite.release.value = 0.12; const misura = ctx.createGain(); misura.gain.value = 0.72; limite.connect(misura); misura.connect(uscita); abbassa = ctx.createGain(); abbassa.connect(uscita);
    for (const k of Object.keys(livelli)) { bus[k] = ctx.createGain(); bus[k].gain.value = livelli[k]; bus[k].connect(k === 'musica' ? abbassa : limite); }
    document.addEventListener('visibilitychange', () => { document.hidden ? ctx.suspend().catch(() => {}) : riprendi(); }); }
  if (ctx.state !== 'running' && !document.hidden) riprendi();
}
function volumi(v) { for (const k of Object.keys(livelli)) if (k in v) { livelli[k] = v[k]; if (bus[k]) bus[k].gain.setTargetAtTime(v[k], ctx.currentTime, 0.03); } }
function silenzia() { muto = !muto; if (uscita) uscita.gain.setTargetAtTime(muto ? 0 : 1, ctx.currentTime, 0.02); return muto; }
function suona(s, dove, { volume = 1, passo = 1, lato = 0 } = {}) {
  const n = ctx.createBufferSource(), g = ctx.createGain(); n.buffer = s.b; n.playbackRate.value = passo; g.gain.value = volume; n.connect(g);
  if (lato && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = Math.max(-0.7, Math.min(0.7, lato)); g.connect(p); p.connect(dove); } else g.connect(dove); n.start(0, s.da); return { n, g, s: (s.b.duration - s.da) / passo };
}
const attivo = () => ctx && ctx.state === 'running';
const ultimi = {}; function pesca(l, chiave) { if (!l || !l.length) return null; let i = Math.floor(Math.random() * l.length); if (l.length > 1 && i === ultimi[chiave]) i = (i + 1) % l.length; ultimi[chiave] = i; return l[i]; }

/* ---------------- effetti ---------------- */
const FISSI = { gong: 1, tempo: 1, perfetto: 1, campana: 1, menu: 1, conferma: 1, colpodigrazia: 1 }, recenti = {};
function effetto(nome, { lato = 0, volume = 1 } = {}) {
  if (!attivo()) return; const s = pesca(pronti.effetti[nome], nome); if (!s) return; if (ctx.currentTime - (recenti[nome] || -1) < 0.03) return; recenti[nome] = ctx.currentTime;
  suona(s, bus.effetti, { lato, volume: volume * (FISSI[nome] ? 1 : caso(0.88, 1)), passo: FISSI[nome] ? 1 : caso(0.94, 1.07) });
}

/* ---------------- voci ---------------- */
/* Una bocca a testa: un grido non copre una frase, una frase non copre il grido del KO */
const GRADI = { leggero: 1, ahi: 2, forte: 2, presa: 3, ride: 3, frase: 4, speciale: 5, ko: 6 }, bocche = {}, respiro = {};
const trova = (id, k) => (pronti.voci[id] || {})[k];
function voce(posto, id, chiave, { lato = 0 } = {}) {
  if (chiave === 'speciale' && !trova(id, chiave)) chiave = 'forte';   // grido della speciale non ancora registrato
  if (!attivo()) return false; const s = pesca(trova(id, chiave), id + chiave); if (!s) return false; const grado = GRADI[chiave] || GRADI.frase, ora = ctx.currentTime, b = bocche[posto];
  if (b && ora < b.fine && b.grado > grado) return false; if (grado < 3 && ora < (respiro[posto] || 0)) return false; zittisci(posto);
  const v = suona(s, bus.voci, { lato, volume: s.g || 1 }); bocche[posto] = { ...v, grado, inizio: ora, fine: ora + v.s }; respiro[posto] = ora + v.s + 1.4;   // fra un grido piccolo e l'altro si riprende fiato
  if (grado === 4 || grado === 5) { const g = abbassa.gain; g.cancelScheduledValues(ora); g.setTargetAtTime(SOTTO, ora, 0.06); g.setTargetAtTime(1, ora + v.s, 0.25); } return true;
}
function zittisci(posto) { for (const p of posto === undefined ? Object.keys(bocche) : [posto]) { const b = bocche[p]; if (b && ctx.currentTime < b.fine) { b.g.gain.setTargetAtTime(0, ctx.currentTime, 0.015); b.n.stop(ctx.currentTime + 0.08); if (posto === undefined) { abbassa.gain.cancelScheduledValues(ctx.currentTime); abbassa.gain.setTargetAtTime(1, ctx.currentTime, 0.1); } } delete bocche[p]; } }
/* durata in secondi di una frase, 0 se non c'è */
const durata = (id, frase) => { const l = trova(id, frase); return l && l[0] && livelli.voci > 0 ? l[0].b.duration - l[0].da : 0; };

/* ---------------- musiche ---------------- */
/* secondi in cui la ripetizione si salda: calcolati sul brano, non toccarli senza rifare il file */
const SALDATURE = { titoli: [54.0617, 116.26], incontro: [72.3984, 132.77], perso: [36.9899, 73.403], vinto: [15.0644, 35.32] };
const brani = new Map(); let voluta = null, corrente = null;
const RADICE = typeof document !== 'undefined' && document.currentScript ? new URL('../', document.currentScript.src).href : '';
const scarica = nome => new Promise((si, no) => { if ((PF.suoni || {})[nome]) return si(); const s = document.createElement('script'); s.src = RADICE + 'suoni/' + nome + '.js'; s.onload = si; s.onerror = () => no(Error('Manca suoni/' + nome + '.js')); document.head.append(s); });
/* un brano aperto occupa decine di MB: se ne tengono due, quello che suona e l'ultimo */
function brano(nome) { let p = brani.get(nome); if (p) brani.delete(nome); else p = scarica('musica-' + nome).then(() => decodifica(PF.suoni['musica-' + nome])); brani.set(nome, p); while (brani.size > 2) brani.delete(brani.keys().next().value); return p; }
function musica(nome) {
  if (voluta === nome) return; voluta = nome; ferma(0.12); if (!nome) return;
  brano(nome).then(b => { if (voluta !== nome || !ctx) return; ferma(0.05); const n = ctx.createBufferSource(), g = ctx.createGain(); n.buffer = b; n.loop = true; [n.loopStart, n.loopEnd] = SALDATURE[nome]; n.connect(g); g.connect(bus.musica); n.start(); corrente = { n, g }; }).catch(e => { brani.delete(nome); if (voluta === nome) voluta = null; console.warn(e.message); });
}
function ferma(s) { if (!corrente) return; const { n, g } = corrente, t = ctx.currentTime; corrente = null; g.gain.setTargetAtTime(0, t, s / 3); n.stop(t + s + 0.1); }
/* poca vita: il brano accelera un po' */
function fretta(si) { if (corrente) corrente.n.playbackRate.setTargetAtTime(si ? 1.06 : 1, ctx.currentTime, 0.4); }
/* KO: il brano si affloscia come un disco fermato con la mano */
function crolla() { voluta = null; if (!corrente) return; const { n, g } = corrente, t = ctx.currentTime; corrente = null; n.playbackRate.cancelScheduledValues(t); n.playbackRate.setTargetAtTime(0.25, t, 0.35); g.gain.setTargetAtTime(0, t + 0.35, 0.18); n.stop(t + 1.4); }

PF.audio = { prepara, apriVoce, avvia, volumi, silenzia, effetto, voce, zittisci, durata, musica, fretta, crolla, scalda: n => brano(n).catch(() => {}), get stato() { return { ctx: ctx && ctx.state, voluta, suona: !!corrente, effetti: Object.keys(pronti.effetti).length, voci: Object.keys(pronti.voci).map(k => k + ':' + Object.keys(pronti.voci[k]).length), brani: [...brani.keys()] }; }, get nodi() { return { ctx, uscita, bus }; } };
})();
