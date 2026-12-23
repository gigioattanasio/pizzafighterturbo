/* Genera effetti e voci con ElevenLabs e li impacchetta in suoni/*.js (testo base64, così il gioco si apre col doppio clic).
   La chiave NON sta qui: si passa con la variabile d'ambiente ELEVENLABS_API_KEY.
     ELEVENLABS_API_KEY=... node strumenti/suoni.mjs genera [filtro]   scarica i suoni che mancano in .claude/suoni/ (solo locale)
     node strumenti/suoni.mjs impacchetta                              li rifila, li porta a volume e scrive suoni/*.js
   Le musiche (musica-*.mp3) si mettono a mano in .claude/suoni/. Serve ffmpeg. */
import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process'; import { fileURLToPath } from 'node:url'; import { createRequire } from 'node:module'; import { pronuncia } from './pronuncia.mjs';
const radice = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), GREZZI = path.join(radice, '.claude/suoni'), USCITA = path.join(radice, 'suoni');
const secco = ', dry, close, arcade fighting game sound effect, no music, no voice';

/* nome: [descrizione, secondi, quante varianti, volume di picco 0..1] */
export const EFFETTI = {
  leggero: ['single quick light punch impact, snappy body hit' + secco, 0.5, 3, 0.62],
  medio: ['single solid punch impact, meaty thud with crack' + secco, 0.6, 3, 0.78],
  forte: ['single huge heavy punch impact, deep bass thump and bone crack, exaggerated' + secco, 0.9, 3, 0.95],
  schiaffo: ['single loud wet slap of pizza dough on a face, comedic' + secco, 0.5, 3, 0.7],
  parata: ['single blocked punch, dull forearm guard thud' + secco, 0.5, 2, 0.6],
  aria1: ['single very short fast fist whoosh, light swing' + secco, 0.5, 2, 0.35],
  aria2: ['single fast kick whoosh, medium air swing' + secco, 0.5, 2, 0.42],
  aria3: ['single heavy wide arm swing whoosh, deep air movement' + secco, 0.7, 2, 0.5],
  presa: ['grabbing clothes and apron cloth firmly, short fabric snatch' + secco, 0.5, 2, 0.6],
  sciolta: ['two fighters break apart, sharp parry clash with short metallic pan ring' + secco, 0.7, 1, 0.6],
  tonfo: ['heavy body falling flat on wet stone pavement, single thud' + secco, 0.8, 2, 0.85],
  salto: ['quick jump off stone ground, shoe scuff and cloth flap' + secco, 0.5, 1, 0.32],
  atterra: ['loud heavy footstep landing on stone pavement, single impact' + secco, 0.5, 2, 0.42],
  scatto: ['quick dash, shoes skidding on stone, short whoosh' + secco, 0.5, 1, 0.42],
  forno: ['wood fired pizza oven flame flaring up with quick sizzle, power charging' + secco, 1.0, 1, 0.6],
  esplosione: ['fiery explosive shockwave burst, deep boom with flames and crust crackle' + secco, 1.5, 1, 1],
  lancio: ['throwing a spinning pizza through the air, fast spinning whoosh' + secco, 0.7, 1, 0.55],
  spiaccica: ['hot pizza splats on a body, juicy tomato splat with slap' + secco, 0.7, 2, 0.75],
  forbici: ['single sharp metal scissors snip, big steel blades, fast and crisp' + secco, 0.5, 2, 0.6],
  pala: ['long wooden pole spinning fast, one quick heavy swoosh' + secco, 0.5, 2, 0.5],
  mattone: ['clay brick smashing and shattering into pieces on impact, crumbling debris' + secco, 0.9, 1, 0.85],
  colla: ['big blob of wet sticky dough splat, gooey squelch' + secco, 0.7, 1, 0.7],
  fuoco: ['small burst of fire igniting on stone with crackle and sizzle' + secco, 1.1, 1, 0.65],
  campana: ['single boxing ring bell strike, bright, short decay, no music, no voice', 1.4, 1, 0.55],
  colpodigrazia: ['epic final knockout blow, massive slow motion impact with deep sub bass drop and long tail, arcade fighting game, no music, no voice', 2.4, 1, 1],
  gong: ['loud epic taiko drum impact, deep boom, big hit', 1.4, 1, 0.7],
  tempo: ['deep gong strike, time is up, arcade fighting game', 1.8, 1, 0.6],
  perfetto: ['short bright sparkling triumphant chime, perfect win, arcade fighting game', 1.3, 1, 0.5],
  carica: ['short bright power up shimmer, arcade fighting game', 0.7, 1, 0.45],
  sconti: ['single loud wooden block knock, sharp, dry, no music', 0.5, 1, 0.45],
  menu: ['single tiny soft wooden click, user interface', 0.5, 1, 0.3],
  conferma: ['single loud bright ding on a metal pan, confirmation, no music', 0.5, 1, 0.45],
  ooh: ['outdoor crowd of forty people in an Italian square reacts with a short excited "ooooh", no music', 1.8, 2, 0.5],
  esulta: ['outdoor crowd of forty people in an Italian square cheers, claps and whistles loudly, no music', 3.5, 1, 0.55],
};

