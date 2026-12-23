'use strict';
/* Quello che faceva fermare il gioco su iPhone: troppa memoria, conti lenti, attese senza fine. Qui senza browser */
const test = require('node:test'), assert = require('node:assert/strict');
require('../vendor/three/three.classico.js'); const T = globalThis.THREE;
/* un audio finto, che conta i lettori e si può trovare in ogni stato */
const lettori = []; let ripreso = 0; const ascolta = {};
class Param { setTargetAtTime() {} } const nodo = () => ({ gain: new Param(), threshold: new Param(), knee: new Param(), ratio: new Param(), attack: new Param(), release: new Param(), connect() {} });
globalThis.OfflineAudioContext = class { constructor() { lettori.push(this); } decodeAudioData(_, si) { const b = { sampleRate: 44100, duration: 0.1, getChannelData: () => new Float32Array(16) }; setImmediate(si, b); return Promise.resolve(b); } };
globalThis.AudioContext = class { constructor() { globalThis.ctxFinto = this; this.state = 'running'; } createGain() { return nodo(); } createDynamicsCompressor() { return nodo(); } resume() { ripreso++; this.state = 'running'; return Promise.resolve(); } suspend() { this.state = 'suspended'; return Promise.resolve(); } };
globalThis.document = { hidden: false, addEventListener: (n, f) => { ascolta[n] = f; } };
for (const f of ['suoni/effetti', 'js/audio', 'js/diagnosi', 'js/motore/dati', 'js/grafica/pose', 'js/grafica/stoffa', 'js/grafica/arena', 'modelli/porzione']) require('../' + f); const PF = globalThis.PF;

test('i suoni si leggono con pochi lettori, non uno per suono', async () => { await PF.audio.prepara(); assert.ok(Object.keys(PF.audio.stato).length); assert.ok(lettori.length >= 1 && lettori.length <= 4, lettori.length + ' lettori'); });
test('l\'audio riparte anche da «interrupted», lo stato in cui lo lascia una telefonata su iPhone', () => {
  PF.audio.avvia(); const c = globalThis.ctxFinto; for (const s of ['interrupted', 'suspended']) { c.state = s; const n = ripreso; PF.audio.avvia(); assert.equal(ripreso, n + 1, s); } const n = ripreso; PF.audio.avvia(); assert.equal(ripreso, n, 'se suona già non si tocca');
  document.hidden = true; ascolta.visibilitychange(); assert.equal(c.state, 'suspended'); PF.audio.avvia(); assert.equal(c.state, 'suspended', 'in secondo piano resta zitto'); document.hidden = false; ascolta.visibilitychange(); assert.equal(c.state, 'running');
});
test('le tele di un luogo passano alla scheda grafica e poi si svuotano', () => {
  const tela = () => ({ width: 2048, height: 2048, getContext() {} }), comune = tela(), altra = tela(), a = new T.CanvasTexture(comune), b = new T.CanvasTexture(comune), c = new T.CanvasTexture(altra), date = [];
  const gruppo = new T.Group(); gruppo.add(new T.Mesh(new T.BufferGeometry(), new T.MeshStandardMaterial({ map: a, bumpMap: b })), new T.Mesh(new T.BufferGeometry(), [new T.MeshStandardMaterial({ emissiveMap: c })]));
  PF.Luogo.prototype.consegna.call({ gruppo }, { initTexture(t) { assert.equal(t.image.width, 2048, 'consegnata già vuota'); date.push(t); } }); assert.ok(date.length === 3 && [a, b, c].every(t => date.includes(t)), date.length + ' consegne'); assert.equal(comune.width + altra.width + comune.height + altra.height, 0);
});
test('la stoffa in elenchi piatti si muove esattamente come i suoi legami scritti per esteso', () => {
  const testa = PF.modelli.porzione.testa, sch = new PF.pose.Scheletro(testa.ossa), inverse = {}; sch.radice && sch.radice.updateMatrixWorld(true); for (const n of sch.nomi) { sch.B[n].updateWorldMatrix(true, false); inverse[n] = sch.B[n].matrixWorld.clone().invert(); }
  const g = new PF.Gonna({ testa, sch, inverse, gruppo: { scale: { x: 1 } } }, new T.MeshBasicMaterial()), C = testa.gonna.colonne * 2;
  assert.equal(g.capi.length, g.lega.length * 2); g.lega.forEach(([a, b, l, k], q) => { assert.deepEqual([g.capi[q * 2], g.capi[q * 2 + 1]], [a * 3, b * 3]); assert.deepEqual([...g.molla.slice(q * 4, q * 4 + 4)], [l, k, a < C ? 0 : b < C ? 1 : 0.5, b < C ? 0 : a < C ? 1 : 0.5]); });
  for (let i = 0; i < 120; i++) g.passo(Math.sin(i / 9) * 30); for (const v of g.x) assert.ok(Number.isFinite(v)); const giu = Math.min(...g.x.filter((_, i) => i % 3 === 1)); assert.ok(giu > 0.01 && giu < 1, 'orlo a ' + giu);
});
test('la diagnosi racconta lo stato e riconosce una pagina chiusa di colpo', () => {
  const G = { stato: 'lotta', dove: 'toledo', attesa: null, misure: [[16, 4], [18, 6]], modelli: { a: 1, b: 1 }, scena: { W: 1040, H: 585, R: { info: { memory: { textures: 61, geometries: 371 } } }, arena: { fatti: { size: 2 }, id: 'toledo' } } }, r = PF.diagnosi.riga(G, { stato: { ctx: 'running', voluta: 'incontro', suona: true } }, { fps: 58 });
  for (const x of ['lotta', 'toledo', '58 al secondo', 'conti 5.0 ms', '1040×585', 'luoghi 2', 'lottatori 2', 'running']) assert.ok(r.includes(x), x + ' in ' + r); assert.ok(PF.diagnosi.riga({ stato: 'carica' }, null).includes('carica'));
  assert.equal(PF.diagnosi.prima(null), ''); assert.match(PF.diagnosi.prima({ secondi: 90, riga: r, fatti: [] }), /CHIUSA DI COLPO dopo 90 s/); assert.match(PF.diagnosi.prima({ secondi: 9, riga: r, uscita: true }), /uscita normale/);
});
