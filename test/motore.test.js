'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
for (const f of ['motore/dati', 'motore/comandi', 'motore/lottatore', 'motore/incontro', 'motore/cpu', 'tasti']) require('../js/' + f);
const PF = globalThis.PF, R = PF.regole;

/* Un incontro già in fase di lotta, con i lottatori alla distanza voluta */
function incontro(dist = 2, opz = {}) { const i = new PF.Incontro({ intro: false, ...opz }); while (!i.siLotta) i.passo(); i.L[0].x = -dist / 2; i.L[1].x = dist / 2; return i; }
const riempi = f => { f.energia = R.cariche * R.tempoCarica; f.sbloccata = true; };
const gira = (i, n, a = {}, b = {}) => { const ev = []; for (let k = 0; k < n; k++) ev.push(...i.passo(typeof a === 'function' ? a(k) : a, typeof b === 'function' ? b(k) : b)); return ev; };
const finoA = (i, cond, max = 2000) => { let n = 0; while (!cond() && n++ < max) i.passo(); assert.ok(n < max, 'non succede entro ' + max + ' fotogrammi'); return n; };
const cpuControCpu = (seme, livello) => { const i = new PF.Incontro({ seme, intro: false }), c = i.L.map((f, k) => new PF.Cpu(f, livello, seme * 10 + k)); let n = 0, massimoSalto = 0, salto = 0; while (i.fase !== 'finito' && n++ < 40000) { i.passo(c[0].pensa(i), c[1].pensa(i)); salto = i.L[0].stato === 'aria' ? salto + 1 : 0; massimoSalto = Math.max(massimoSalto, salto); } return { i, massimoSalto }; };

test('salto: si stacca da terra, sale e torna libero', () => {
  const i = incontro(3); gira(i, 2, { su: 1 }); let alto = 0; for (let k = 0; k < 70; k++) { i.passo(); alto = Math.max(alto, i.L[0].y); }
  assert.ok(alto > 1 && alto < 1.6, 'altezza ' + alto); assert.equal(i.L[0].stato, 'fermo'); assert.equal(i.L[0].y, 0);
});
test('salto: si può colpire in aria una volta sola', () => {
  const i = incontro(3); gira(i, 1, { su: 1 }); gira(i, 12); gira(i, 2, { H: 1 }); assert.equal(i.L[0].mossa.id, 'aH'); gira(i, 60); assert.equal(i.L[0].stato, 'fermo');
});
for (const [nome, a] of [['insieme', k => ({ L: 1, M: 1 })], ['prima J poi K', k => ({ L: 1, M: k >= 2 })], ['prima K poi J', k => ({ M: 1, L: k >= 2 })]])
  test('presa con J+K ' + nome + ': parte la presa, non un colpo', () => { const i = incontro(0.7); const ev = gira(i, 12, a); assert.ok(ev.some(e => e.tipo === 'presa')); assert.equal(i.L[0].stato, 'presaEsegue'); });
