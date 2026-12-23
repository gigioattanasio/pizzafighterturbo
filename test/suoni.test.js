const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const radice = path.join(__dirname, '..'), leggi = f => fs.readFileSync(path.join(radice, f), 'utf8');
globalThis.window = globalThis.window || globalThis; require('../js/roster.js'); const PF = globalThis.PF; require('../js/motore/dati.js'); const TUTTI = Object.keys(PF.lottatori); for (const f of ['effetti', ...TUTTI.map(n => 'voce-' + n)]) require('../suoni/' + f + '.js');
const gioco = leggi('js/gioco.js'), audio = leggi('js/audio.js');
const mp3 = t => { const b = Buffer.from(t, 'base64'); return b.length > 500 && (b.subarray(0, 3).toString() === 'ID3' || b[0] === 0xff); };

/* grida cambiate e non ancora registrate: intanto si sente quello del colpo forte */
const DA_REGISTRARE = { sustanco: ['speciale'] };
test('ogni lottatore ha tutte le grida e la frase di presentazione', () => {
  assert.equal(TUTTI.length, 9); for (const id of TUTTI) { const v = PF.suoni['voce-' + id]; for (const k of ['leggero', 'forte', 'presa', 'speciale', 'ahi', 'ko', 'ride']) if (!(DA_REGISTRARE[id] || []).includes(k)) assert.ok(v[k] && v[k].every(mp3), `${id}: manca il grido ${k}`); const f = PF.roster.CHARS.find(c => c.id === id).quotes.intro[0]; assert.ok(v[f] && v[f].every(mp3), `${id}: manca la voce di «${f}»`); }
});
test('ogni voce registrata corrisponde a una frase ancora nel copione', () => {
  const grida = ['leggero', 'forte', 'presa', 'speciale', 'ahi', 'ko', 'ride']; for (const id of TUTTI) { const q = PF.roster.CHARS.find(c => c.id === id).quotes, frasi = new Set([...grida, ...PF.roster.WRONG_POOL, ...Object.values(q).flat()]); for (const a of TUTTI) if (a !== id) { frasi.add(PF.roster.getInsult(id, a).i); frasi.add(PF.roster.getInsult(a, id).ok); } for (const f in PF.suoni['voce-' + id]) assert.ok(frasi.has(f), `${id}: voce di troppo «${f}»`); }
});
test('ogni effetto chiamato dal gioco esiste', () => {
  const nomi = new Set(['aria1', 'aria2', 'aria3', 'leggero', 'medio', 'forte']); for (const m of gioco.matchAll(/\b(?:suono|da)\(([^()]*)\)/g)) for (const n of m[1].matchAll(/'([a-z]+\d?)'/g)) nomi.add(n[1]); nomi.delete('aria');
  assert.ok(nomi.size > 20); for (const n of nomi) assert.ok((PF.suoni.effetti[n] || []).every(mp3) && PF.suoni.effetti[n], 'manca ' + n);
});
test('le quattro musiche ci sono e hanno la saldatura', () => { for (const m of ['titoli', 'incontro', 'perso', 'vinto']) { assert.ok(fs.statSync(path.join(radice, 'suoni/musica-' + m + '.js')).size > 5e5); assert.match(audio, new RegExp(m + ': \\[[\\d.]+, [\\d.]+\\]')); } });
test('la presentazione dura quanto le frasi', () => { require('../js/motore/dati.js'); require('../js/motore/comandi.js'); require('../js/motore/lottatore.js'); require('../js/motore/incontro.js'); const i = new PF.Incontro({ introduzione: [150, 200] }); let n = 0; while (i.fase === 'intro' && n < 999) { i.passo(); n++; } assert.equal(n, 350); });
test('nessuna chiave e nessun dato di chi ha generato i suoni', () => { for (const f of ['strumenti/suoni.mjs', 'js/audio.js', 'js/gioco.js']) assert.doesNotMatch(leggi(f), /sk_[a-z0-9]{10}/); for (const m of ['titoli', 'incontro', 'perso', 'vinto']) { const t = leggi('suoni/musica-' + m + '.js'), b = Buffer.from(t.slice(t.indexOf('"] = "') + 6, -3), 'base64').subarray(0, 4000).toString('latin1'); assert.doesNotMatch(b, /TPE1|COMM|suno/i, m); } });
