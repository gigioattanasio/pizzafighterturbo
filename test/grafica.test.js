'use strict';
/* Quello che si vede deve coincidere con quello che conta: la mano o il piede che colpisce sta dentro l'area della mossa */
const test = require('node:test'), assert = require('node:assert/strict');
require('../vendor/three/three.classico.js'); for (const f of ['motore/dati', 'grafica/pose', 'grafica/animazioni']) require('../js/' + f); const PF = globalThis.PF, TUTTI = Object.keys(PF.lottatori); for (const n of TUTTI) require('../modelli/' + n + '.js');
const attrezza = id => { const sch = new PF.pose.Scheletro(PF.modelli[id].testa.ossa); return { sch, an: PF.animazioni.prepara(id, sch), D: PF.lottatori[id], P: new Float64Array(PF.pose.N) }; };
assert.equal(TUTTI.length, 9);
for (const id of TUTTI) {
  const { sch, an, D, P } = attrezza(id);
  test(id + ': nei fotogrammi attivi l\'arto è dove il colpo conta', () => {
    for (const [nome, m] of Object.entries({ ...D.mosse, ...(D.speciale.tipo === 'raffica' ? { speciale: D.speciale } : {}) })) { if (!m.area || nome === 'presa') continue; const [a, b, c, d] = m.area, lungo = nome === 'speciale' ? 0.6 : 0.25; let meglio = 1e9, ultimo;
      for (let t = m.avvio; t < m.avvio + m.attivi; t++) { PF.pose.curva(an[nome], t, P); sch.applica(P); const q = sch.punto(an[nome].con), fuori = Math.max(a - q.z, q.z - b, c - q.y, q.y - d, 0); if (fuori < meglio) { meglio = fuori; ultimo = q.clone(); } assert.ok(q.z > -0.1, nome + ': arto dietro il corpo'); }
      assert.ok(meglio < 0.12, `${nome}: arto a ${ultimo.z.toFixed(2)}, ${ultimo.y.toFixed(2)}, fuori dall'area di ${meglio.toFixed(2)} m`); const portata = Math.abs(ultimo.z - b); assert.ok(portata < lungo, `${nome}: l'area finisce a ${b} m, l'arto a ${ultimo.z.toFixed(2)} m`); }
  });
  test(id + ': nessuna mossa contiene numeri rotti e i piedi non vanno sotto terra', () => {
    for (const nome of Object.keys(an)) { const c = an[nome]; if (!c || typeof c !== 'object' || !c.con) continue; for (let t = 0; t < 60; t += 3) { PF.pose.curva(c, t, P); for (const v of P) assert.ok(Number.isFinite(v), nome + ' ' + t); sch.applica(P); for (const s of 'SD') { const y = sch.B['piede' + s].getWorldPosition(new THREE.Vector3()).y; assert.ok(y > 0.03, `${nome} ${t}: piede${s} a ${y.toFixed(3)}`); } } }
  });
}
test('ogni pizzaiolo ha il suo modello, con lo stesso scheletro e la gonna del grembiule', () => {
  const ossa = Object.keys(PF.modelli.porzione.testa.ossa); for (const n of ['capuozzo', 'martucciello', 'sustanco', 'pepe', 'forgillo', 'tigriello', 'cosmico']) { require('../modelli/' + n + '.js'); const t = PF.modelli[n].testa; assert.deepEqual(Object.keys(t.ossa), ossa, n); assert.ok(t.gonna && t.parti.length > 12, n); }
});
test('tasti: un colpetto più breve di un fotogramma non si perde', () => {
  const ascolta = {}; globalThis.addEventListener = (n, f) => { ascolta[n] = f; }; require('../js/tasti'); PF.tasti.avvia(); const e = { code: 'KeyJ', preventDefault() {} }; ascolta.keydown(e); ascolta.keyup(e); assert.equal(PF.tasti.leggi(0).L, 1); assert.equal(PF.tasti.leggi(0).L, 0); delete globalThis.addEventListener;
});
