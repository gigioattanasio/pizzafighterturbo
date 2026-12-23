/* La gonna del grembiule: una rete di punti legata in vita, che cade, striscia su pancia e gambe e sventola coi movimenti. */
(function () {
'use strict';
const PF = globalThis.PF = globalThis.PF || {}, T = globalThis.THREE;

class Gonna {
  constructor(modello, materiale) {
    const g = this.g = modello.testa.gonna, n = this.n = g.colonne * g.righe; this.m = modello; this.x = new Float64Array(n * 3); this.o = new Float64Array(n * 3); this.lega = [];
    const p = g.p, C = g.colonne, R = g.righe, id = (i, j) => j * C + i, lungo = (a, b) => Math.hypot(p[a * 3] - p[b * 3], p[a * 3 + 1] - p[b * 3 + 1], p[a * 3 + 2] - p[b * 3 + 2]);
    const l = (a, b, k) => this.lega.push([a, b, lungo(a, b), k]);
    for (let j = 0; j < R; j++) for (let i = 0; i < C; i++) { if (j) l(id(i, j - 1), id(i, j), 1); if (i) l(id(i - 1, j), id(i, j), 0.9); if (i && j) { l(id(i - 1, j - 1), id(i, j), 0.35); l(id(i, j - 1), id(i - 1, j), 0.35); } if (j > 1) l(id(i, j - 2), id(i, j), 0.12); if (i > 1) l(id(i - 2, j), id(i, j), 0.1); }
    /* Gli stessi legami in elenchi piatti di numeri: è il ciclo più battuto del gioco (47.000 giri a passo) e il motore di Safari,
       con coppie e terne da spacchettare a ogni giro, ci metteva dieci volte tanto. fa, fb: quanto cede ognuno dei due capi (0 = cucito in vita) */
    const L = this.lega.length, cuciti = C * 2; this.capi = new Int32Array(L * 2); this.molla = new Float64Array(L * 4);
    for (let q = 0; q < L; q++) { const [a, b, l0, k] = this.lega[q]; this.capi[q * 2] = a * 3; this.capi[q * 2 + 1] = b * 3; this.molla.set([l0, k, a < cuciti ? 0 : b < cuciti ? 1 : 0.5, b < cuciti ? 0 : a < cuciti ? 1 : 0.5], q * 4); }
    this.caps = new Float64Array(4 * 9);
    const G = this.G = new T.BufferGeometry(), idx = [], tinta = new Float32Array(n * 4); for (let j = 1; j < R; j++) for (let i = 1; i < C; i++) idx.push(id(i - 1, j - 1), id(i - 1, j), id(i, j), id(i - 1, j - 1), id(i, j), id(i, j - 1));
    for (let j = 0; j < R; j++) for (let i = 0; i < C; i++) { const orlo = i === 0 || j === R - 1 || i === C - 1 ? 0.88 : 1; tinta.set([...g.colore.map(v => Math.sqrt(v) * orlo), Math.min(1, 0.92 + j * 0.02)], id(i, j) * 4); }
    this.pos = new T.BufferAttribute(new Float32Array(n * 3), 3); this.nor = new T.BufferAttribute(new Float32Array(n * 3), 3); this.pos.setUsage(T.DynamicDrawUsage); this.nor.setUsage(T.DynamicDrawUsage);
    G.setAttribute('position', this.pos); G.setAttribute('normal', this.nor); G.setAttribute('tinta', new T.BufferAttribute(tinta, 4)); G.setAttribute('riposo', new T.BufferAttribute(new Float32Array(p), 3)); G.setIndex(idx);
    /* Il lottatore specchiato rovescia la stoffa: secondo elenco di triangoli, col dritto sempre in fuori */
    this.dritto = G.index; this.rovescio = new T.BufferAttribute(new Uint16Array(idx.length), 1); for (let k = 0; k < idx.length; k += 3) this.rovescio.array.set([idx[k], idx[k + 2], idx[k + 1]], k);
    this.maglia = new T.Mesh(G, materiale); this.maglia.frustumCulled = false; this.maglia.castShadow = this.maglia.receiveShadow = true; this.nuova = true;
  }
  /* Posizione a riposo portata dalle ossa: [[osso, peso]...] */
  porta(i, pesi, out) { const p = this.g.p, v = new T.Vector3(), s = out.set(0, 0, 0); for (const [k, w] of pesi) { v.set(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]).applyMatrix4(this.M[k]); s.addScaledVector(v, w); } return s; }
  passo(vento = 0) {
    const m = this.m, g = this.g, C = g.colonne, nomi = m.sch.nomi, B = m.sch.B, x = this.x, o = this.o, v = new T.Vector3(), i0 = nomi.indexOf('bacino'), iS = nomi.indexOf('cosciaS'), iD = nomi.indexOf('cosciaD');
    this.M = nomi.map(n => new T.Matrix4().multiplyMatrices(B[n].matrixWorld, m.inverse[n]));
    const meta = new Float64Array(this.n * 3); for (let i = 0; i < this.n; i++) { const r = Math.floor(i / C); if (r < 2) this.porta(i, g.pesi[i], v); else { const t = Math.min(0.75, (r - 1) * 0.07), s = Math.max(0, Math.min(1, 0.5 + g.p[i * 3] * 4)); this.porta(i, [[i0, 1 - t], [iS, t * s], [iD, t * (1 - s)]], v); } meta[i * 3] = v.x; meta[i * 3 + 1] = v.y; meta[i * 3 + 2] = v.z; }
    let salto = this.nuova; if (!salto) { const d = Math.hypot(meta[0] - x[0], meta[1] - x[1], meta[2] - x[2]); salto = d > 0.6; } if (salto) { x.set(meta); o.set(meta); this.nuova = false; }
    /* Corpi contro cui la stoffa striscia: capsule per le gambe, palla schiacciata per la pancia */
    const pt = n => new T.Vector3().setFromMatrixPosition(B[n].matrixWorld), Q = this.caps; let nq = 0;
    const capsula = (a, b, ra, rb) => { const bx = b.x - a.x, by = b.y - a.y, bz = b.z - a.z; Q[nq] = a.x; Q[nq + 1] = a.y; Q[nq + 2] = a.z; Q[nq + 3] = bx; Q[nq + 4] = by; Q[nq + 5] = bz; Q[nq + 6] = bx * bx + by * by + bz * bz; Q[nq + 7] = ra; Q[nq + 8] = rb; nq += 9; };
    for (const s of 'SD') { const h = pt('coscia' + s), k = pt('gamba' + s), a = pt('piede' + s); capsula(h, k, g.coscia, g.ginocchio); capsula(k, a, g.ginocchio, 0.085); }
    const pm = this.M[nomi.indexOf('pancia')], pi = pm.clone().invert(), [, py, pz, rx, ry, rz] = g.pancia, PASSI = 3, IT = 5, dt2 = 9.8 * (1 / 60 / PASSI) ** 2;
    const a0 = x.slice(0, C * 6), a1 = meta.slice(0, C * 6), capi = this.capi, molla = this.molla, L = capi.length / 2;
    for (let q = 1; q <= PASSI; q++) {
      const f = q / PASSI; for (let i = 0; i < C * 6; i++) x[i] = o[i] = a0[i] + (a1[i] - a0[i]) * f;
      for (let i = C * 2; i < this.n; i++) { const k = i * 3, wx = vento * 0.00002; for (let c = 0; c < 3; c++) { const now = x[k + c], ve = (now - o[k + c]) * 0.985; o[k + c] = now; x[k + c] = now + ve + (c === 1 ? -dt2 : c === 0 ? wx : 0); x[k + c] += (meta[k + c] - x[k + c]) * 0.012; } }
      for (let it = 0; it < IT; it++) {
        for (let q = 0; q < L; q++) { const A = capi[q * 2], D = capi[q * 2 + 1], l = molla[q * 4], fa = molla[q * 4 + 2], fb = molla[q * 4 + 3], dx = x[D] - x[A], dy = x[D + 1] - x[A + 1], dz = x[D + 2] - x[A + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-9, k = (d - l) / d * molla[q * 4 + 1]; x[A] += dx * k * fa; x[A + 1] += dy * k * fa; x[A + 2] += dz * k * fa; x[D] -= dx * k * fb; x[D + 1] -= dy * k * fb; x[D + 2] -= dz * k * fb; }
        if (it % 2 === 0 || it === IT - 1) for (let i = C * 2; i < this.n; i++) {
          const k = i * 3; for (let c = 0; c < 36; c += 9) { const bx = Q[c + 3], by = Q[c + 4], bz = Q[c + 5], ra = Q[c + 7], px = x[k] - Q[c], p2 = x[k + 1] - Q[c + 1], p3 = x[k + 2] - Q[c + 2], t = Math.max(0, Math.min(1, (px * bx + p2 * by + p3 * bz) / Q[c + 6])), dx = px - bx * t, dy = p2 - by * t, dz = p3 - bz * t, d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-9, r = ra + (Q[c + 8] - ra) * t; if (d < r) { const e = (r - d) / d; x[k] += dx * e; x[k + 1] += dy * e; x[k + 2] += dz * e; o[k] += (x[k] - o[k]) * 0.25; o[k + 2] += (x[k + 2] - o[k + 2]) * 0.25; } }
          v.set(x[k], x[k + 1], x[k + 2]).applyMatrix4(pi); const e = Math.hypot(v.x / (rx + 0.02), (v.y - py) / (ry + 0.02), (v.z - pz) / (rz + 0.02)); if (e < 1 && e > 0.2) { v.set(v.x / e, (v.y - py) / e + py, (v.z - pz) / e + pz).applyMatrix4(pm); x[k] = v.x; x[k + 1] = v.y; x[k + 2] = v.z; }
          if (x[k + 1] < 0.012) x[k + 1] = 0.012;
        }
      }
    }
    this.disegna();
  }
  disegna() {
    const x = this.x, C = this.g.colonne, R = this.g.righe, P = this.pos.array, N = this.nor.array, segno = Math.sign(this.m.gruppo.scale.x), indici = segno < 0 ? this.rovescio : this.dritto; P.set(x); if (this.G.index !== indici) this.G.setIndex(indici);
    for (let j = 0; j < R; j++) for (let i = 0; i < C; i++) {
      const k = (j * C + i) * 3, l = (j * C + Math.max(0, i - 1)) * 3, r = (j * C + Math.min(C - 1, i + 1)) * 3, u = (Math.max(0, j - 1) * C + i) * 3, d = (Math.min(R - 1, j + 1) * C + i) * 3, ax = x[r] - x[l], ay = x[r + 1] - x[l + 1], az = x[r + 2] - x[l + 2], bx = x[u] - x[d], by = x[u + 1] - x[d + 1], bz = x[u + 2] - x[d + 2];
      let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx; const q = segno / (Math.hypot(nx, ny, nz) || 1); N[k] = nx * q; N[k + 1] = ny * q; N[k + 2] = nz * q;
    }
    this.pos.needsUpdate = this.nor.needsUpdate = true;
  }
}
PF.Gonna = Gonna;
})();