/* Voci di libreria con accento napoletano: nessuna voce clonata e nessuna imitazione di persone vere.
   Sono tre in tutto: "altezza" le rende più acute o più gravi, così ogni lottatore ha la sua. Le grida qui sono già scritte come si dicono. */
const EDDY = '9EBC4nR8Ez9R9MFRcOx1', PIERPAOLO = '8CLJkNes8MkQ6m3v3ywu', RAF = '6HCIm4JAL5AF0sSi7qZd';
export const VOCI = {
  cosmico: { voce: PIERPAOLO, altezza: 0.8, eco: true, tono: '[deep, booming, godlike, slow]', grida: {
    leggero: ['Ah!', 'Pòlvere!', 'Oh!'], forte: ['Mortàl!', 'Supplicàte!', 'Brìciol!'], presa: ['Vién int o buco nir!'], speciale: ['Pioggia planetaria!'], ahi: ['Hmm!', 'Ah!', 'Impossìbile!'], ko: ['Nooo, o còsmo!'], ride: ['Ah ah ah ah!'] } },
  porzione: { voce: EDDY, altezza: 1, tono: '[shouting, cheerful]', grida: {
    leggero: ['Eh!', 'Uè!', 'Tiè!'], forte: ['Pìgliat a chest!', 'Tiè, magna!', 'Iamm!'], presa: ['Vién accà!'], speciale: ['Cornicione atòmico!'], ahi: ['Ahia!', 'Uh!', 'Uà!'], ko: ['Aaaaah!'], ride: ['Ah ah ah!'] } },
  tramontoscuro: { voce: PIERPAOLO, altezza: 0.96, tono: '[shouting, stern old man]', grida: {
    leggero: ['Eh!', 'Oplà!', 'Tò!'], forte: ['Assèttat!', 'Guagliò!', 'Tiè, pòrtat a chest!'], presa: ['Addò vai?'], speciale: ['Portafoglio volante!'], ahi: ['Ahi!', 'Uff!', 'Marònna!'], ko: ['Nooooo!'], ride: ['Eh eh eh!'] } },
  capuozzo: { voce: RAF, altezza: 1.07, tono: '[excited, fast, like a live streamer]', grida: {
    leggero: ['Zac!', 'Uè!', 'Tà!'], forte: ['Tagliàt!', 'Guarda in camera!', 'Iamm ià!'], presa: ['Facìmmece nu selfie!'], speciale: ['Taglio in diretta!'], ahi: ['Ahia!', 'Oh!', 'Uà, uà!'], ko: ['Nooo, a dirétta!'], ride: ['Ah ah ah!'] } },
  martucciello: { voce: RAF, altezza: 0.94, tono: '[precise, smug professor]', grida: {
    leggero: ['Eh!', 'Op!', 'Prova uno!'], forte: ['Dimostràt!', 'Forza per massa!', 'Iamm!'], presa: ['Campìone preso!'], speciale: ['Impasto appiccicoso!'], ahi: ['Ahi!', 'Uh!', 'Errore!'], ko: ['Nooo, i calcoli!'], ride: ['Eh eh eh!'] } },
  sustanco: { voce: EDDY, altezza: 1.1, tono: '[very enthusiastic show host]', grida: {
    leggero: ['E uno!', 'Uè!', 'Olè!'], forte: ['Passo due!', 'Guarda cà!', 'Iamm bell!'], presa: ['Vién in cucina!'], speciale: ['Pizza coi fiocchi!'], ahi: ['Ahia!', 'Uh!', 'Taglia, taglia!'], ko: ['Aaaah, stop!'], ride: ['Ah ah ah ah!'] } },
  pepe: { voce: PIERPAOLO, altezza: 1.08, tono: '[calm, solemn, confident]', grida: {
    leggero: ['Hm!', 'Eh!', 'Sciò!'], forte: ['Respira!', 'Silenzio!', 'Accussì!'], presa: ['Piano piano.'], speciale: ['Pala rotante!'], ahi: ['Hmf!', 'Ah!', 'Uh!'], ko: ['Aaaah...'], ride: ['Eh eh.'] } },
  forgillo: { voce: RAF, altezza: 1.0, tono: '[ceremonious, flattering, theatrical]', grida: {
    leggero: ['Prego!', 'Uè!', 'Eh!'], forte: ['Con permesso!', 'Omaggio!', 'Tiè, eccellenza!'], presa: ['Permettete?'], speciale: ['Pizza con dedica!'], ahi: ['Ahia!', 'Oh!', 'Ma comm!'], ko: ['Eccellenzaaaa!'], ride: ['Ah ah ah!'] } },
  tigriello: { voce: EDDY, altezza: 0.88, tono: '[rough, gruff construction foreman, shouting]', grida: {
    leggero: ['Eh!', 'Oh issa!', 'Tò!'], forte: ['Mo te fràvec!', 'Levàteve a nanz!', 'Iamm, fatica!'], presa: ['Vién cà, tu!'], speciale: ['Mattone a volo!'], ahi: ['Ahi!', 'Uff!', 'Mannàgg!'], ko: ['Aaaaargh!'], ride: ['Ah ah ah!'] } },
};
const TONI = { leggero: '[shouting]', forte: '[shouting]', presa: '[shouting]', speciale: '[screaming]', ahi: '[in pain]', ko: '[screaming in pain, falling]', ride: '[laughs loudly]' };
const require = createRequire(import.meta.url); globalThis.PF = globalThis.PF || {}; globalThis.window = globalThis;
require('../js/roster.js');
const roster = () => PF.roster.CHARS;
/* elenco completo: ogni frase del copione ha la sua voce, con chiave uguale al testo mostrato */
export function copione() {
  const l = []; for (const [n, d] of Object.entries(EFFETTI)) for (let i = 0; i < d[2]; i++) l.push({ file: `effetto-${n}-${i}`, tipo: 'effetto', nome: n, testo: d[0], secondi: d[1], picco: d[3] });
  for (const [id, v] of Object.entries(VOCI)) {
    for (const [k, t] of Object.entries(v.grida)) t.forEach((x, i) => l.push({ file: `voce-${id}-${k}-${i}`, tipo: 'voce', id, chiave: k, testo: `${TONI[k]} ${x}`, voce: v.voce, altezza: v.altezza, eco: v.eco, picco: 0.9 }));
    const c = roster().find(c => c.id === id), q = c.quotes; for (const k of ['intro', 'win', 'lose', 'hit', 'taunt']) [].concat(q[k]).forEach((x, i) => l.push({ file: `voce-${id}-frase-${k}-${i}`, tipo: 'voce', id, frase: x, testo: `${v.tono} ${pronuncia(x)}`, voce: v.voce, altezza: v.altezza, eco: v.eco, picco: 0.85 }));
    /* sfida a parole: lo sfottò verso ogni altro lottatore con voce, la risposta giusta al suo, e quelle sbagliate (uguali per tutti: una volta sola) */
    const no = new Set(), dice = (nome, x, tono) => l.push({ file: `voce-${id}-sfida-${nome}`, tipo: 'voce', id, frase: x, testo: `${tono} ${pronuncia(x)}`, voce: v.voce, altezza: v.altezza, eco: v.eco, picco: 0.85 });
    for (const altro of Object.keys(VOCI)) if (altro !== id) { const suo = PF.roster.getInsult(altro, id); dice(altro + '-i', PF.roster.getInsult(id, altro).i, v.tono); dice(altro + '-ok', suo.ok, v.tono); no.add(suo.n1).add(suo.n2); }
    for (const x of no) dice('no' + PF.roster.WRONG_POOL.indexOf(x), x, '[hesitant, embarrassed]');
  } return l;
}
async function genera(filtro) {
  const chiave = process.env.ELEVENLABS_API_KEY; if (!chiave) throw Error('Manca ELEVENLABS_API_KEY'); fs.mkdirSync(GREZZI, { recursive: true }); let costo = 0;
  const coda = copione().filter(v => (!filtro || new RegExp(filtro).test(v.file)) && !fs.existsSync(path.join(GREZZI, v.file + '.mp3'))); console.log('Da generare:', coda.length, 'caratteri:', coda.reduce((s, v) => s + v.testo.length, 0)); if (process.env.PROVA) return;
  const uno = async v => {
    const [via, corpo] = v.tipo === 'effetto' ? ['sound-generation', { text: v.testo, duration_seconds: v.secondi, prompt_influence: 0.5 }] : ['text-to-speech/' + v.voce, { text: v.testo, model_id: 'eleven_v3', language_code: 'it', voice_settings: { stability: 0 } }];
    for (let k = 0; k < 4; k++) { const r = await fetch(`https://api.elevenlabs.io/v1/${via}?output_format=mp3_44100_128`, { method: 'POST', headers: { 'xi-api-key': chiave, 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) });
      if (r.ok) { costo += +r.headers.get('character-cost') || 0; fs.writeFileSync(path.join(GREZZI, v.file + '.mp3'), Buffer.from(await r.arrayBuffer())); return; }
      const t = (await r.text()).slice(0, 200); if (r.status !== 429 && r.status < 500) throw Error(v.file + ': ' + r.status + ' ' + t); await new Promise(s => setTimeout(s, 1500 * (k + 1))); } throw Error(v.file + ': troppi tentativi'); };
  await Promise.all([0, 1, 2].map(async () => { while (coda.length) { const v = coda.shift(); try { await uno(v); } catch (e) { console.error(e.message); } } })); console.log('Crediti usati:', costo);
}
const ff = (...a) => execFileSync('ffmpeg', ['-y', '-v', 'error', ...a], { maxBuffer: 1 << 28 });
/* un grido è un colpo solo: si tiene il pezzo più forte, senza versi e pause prima o dopo */
function soloGrido(x, pausa) {
  const P = 441, n = Math.floor(x.length / P), e = []; for (let i = 0; i < n; i++) { let q = 0; for (let k = 0; k < P; k++) q += x[i * P + k] ** 2; e.push(Math.sqrt(q / P)); } const m = Math.max(...e), pezzi = [];
  for (let i = 0; i < n; i++) if (e[i] > m * 0.09) { const u = pezzi.at(-1); if (u && i - u[1] < pausa) { u[1] = i; u[2] += e[i]; } else pezzi.push([i, i, e[i]]); }
  const [a, z] = pezzi.sort((p, q) => q[2] - p[2])[0]; return x.slice(Math.max(0, a - 2) * P, Math.min(n, z + 7) * P);
}
/* nelle frasi le pause lunghe si accorciano: a schermo il ritmo dev'essere svelto */
function senzaPause(x) {
  const P = 441, n = Math.floor(x.length / P), e = []; for (let i = 0; i < n; i++) { let q = 0; for (let k = 0; k < P; k++) q += x[i * P + k] ** 2; e.push(Math.sqrt(q / P)); } const m = Math.max(...e) * 0.04, tieni = []; let muti = 0;
  for (let i = 0; i < n; i++) { muti = e[i] < m ? muti + 1 : 0; tieni.push(muti <= 28); } const y = []; for (let i = 0; i < n; i++) if (tieni[i]) { const taglio = i && !tieni[i - 1]; for (let k = 0; k < P; k++) y.push(x[i * P + k] * (taglio ? k / P : 1)); } return Float32Array.from(y);
}
/* legge il suono, taglia il silenzio all'inizio e alla fine, porta il picco al valore voluto */
function rifila(f, picco, coda, grido) {
  const b = ff('-i', f, '-ac', '1', '-ar', '44100', '-f', 'f32le', '-'), tutto = new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)), x = grido > 0 ? soloGrido(tutto, grido) : grido < 0 ? senzaPause(tutto) : tutto; let m = 0; for (const v of x) m = Math.max(m, Math.abs(v));
  let a = 0, z = x.length - 1; while (a < z && Math.abs(x[a]) < m * 0.04) a++; while (z > a && Math.abs(x[z]) < m * 0.015) z--; a = Math.max(0, a - 90); z = Math.min(x.length, z + coda);
  const y = x.slice(a, z), n = y.length, s = Math.min(1800, n >> 2); for (let i = 0; i < n; i++) y[i] *= picco / m; for (let i = 0; i < 60; i++) y[i] *= i / 60; for (let i = 0; i < s; i++) y[n - 1 - i] *= i / s; return y;
}
function impacchetta() {
  fs.mkdirSync(USCITA, { recursive: true }); const tmp = path.join(GREZZI, '.tmp.mp3'), pacchi = { effetti: {} }, secondi = {};
  for (const v of copione()) { const f = path.join(GREZZI, v.file + '.mp3'); if (!fs.existsSync(f)) { console.warn('manca', v.file); continue; } const y = rifila(f, v.picco, v.tipo === 'voce' ? 1500 : 400, v.frase ? -1 : !v.chiave ? 0 : /leggero|ahi/.test(v.chiave) ? 28 : 70);
    execFileSync('ffmpeg', ['-y', '-v', 'error', '-f', 'f32le', '-ar', '44100', '-ac', '1', '-i', '-', '-map_metadata', '-1', ...(v.altezza && v.altezza !== 1 ? ['-af', `asetrate=${Math.round(44100 * v.altezza)},aresample=44100,atempo=${(1 / v.altezza).toFixed(4)}` + (v.eco ? ',aecho=0.8:0.6:70|130:0.35|0.2' : '')] : []), '-c:a', 'libmp3lame', '-b:a', v.tipo === 'voce' ? '64k' : '80k', tmp], { input: Buffer.from(y.buffer) }); const d = fs.readFileSync(tmp).toString('base64');
    secondi[v.file] = +(y.length / 44100).toFixed(2); if (v.tipo === 'effetto') (pacchi.effetti[v.nome] ||= []).push(d); else { const p = pacchi['voce-' + v.id] ||= {}; (p[v.frase || v.chiave] ||= []).push(d); } }
  for (const m of ['titoli', 'incontro', 'perso', 'vinto']) { const f = path.join(GREZZI, `musica-${m}.mp3`); if (fs.existsSync(f)) pacchi['musica-' + m] = fs.readFileSync(f).toString('base64'); }
  fs.rmSync(tmp, { force: true }); for (const [n, d] of Object.entries(pacchi)) { fs.writeFileSync(path.join(USCITA, n + '.js'), `/* Generato da strumenti/suoni.mjs: non modificare a mano */\n((globalThis.PF = globalThis.PF || {}).suoni = PF.suoni || {})[${JSON.stringify(n)}] = ${JSON.stringify(d)};\n`); console.log(n, (fs.statSync(path.join(USCITA, n + '.js')).size / 1024 | 0) + ' KB'); }
  console.log(Object.entries(secondi).filter(([k]) => /^voce/.test(k)).map(([k, v]) => k.slice(5) + ' ' + v).join(', '));
}
if (process.argv[2] === 'genera') await genera(process.argv[3]); else if (process.argv[2] === 'impacchetta') impacchetta(); else if (process.argv[2] === 'elenco') console.log(copione().map(v => v.file + '\t' + (v.frase || v.testo)).join('\n'));
