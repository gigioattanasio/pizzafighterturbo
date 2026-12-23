/* L'aspetto di ogni lottatore: colore degli occhi e arma in mano.
   arma: come si costruisce, in quale mano, spostamento e rotazione rispetto al palmo, e quando si vede.
   Nello spazio della mano le dita puntano in basso e in fuori, e un manico stretto nel pugno corre lungo z. */
(function () {
'use strict';
const PF = globalThis.PF = globalThis.PF || {}, T = globalThis.THREE, A = () => PF.armi;
const DEDICHE = ['VIVA\nIL CAPO', 'A VOI,\nECCELLENZA', 'SEMPRE\nCON VOI', 'AUGURI\nPRESIDÉ', 'CHI VINCE\nHA RAGIONE'];
const lancio = (f, m) => f.t < m.avvio, sempre = () => true;
const PIZZAIOLI = {
  porzione: { iride: '#3a2212' }, tramontoscuro: { iride: '#3a2616' },
  capuozzo: { iride: '#3f3a22', arma: { fai: () => A().forbici(0.3), mano: 'D', posto: [0, 0, 0.1], giro: [0, -Math.PI / 2, 0], k: 1.7, si: sempre, posa: true } },
  martucciello: { iride: '#5a6a60', arma: { fai: () => A().impasto(), mano: 'D', posto: [0.05, -0.05, 0], giro: [0, 0, 0], k: 1.15, si: lancio } },
  sustanco: { iride: '#33200f', arma: { fai: () => A().fiocco(), mano: 'D', posto: [-0.03, -0.1, 0.02], giro: [0, 0, 0], k: 1.25, si: lancio } },
  pepe: { iride: '#6a5a40', arma: { fai: () => { const g = new T.Group(), p = A().pala(); p.position.x = -0.2; g.add(p); return g; }, mano: 'D', posto: [0, 0, 0], giro: [0, -Math.PI / 2, 0], k: 1, si: sempre, posa: true, ruota: 0.55 } },
  forgillo: { iride: '#33200f', arma: { fai: () => A().pizza(DEDICHE[0], 0.22), mano: 'S', posto: [-0.03, -0.1, 0.12], giro: [0, 0, 0], k: 1, si: lancio, scritta: true } },
  cosmico: { iride: '#f0c040', arma: { fai: () => A().pianeta(0.09), mano: 'D', posto: [-0.02, -0.12, 0.02], giro: [0, 0, 0], k: 1, si: lancio, posa: true, orbita: true } },
  tigriello: { iride: '#3a2414', arma: { fai: () => A().mattone(), mano: 'D', posto: [0.04, -0.04, 0], giro: [0, Math.PI / 2, 0], k: 1.15, si: lancio } }
};
/* Monta l'arma sulla mano del modello, nascosta finché non serve */
function arma(modello, id) {
  const d = (PIZZAIOLI[id] || {}).arma; if (!d) return; const e = d.mano === 'S' ? 1 : -1, g = new T.Group(), o = d.fai(); g.position.set(e * 0.055 + d.posto[0], -0.075 + d.posto[1], d.posto[2]); g.rotation.set(...d.giro); g.scale.setScalar(d.k); g.add(o); g.visible = false; modello.sch.B['mano' + d.mano].add(g); modello.arma = { gruppo: g, oggetto: o, d };
}
/* Chiamata a ogni fotogramma dall'animatore */
function mostraArma(modello, f) {
  const a = modello.arma; if (!a) return; const m = f.stato === 'attacco' && f.mossa.id === 'speciale' ? f.mossa : null, si = m ? a.d.si(f, m) : a.d.posa && (f.stato === 'vittoria' || f.stato === 'intro'); a.gruppo.visible = !!si; if (!si) return;
  if (a.d.orbita) a.oggetto.rotation.y += 0.06;
  if (a.d.scritta) a.oggetto.scale.x = f.dir;
  /* la pala gira nel piano dello schermo, davanti al corpo, qualunque cosa faccia il polso */
  if (a.d.ruota && m) { const q = modello.giro.getWorldQuaternion(new T.Quaternion()), h = a.gruppo.parent.getWorldQuaternion(new T.Quaternion()).invert(); a.gruppo.quaternion.copy(h.multiply(q)).multiply(new T.Quaternion().setFromEuler(new T.Euler(-f.t * a.d.ruota, -Math.PI / 2, 0, 'XYZ'))); } else a.gruppo.rotation.set(...a.d.giro);
}
PF.pizzaioli = { PIZZAIOLI, DEDICHE, arma, mostraArma };
})();
