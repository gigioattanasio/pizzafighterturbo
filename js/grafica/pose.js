/* Dallo scheletro alle pose. Una posa è un elenco di numeri (canali): così si possono mescolare, smorzare e specchiare.
   Sistema del lottatore: z verso l'avversario, y in alto, x alla sua sinistra. S = sinistra, D = destra.
   Non disegna nulla: usa solo la matematica di THREE e gira anche in Node, dove i test misurano dove arrivano mani e piedi. */
(function () {
'use strict';
const PF = globalThis.PF = globalThis.PF || {};
const T = globalThis.THREE, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), RAD = Math.PI / 180;

/* nome: [inizio, quanti, scala]. Gli angoli si scrivono in gradi. */
const CANALI = {}; let N = 0;
for (const [n, q, k] of [['a', 3, 1], ['b', 3, RAD], ['s', 3, RAD], ['t', 3, RAD], ['mS', 3, 1], ['mD', 3, 1], ['gS', 1, RAD], ['gD', 1, RAD], ['pS', 3, RAD], ['pD', 3, RAD], ['sS', 2, RAD], ['sD', 2, RAD],
  ['fS', 5, [1, 1, 1, RAD, RAD]], ['fD', 5, [1, 1, 1, RAD, RAD]], ['kS', 1, RAD], ['kD', 1, RAD], ['bocca', 1, 1], ['ciglia', 1, 1], ['occhi', 1, 1]]) { CANALI[n] = [N, q, k]; N += q; }
const NEUTRA = { a: [0, 0.94, 0], b: [0, 0, 0], s: [0, 0, 0], t: [0, 0, 0], mS: [0.3, 0.95, 0.06], mD: [-0.3, 0.95, 0.06], gS: 0, gD: 0, pS: [0, 0, 0], pD: [0, 0, 0], sS: [0, 0], sD: [0, 0], fS: [0.12, 0, 0.02, 0, 8], fD: [-0.12, 0, 0.02, 0, -8], kS: 0, kD: 0, bocca: 0, ciglia: 0, occhi: 0 };

/* Orientamento assoluto: prima si gira su sé stesso (y), poi si inclina verso l'avversario (x) o di lato (z) */
const orienta = (q, p, i) => q.setFromEuler(new T.Euler(p[i], p[i + 1], p[i + 2], 'XZY'));
const base = (u, f) => { const z = f.clone().addScaledVector(u, -f.dot(u)); if (z.lengthSq() < 1e-8) z.set(u.y, u.z, u.x).addScaledVector(u, -(u.y * u.x + u.z * u.y + u.x * u.z)); z.normalize(); return new T.Matrix4().makeBasis(u.clone(), z, u.clone().cross(z)); };
const PADRE = { vita: 'bacino', petto: 'vita', collo: 'petto', testa: 'collo', mandibola: 'testa', cappello: 'testa', pancia: 'vita' };
for (const s of 'SD') Object.assign(PADRE, { ['spalla' + s]: 'petto', ['braccio' + s]: 'spalla' + s, ['avambraccio' + s]: 'braccio' + s, ['mano' + s]: 'avambraccio' + s, ['coscia' + s]: 'bacino', ['gamba' + s]: 'coscia' + s, ['piede' + s]: 'gamba' + s, ['punta' + s]: 'piede' + s });

class Scheletro {
  constructor(ossa, scala = {}) {
    this.riposo = {}; this.B = {}; this.nomi = Object.keys(ossa); this.radice = new T.Group();
    for (const n of this.nomi) { this.riposo[n] = V(...ossa[n]); this.B[n] = new T.Bone(); this.B[n].name = n; }
    for (const n of this.nomi) { const p = PADRE[n]; this.B[n].position.copy(this.riposo[n]); if (p) { this.B[n].position.sub(this.riposo[p]); this.B[p].add(this.B[n]); } else this.radice.add(this.B[n]); }
    this.fisso = Object.fromEntries(this.nomi.map(n => [n, this.B[n].position.clone()])); this.scala = Object.assign({ mano: 1.16, testa: 1.08, piede: 1.08 }, scala);
    this.B.testa.scale.setScalar(this.scala.testa); for (const s of 'SD') { this.B['mano' + s].scale.setScalar(this.scala.mano); this.B['piede' + s].scale.setScalar(this.scala.piede); }
    const R = this.riposo, d = (a, b) => R[b].clone().sub(R[a]);
    this.lungo = { braccio: d('braccioS', 'avambraccioS').length(), avambraccio: d('avambraccioS', 'manoS').length(), coscia: d('cosciaS', 'gambaS').length(), gamba: d('gambaS', 'piedeS').length() };
    this.inv = {}; for (const s of 'SD') for (const [a, b] of [['braccio', 'avambraccio'], ['avambraccio', 'mano'], ['coscia', 'gamba'], ['gamba', 'piede']]) this.inv[a + s] = base(d(a + s, b + s).normalize(), V(0, 0, 1)).invert();
    this.W = {}; this.Q = {}; for (const n of this.nomi) { this.W[n] = V(); this.Q[n] = new T.Quaternion(); }
  }
  /* Mette un osso con orientamento assoluto q, aggiornando posizione e figli */
  metti(n, q) {
    const p = PADRE[n], b = this.B[n]; this.Q[n].copy(q);
    if (p) { b.quaternion.copy(this.Q[p]).invert().multiply(q); this.W[n].copy(b.position).applyQuaternion(this.Q[p]).add(this.W[p]); } else { b.quaternion.copy(q); this.W[n].copy(b.position); }
  }
  /* Tronco: basta questo per passare dallo spazio del lottatore a quello del petto */
  tronco(P) {
    const q = new T.Quaternion(), r = new T.Quaternion(), c = CANALI; this.B.bacino.position.set(P[c.a[0]], P[c.a[0] + 1], P[c.a[0] + 2]);
    this.metti('bacino', orienta(q, P, c.b[0])); orienta(r, P, c.s[0]); this.metti('vita', this.Q.bacino.clone().slerp(r, 0.45)); this.metti('petto', r);
  }
  alPetto(p) { return p.clone().sub(this.W.petto).applyQuaternion(this.Q.petto.clone().invert()); }

  /* Due segmenti fra a e b: trova gomito o ginocchio dalla parte indicata da verso */
  piega(a, b, l1, l2, verso) {
    const d = b.clone().sub(a); let l = d.length(); const max = (l1 + l2) * 0.9985; if (l > max) { b = a.clone().addScaledVector(d, max / l); l = max; } l = Math.max(l, Math.abs(l1 - l2) + 0.02);
    const u = d.normalize(), k = (l1 * l1 - l2 * l2 + l * l) / (2 * l), h = Math.sqrt(Math.max(0, l1 * l1 - k * k)), v = verso.clone().addScaledVector(u, -verso.dot(u)).normalize();
    const perno = u.clone().cross(v);   // asse del gomito o del ginocchio: resta valido anche con la piega stretta
    return [a.clone().addScaledVector(u, k).addScaledVector(v, h), b, d => perno.clone().cross(d)];
  }
  applica(P, extra = {}) {
    const c = CANALI, g = n => c[n][0], q = new T.Quaternion(), F = {};
    /* Piedi: il tallone si alza girando sull'avampiede, la punta si alza girando sul tallone */
    for (const [s, e] of [['S', 1], ['D', -1]]) {
      const i = g('f' + s), k = this.scala.piede, pit = P[i + 3], perno = pit > 0 ? 0.105 * k : -0.06 * k, Qf = new T.Quaternion().setFromEuler(new T.Euler(pit, P[i + 4], 0, 'YXZ')), Qy = new T.Quaternion().setFromEuler(new T.Euler(0, P[i + 4], 0));
      const alto = Math.min(1, Math.max(0, P[i + 1] / 0.12)), piv = V(0, 0, perno * (1 - alto)).applyQuaternion(Qy).add(V(P[i], P[i + 1], P[i + 2]));
      F[s] = { q: Qf, pos: V(0, 0.1 * k, -perno * (1 - alto)).applyQuaternion(Qf).add(piv), punta: pit > 0 ? -pit * (1 - alto) : 0, giu: 1 - alto, yaw: P[i + 4] };
    }
    this.tronco(P);
    /* Se una gamba d'appoggio non arriva a terra, il bacino scende */
    const L = (this.lungo.coscia + this.lungo.gamba) * 0.992; let cala = 0;
    for (let n = 0; n < 3; n++) for (const s of 'SD') { if (F[s].giu < 0.5) continue; const h = this.B['coscia' + s].position.clone().applyQuaternion(this.Q.bacino).add(this.W.bacino); h.y -= cala; const o = Math.hypot(h.x - F[s].pos.x, h.z - F[s].pos.z), dy = h.y - F[s].pos.y; if (o < L * 0.98 && o * o + dy * dy > L * L) cala += dy - Math.sqrt(L * L - o * o); }
    if (cala > 0) { this.B.bacino.position.y -= cala; for (const n of ['bacino', 'vita', 'petto']) this.W[n].y -= cala; }

    const qp = this.Q.petto; orienta(q, P, g('t')); this.metti('collo', qp.clone().slerp(q, 0.5)); this.metti('testa', q);
    this.B.mandibola.quaternion.setFromEuler(new T.Euler(P[g('bocca')] * 0.34, 0, 0));
    for (const [s, e] of [['S', 1], ['D', -1]]) {
      const is = g('s' + s), ip = g('p' + s), im = g('m' + s);
      /* Spalla: avanti e su */
      this.metti('spalla' + s, qp.clone().multiply(q.setFromEuler(new T.Euler(0, -P[is] * e, P[is + 1] * e))));
      const S = this.B['braccio' + s].position.clone().applyQuaternion(this.Q['spalla' + s]).add(this.W['spalla' + s]), M = V(P[im], P[im + 1], P[im + 2]).applyQuaternion(qp).add(this.W.petto);
      /* Il gomito guarda in basso e un po' in fuori; g lo solleva di lato */
      const an = P[g('g' + s)], verso = V((0.35 * Math.cos(an) + Math.sin(an)) * e, -Math.cos(an) + 0.2 * Math.sin(an), -0.35).applyQuaternion(qp);
      const [E, M2, v] = this.piega(S, M, this.lungo.braccio, this.lungo.avambraccio, verso), u1 = E.clone().sub(S).normalize(), u2 = M2.clone().sub(E).normalize();
      this.metti('braccio' + s, q.setFromRotationMatrix(base(u1, v(u1).negate()).multiply(this.inv['braccio' + s])));
      const asse = this.riposo['mano' + s].clone().sub(this.riposo['avambraccio' + s]).normalize(), roll = P[ip] * e;
      this.metti('avambraccio' + s, q.setFromRotationMatrix(base(u2, v(u2).negate()).multiply(this.inv['avambraccio' + s])).multiply(new T.Quaternion().setFromAxisAngle(asse, roll * 0.55)));
      const z = V(0, 0, 1), n = asse.clone().cross(z);
      this.metti('mano' + s, this.Q['avambraccio' + s].clone().multiply(new T.Quaternion().setFromAxisAngle(asse, roll * 0.45)).multiply(new T.Quaternion().setFromAxisAngle(z, -P[ip + 1] * e)).multiply(new T.Quaternion().setFromAxisAngle(n, P[ip + 2])));

      /* Gambe: il ginocchio va fra la direzione del bacino e quella del piede */
      const H = this.B['coscia' + s].position.clone().applyQuaternion(this.Q.bacino).add(this.W.bacino), av = V(0, 0, 1).applyQuaternion(this.Q.bacino), pf = V(Math.sin(F[s].yaw), 0, Math.cos(F[s].yaw));
      const kv = av.multiplyScalar(1).addScaledVector(pf, 0.9 * F[s].giu), lat = V(e, 0, 0).applyQuaternion(this.Q.bacino); kv.normalize().addScaledVector(lat, 0.12 + Math.tan(Math.max(-1.3, Math.min(1.3, P[g('k' + s)]))));
      const [K, A, w] = this.piega(H, F[s].pos, this.lungo.coscia, this.lungo.gamba, kv), c1 = K.clone().sub(H).normalize(), c2 = A.clone().sub(K).normalize();
      this.metti('coscia' + s, q.setFromRotationMatrix(base(c1, w(c1)).multiply(this.inv['coscia' + s])));
      this.metti('gamba' + s, q.setFromRotationMatrix(base(c2, w(c2)).multiply(this.inv['gamba' + s])));
      this.metti('piede' + s, F[s].q); this.B['punta' + s].quaternion.setFromEuler(new T.Euler(F[s].punta, 0, 0));
    }
    /* Molle: pancia e cappello arrivano un attimo dopo */
    const m = extra.pancia; this.B.pancia.position.copy(this.fisso.pancia); if (m) this.B.pancia.position.add(V(...m)); const h = extra.cappello; this.B.cappello.quaternion.setFromEuler(new T.Euler(h ? h[0] : 0, 0, h ? h[1] : 0));
    this.F = F; return this;
  }
  /* Il punto che colpisce, nello spazio del lottatore */
  punto(nome) {
    const s = nome.slice(-1), p = this.riposo;
    if (nome.startsWith('mano')) return p['mano' + s].clone().sub(p['avambraccio' + s]).normalize().multiplyScalar(0.105 * this.scala.mano).applyQuaternion(this.Q['mano' + s]).add(this.W['mano' + s]);
    if (nome.startsWith('piede')) return V(0, -0.05, 0.15).multiplyScalar(this.scala.piede).applyQuaternion(this.Q['piede' + s]).add(this.W['piede' + s]);
    if (nome.startsWith('gomito')) return this.W['avambraccio' + s].clone();
    if (nome.startsWith('ginocchio')) return V(0, 0, 0.07).applyQuaternion(this.Q['gamba' + s]).add(this.W['gamba' + s]);
    if (nome === 'pancia') return V(0, 0.0, 0.27).applyQuaternion(this.Q.vita).add(this.W.vita);
    if (nome === 'testa') return V(0, 0.12, 0.1).applyQuaternion(this.Q.testa).add(this.W.testa);
    return this.W[nome].clone();
  }
}

/* Da { a: [...], mS: [...] } ai numeri; mani e piedi si scrivono nello spazio del lottatore, le mani si conservano rispetto al petto */
let misura = null;
function compila(sch, posa) {
  const P = new Float64Array(N); for (const n in CANALI) { const [i, q, k] = CANALI[n], v = posa[n] !== undefined ? posa[n] : NEUTRA[n]; for (let j = 0; j < q; j++) P[i + j] = (q === 1 ? v : v[j] || 0) * (Array.isArray(k) ? k[j] : k); }
  sch.tronco(P); for (const m of ['mS', 'mD']) { const i = CANALI[m][0], v = sch.alPetto(V(P[i], P[i + 1], P[i + 2])); P[i] = v.x; P[i + 1] = v.y; P[i + 2] = v.z; }
  P.mani = posa.mani || 'pp'; return P;
}
/* Curva fra le pose chiave: passa da ognuna senza fermarsi e senza superarla; 'fermo' la fa sostare */
function curva(chiavi, t, out) {
  const n = chiavi.length; let i = 0; while (i < n - 1 && t >= chiavi[i + 1].t) i++; const A = chiavi[i], B = chiavi[Math.min(i + 1, n - 1)]; out.mani = A.P.mani;
  if (A === B) { out.set(A.P); return out; } const h = B.t - A.t, u = Math.max(0, (t - A.t) / h), u2 = u * u, u3 = u2 * u, Z = chiavi[i - 1], C = chiavi[i + 2]; if (u > 0.5) out.mani = B.P.mani;
  for (let k = 0; k < N; k++) {
    const a = A.P[k], b = B.P[k], d = (b - a) / h; let m0 = 0, m1 = 0;
    if (Z && !A.fermo) { const p = (a - Z.P[k]) / (A.t - Z.t); if (p * d > 0) m0 = 2 * p * d / (p + d); } if (C && !B.fermo) { const p = (C.P[k] - b) / (C.t - B.t); if (p * d > 0) m1 = 2 * p * d / (p + d); }
    if (B.scatto && !m1) m1 = d * 1.6;                                                          // arriva in velocità: l'impatto taglia il movimento
    out[k] = a * (2 * u3 - 3 * u2 + 1) + m0 * h * (u3 - 2 * u2 + u) + b * (3 * u2 - 2 * u3) + m1 * h * (u3 - u2);
  }
  return out;
}
/* Scambia destra e sinistra: serve quando il lottatore si gira */
function specchia(P) {
  const o = new Float64Array(P), c = CANALI, sc = (a, b, segni) => { const i = c[a][0], j = c[b][0]; for (let k = 0; k < c[a][1]; k++) { o[i + k] = P[j + k] * segni[k]; o[j + k] = P[i + k] * segni[k]; } };
  o[c.a[0]] *= -1; for (const n of ['b', 's', 't']) { o[c[n][0] + 1] *= -1; o[c[n][0] + 2] *= -1; } sc('mS', 'mD', [-1, 1, 1]); sc('gS', 'gD', [1]); sc('pS', 'pD', [1, 1, 1]); sc('sS', 'sD', [1, 1]); sc('fS', 'fD', [-1, 1, 1, 1, -1]); sc('kS', 'kD', [1]);
  o.mani = P.mani ? P.mani[1] + P.mani[0] : 'pp'; return o;
}
PF.pose = { CANALI, N, Scheletro, compila, curva, specchia, NEUTRA };
})();
