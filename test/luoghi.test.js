'use strict';
/* I luoghi si costruiscono davvero, con una tela finta: qui si controlla che stiano in piedi, non che siano belli */
const test = require('node:test'), assert = require('node:assert/strict');
require('../vendor/three/three.classico.js');
const pennello = () => new Proxy({}, { get: (o, k) => k in o ? o[k] : /Gradient$/.test(String(k)) ? () => ({ addColorStop(p, c) { assert.ok(p >= 0 && p <= 1 && !/NaN|undefined/.test(c), 'colore rotto ' + c); } }) : (...a) => { for (const v of a) if (typeof v === 'number') assert.ok(Number.isFinite(v), 'pennellata rotta: ' + String(k)); }, set: (o, k, v) => { assert.ok(!/NaN|undefined/.test(String(v)), `${String(k)} = ${v}`); o[k] = v; return true; } });
globalThis.document = { createElement: () => ({ width: 1, height: 1, getContext: pennello }) };
const PF = globalThis.PF = globalThis.PF || {}; PF.RUMORE = ''; for (const f of ['motore/dati', 'grafica/arena', 'grafica/luoghi']) require('../js/' + f);
test('ogni lottatore combatte in casa sua, e ogni casa è diversa', () => {
  const ids = Object.keys(PF.lottatori); assert.deepEqual(Object.keys(PF.CASA).sort(), ids.sort()); assert.equal(new Set(Object.values(PF.CASA)).size, ids.length); assert.deepEqual(Object.values(PF.CASA).sort(), Object.keys(PF.luoghi).sort()); assert.equal(new Set(Object.values(PF.luoghi).map(l => l.dati.nome)).size, ids.length);
});
for (const [id, Luogo] of Object.entries(PF.luoghi)) test(id + ': si costruisce, si muove e lascia libero il campo', () => {
  const l = new Luogo(), T = globalThis.THREE; for (let i = 0; i < 90; i++) l.passo(1 / 30, i > 40); let pezzi = 0, triangoli = 0; const v = new T.Vector3(); l.gruppo.updateMatrixWorld(true);
  l.gruppo.traverse(o => { if (!o.geometry) return; pezzi++; const p = o.geometry.attributes.position; triangoli += (o.geometry.index ? o.geometry.index.count : p.count) / 3 * (o.isInstancedMesh ? o.count : 1); for (let i = 0; i < p.array.length; i++) if (!Number.isFinite(p.array[i])) assert.fail('geometria rotta'); if (o.isInstancedMesh) for (const n of o.instanceMatrix.array) if (!Number.isFinite(n)) assert.fail('copia rotta');
    /* i lottatori si muovono fra x -5 e 5, vicino a z 0: lì niente può sporgere dal pavimento */
    if (o.userData.fuso) for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); if (Math.abs(v.x) < 5 && Math.abs(v.z) < 1 && v.y > 0.08 && v.y < 2.4) assert.fail(`ingombro a ${v.toArray().map(n => n.toFixed(2))}`); } });
  assert.ok(pezzi < 260, pezzi + ' pezzi da disegnare'); assert.ok(triangoli < 600000, triangoli + ' triangoli');
  const d = l.dati, conta = {}; for (const [x, z, n] of d.gente) { assert.ok(z < -1.7 && Number.isFinite(x), 'pubblico in mezzo al campo'); conta[n] = (conta[n] || 0) + 1; } for (const n in conta) assert.ok(conta[n] <= 3, `servono ${conta[n]} ${n}, ce ne sono 3`); assert.ok(d.punti.length <= 3); l.libera();
});