test('presa: chi è afferrato può liberarsi, la parata no', () => {
  let i = incontro(0.7); gira(i, 7, { L: 1, M: 1 }); let ev = gira(i, 8, {}, { L: 1, M: 1 }); assert.ok(ev.some(e => e.tipo === 'sciolta')); assert.equal(i.L[1].vita, R.vita);
  i = incontro(0.7); ev = gira(i, 60, { L: 1, M: 1 }, { dx: 1 }); assert.ok(ev.some(e => e.tipo === 'colpo' && e.mossa === 'presa'));
});
test('KO su presa: il round si chiude e comincia il successivo', () => {
  const i = incontro(0.7); i.L[1].vita = 50; gira(i, 60, k => k < 3 ? { L: 1, M: 1 } : {}); assert.ok(i.L[1].ko); assert.equal(i.esiti.length, 1); assert.equal(i.esiti[0].modo, 'ko'); assert.equal(i.L[0].roundVinti, 1);
  finoA(i, () => i.siLotta && i.round === 2, 600);
});
test('KO in volo, su spazzata e in aria: il round si chiude sempre', () => {
  for (const tasti of [{ giu: 1, H: 1 }, { H: 1 }, { S: 1 }]) { const i = incontro(0.8); riempi(i.L[0]); i.L[1].vita = 20; gira(i, 40, tasti); assert.equal(i.esiti.length, 1, JSON.stringify(tasti)); }
});
test('tasti: nessun tasto ha due significati', () => {
  const tutti = [...PF.tasti.MAPPE.flatMap(m => Object.values(m)), ...Object.values(PF.tasti.GLOBALI)]; assert.equal(new Set(tutti).size, tutti.length);
});
const quarto = k => k < 4 ? { giu: 1 } : k < 8 ? { giu: 1, dx: 1 } : { dx: 1 };
test('speciale: la sequenza fatta adesso funziona', () => { const i = incontro(3); riempi(i.L[0]); gira(i, 10, quarto); gira(i, 2, { dx: 1, L: 1 }); assert.equal(i.L[0].mossa.id, 'speciale'); });
test('barra: da vuota la speciale non parte, la sequenza dà il pugno', () => {
  let i = incontro(3); const ev = gira(i, 20, k => k < 2 ? { S: 1 } : {}); assert.ok(ev.some(e => e.tipo === 'barraVuota')); assert.ok(!ev.some(e => e.tipo === 'speciale')); assert.equal(i.L[0].stato, 'fermo');
  i = incontro(3); gira(i, 10, quarto); gira(i, 2, { dx: 1, L: 1 }); assert.equal(i.L[0].mossa.id, 'L');
});
test('barra: si apre solo da piena, poi dà tre speciali e si richiude', () => {
  const i = incontro(4), f = i.L[0], C = R.tempoCarica, spara = () => { i.tempo = 3600; i.L[1].vita = R.vita; f.vai('fermo'); return gira(i, 4, k => k < 2 ? { S: 1 } : {}).some(e => e.tipo === 'speciale'); };
  i.tempo = 9999; f.energia = 2 * C + 5; assert.equal(spara(), false, 'due cariche senza averla mai riempita non bastano');
  f.energia = 3 * C - 1; assert.ok(gira(i, 1).some(e => e.tipo === 'barraPiena' && e.chi === 0)); assert.deepEqual([spara(), spara(), spara()], [true, true, true]); assert.equal(f.sbloccata, false); assert.equal(spara(), false);
  f.energia = 2 * C; assert.equal(spara(), false, 'dopo averle finite serve di nuovo la barra piena');
});
test('barra: chi ne usa una sola aspetta un terzo del tempo, e le altre due restano pronte', () => {
  const i = incontro(4), f = i.L[0]; i.tempo = 9999; riempi(f); gira(i, 2, { S: 1 }); assert.equal(f.puoSpeciale, true); assert.equal(f.energia > 2 * R.tempoCarica - 1 && f.energia < 2 * R.tempoCarica + 5, true); let n = 0; while (f.energia < 3 * R.tempoCarica && n++ < 2000) { i.tempo = 9999; i.passo(); } assert.ok(Math.abs(n - R.tempoCarica) < 40, 'fotogrammi ' + n);
});
test('barra: resta fra un round e l\'altro e riparte vuota a ogni incontro', () => {
  const i = incontro(4), f = i.L[0]; riempi(f); i.L[1].vita = 0; finoA(i, () => i.round === 2 && i.siLotta, 900); assert.equal(f.puoSpeciale, true); assert.equal(incontro().L[0].energia < 5, true);
});
test('speciale: la sequenza scade, anche tenendo premuto avanti', () => {
  for (const poi of [{}, { dx: 1 }]) { const i = incontro(4); gira(i, 10, quarto); gira(i, 300, poi); gira(i, 2, { ...poi, L: 1 }); assert.equal(i.L[0].mossa.id, 'L'); }
});
test('"Perfetto" si calcola round per round', () => {
  const i = incontro(0.8); i.L[1].vita = 10; gira(i, 20, { L: 1 }); assert.equal(i.esiti[0].perfetto, true); finoA(i, () => i.siLotta && i.round === 2, 900);
  i.L[0].vita -= 100; i.L[0].x = -0.4; i.L[1].x = 0.4; i.L[1].vita = 10; gira(i, 20, { L: 1 }); assert.equal(i.esiti[1].perfetto, false);
});
test('sfottò: il bonus vale un colpo e non passa al round dopo', () => {
  const i = incontro(3); gira(i, 82, { T: 1 }); assert.equal(i.L[0].carica, true); i.L[1].x = i.L[0].x + 0.8; const [c] = gira(i, 20, k => k < 2 ? { L: 1 } : {}).filter(e => e.tipo === 'colpo'); assert.equal(c.danno, Math.round(35 * 1.25 * (i.L[1].dati.difesa || 1))); assert.equal(i.L[0].carica, false);
  i.L[0].carica = true; i.L[1].vita = 0; finoA(i, () => i.round === 2 && i.siLotta, 900); assert.equal(i.L[0].carica, false); assert.equal(new PF.Incontro().L[0].carica, false);
});
test('parata: alta, bassa e aerea', () => {
  const prova = (mossa, difesa) => { const i = incontro(0.8); return gira(i, 30, k => k < 2 ? mossa : {}, difesa).some(e => e.tipo === 'parata'); };
  assert.equal(prova({ L: 1 }, { dx: 1 }), true); assert.equal(prova({ giu: 1, L: 1 }, { dx: 1 }), false); assert.equal(prova({ giu: 1, L: 1 }, { dx: 1, giu: 1 }), true);
  const salto = difesa => { const i = incontro(1.6); return gira(i, 60, k => k < 6 ? { su: 1, dx: 1 } : k > 27 && k < 31 ? { M: 1 } : {}, difesa).filter(e => ['parata', 'colpo'].includes(e.tipo)).map(e => e.tipo)[0]; };
  assert.equal(salto({ dx: 1, giu: 1 }), 'colpo');
});
test('colpi scambiati nello stesso fotogramma: valgono entrambi', () => { const i = incontro(0.8, { a: 'porzione', b: 'porzione' }); gira(i, 12, k => k < 2 ? { L: 1 } : {}, k => k < 2 ? { L: 1 } : {}); assert.ok(i.L[0].vita < R.vita && i.L[1].vita < R.vita); });
test('catena leggero, medio, forte', () => { const i = incontro(0.7); const ev = gira(i, 90, k => k < 2 ? { L: 1 } : k > 8 && k < 26 ? { M: k % 2 } : k >= 26 && k < 50 ? { H: k % 2 } : {}).filter(e => e.tipo === 'colpo'); assert.deepEqual(ev.map(e => e.mossa), ['L', 'M', 'H']); assert.equal(ev[2].combo, 3); });
test('tempo scaduto: vince chi ha più vita; parità porta allo spareggio, poi finisce', () => {
  let i = incontro(3, { tempo: 2 }); i.L[1].vita = 900; gira(i, 121); assert.deepEqual([i.esiti[0].modo, i.esiti[0].vince], ['tempo', 0]);
  i = new PF.Incontro({ tempo: 1, intro: false }); finoA(i, () => i.fase === 'finito', 5000); assert.equal(i.vincitore, null); assert.ok(i.round <= 4);
});
test('i corpi non si sovrappongono e restano nell\'arena', () => {
  const i = incontro(1); for (let k = 0; k < 900; k++) { i.passo({ dx: 1 }, { sx: k > 400 ? 0 : 1, dx: k > 400 }); const [a, b] = i.L; if (a.y === 0 && b.y === 0 && a.libero && b.libero) assert.ok(Math.abs(a.x - b.x) > 0.5, 'distanza ' + (b.x - a.x)); assert.ok(Math.abs(a.x) <= R.bordo + 1e-9 && Math.abs(b.x) <= R.bordo + 1e-9); }
});
test('CPU contro CPU: si arriva di norma al KO e nessuno resta bloccato in aria', () => {
  let ko = 0, tot = 0; for (const l of ['facile', 'normale', 'difficile']) for (let s = 1; s <= 8; s++) { const { i, massimoSalto } = cpuControCpu(s, l); assert.equal(i.fase, 'finito', l + ' ' + s); assert.ok(massimoSalto < 60); for (const e of i.esiti) { tot++; if (e.modo === 'ko') ko++; } }
  assert.ok(ko / tot > 0.85, `KO ${ko} su ${tot}`);
});
test('stesso seme, stesso incontro', () => { const a = cpuControCpu(5, 'normale').i, b = cpuControCpu(5, 'normale').i; assert.deepEqual(a.esiti, b.esiti); assert.equal(a.ora, b.ora); });
