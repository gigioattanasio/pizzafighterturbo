/* Legge lo stato di un lottatore e muove il suo modello: sceglie l'animazione, la raccorda alla precedente,
   tiene i piedi piantati a terra e fa seguire pancia, cappello e grembiule. */
(function () {
'use strict';
const PF = globalThis.PF = globalThis.PF || {}, { CANALI: K, N, curva, specchia } = PF.pose, RAD = Math.PI / 180;
const IN_ARIA = { aria: 1, vola: 1, aTerra: 1, rialza: 1, presaSubisce: 1 };
const piano = u => u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u);

class Animatore {
  constructor(f, modello, senzaStoffa) { this.f = f; this.m = modello; this.an = PF.animazioni.prepara(f.id, modello.sch); this.senzaStoffa = senzaStoffa; this.P = new Float64Array(N); this.Q = new Float64Array(N); this.scia = []; this.azzera(); }
  azzera() {
    const f = this.f; this.prima = null; this.dir = f.dir; this.giro = 0; this.scarto = new Float64Array(N); this.fonde = 1; this.quanto = 1; this.ora = this.ora || Math.floor(Math.random() * 100);
    this.piedi = { S: null, D: null }; this.pancia = [0, 0, 0, 0, 0, 0]; this.cap = [0, 0, 0, 0]; this.vecchio = null; this.scia.length = 0; this.battito = 90; if (this.m.gonna) this.m.gonna.nuova = true;
  }
  /* Quale animazione, a che punto, e in quanti fotogrammi raccordarla */
  scegli() {
    const f = this.f, v = f.altro, an = this.an, R = PF.regole, tAria = (R.saltoVy - f.vy) / R.gravita;
    switch (f.stato) {
      case 'attacco': return [f.mossa.id, an[f.mossa.id], f.t, Math.max(2, Math.min(7, f.mossa.avvio - 2))];
      case 'accovacciato': case 'fermo': case 'cammina': {
        const minaccia = f.comandi.avanti < 0 && v && v.stato === 'attacco' && !v.inRecupero && Math.abs(v.x - f.x) < 2; const giu = f.stato === 'accovacciato';
        if (minaccia) return giu ? ['pb', an.prendi('parataBassa', 1, 1), 0, 4] : ['pa', an.prendi('parata', 1, 1), 0, 4]; return giu ? ['giu', an.accovacciato, 0, 7] : ['guardia', an.guardia, 0, 9]; }
      case 'parata': return ['parata', an.prendi(f.bassa ? 'parataBassaColpo' : 'parataColpo', f.durata, 1), f.t, 2];
      case 'colpito': return ['colpito', an.prendi(f.bassa ? 'colpitoGiu' : f.reazione === 'corpo' ? 'colpitoCorpo' : f.reazione === 'gambe' ? 'colpitoGambe' : 'colpitoAlto', f.durata, f.bassa || f.reazione === 'gambe' ? 1 : f.forza), f.t, 2];
      case 'vola': if (f.t <= 1 || !this.volo) this.volo = Math.max(12, (f.vy + Math.sqrt(f.vy * f.vy + 2 * R.gravita * f.y)) / R.gravita + f.t); return ['vola', an.prendi(f.reazione === 'spazza' ? 'volaSpazza' : 'vola', 1, 1), Math.min(1, f.t / this.volo), 3];
      case 'aria': return ['aria', an.prendi('aria', 42, 1), Math.max(0, Math.min(42, tAria)), 5];
      case 'stacca': return ['stacca', an.prendi('stacca', 4, 1), f.t, 4]; case 'atterra': return ['atterra', an.prendi('atterra', 4, 1), f.t, 3];
      case 'scatto': return ['scatto', an.prendi(f.verso > 0 ? 'scattoAvanti' : 'scattoIndietro', 18, 1), f.t, 4];
      case 'aTerra': return ['aTerra', an.prendi('aTerra', 26, 1), f.t, 2]; case 'rialza': return ['rialza', an.prendi('rialza', 30, 1), f.t, 4];
      case 'presaEsegue': return ['presaEsegue', an.presaEsegue, f.t, 4]; case 'presaSubisce': return ['presaSubisce', an.afferratoDa(v.id), f.t, 5];
      case 'sciolto': return ['sciolto', an.prendi('sciolto', 24, 1), f.t, 4]; case 'sfotto': return ['sfotto', an.sfotto, f.t, 6];
      case 'vittoria': return ['vittoria', an.vittoria, f.t > 130 ? 80 + (f.t - 80) % 50 : f.t, 10]; case 'sconfitta': return ['sconfitta', an.prendi('sconfitta', 60, 1), f.t > 60 ? 30 + (f.t - 30) % 30 : f.t, 12];
      case 'intro': return ['intro', an.intro, f.t, 1];
      default: return ['guardia', an.guardia, 0, 8];
    }
  }

  passo(fermo) {
    const f = this.f, P = this.P, g = this.m.gruppo;
    if (fermo && this.prima) { const v = f.stato === 'colpito' || f.stato === 'vola' ? 0.016 : f.stato === 'parata' ? 0.008 : 0; g.position.x = f.x + (fermo % 4 < 2 ? v : -v); g.updateMatrixWorld(true); return; }
    this.ora++; const [nome, anim, t, n] = this.scegli(), chiave = nome + (f.mossa ? f.mossa.id : ''), nuova = this.prima && (chiave !== this.prima || (t < this.tPrima && !['vittoria', 'sconfitta', 'guardia'].includes(nome)));
    if (this.prima && f.dir !== this.dir) { this.gira(); }
    curva(anim, t, P);
    if (nuova || this.voltato) { const d = this.scarto; for (let i = 0; i < N; i++) d[i] = this.Q[i] - P[i]; this.fonde = 0; this.quanto = this.voltato && nome === 'guardia' ? 11 : n; if (nuova && nome === 'vola') this.volo = null; this.voltato = false; }
    this.prima = chiave; this.tPrima = t;
    if (this.fonde < 1) { this.fonde = Math.min(1, this.fonde + 1 / this.quanto); const e = 1 - piano(this.fonde); for (let i = 0; i < N; i++) P[i] += this.scarto[i] * e; }
    this.Q.set(P); this.Q.mani = P.mani;                                                              // posa pura, prima dei ritocchi
    this.vivo(P, nome); this.piante(P, nome);

    this.giro *= 0.72; if (Math.abs(this.giro) < 0.02) this.giro = 0; this.m.giro.rotation.y = Math.PI / 2 + this.giro;
    g.position.set(f.x, f.y, 0); g.scale.x = f.dir;
    this.battito--; if (this.battito < -5) this.battito = 90 + Math.random() * 160; const b = this.battito < 0 ? 1 - Math.abs(this.battito + 3) / 3 : 0;
    this.m.posa(P, { pancia: this.pancia, cappello: [this.cap[0], this.cap[1]], battito: Math.max(b, 0.12) });
    if (this.m.arma) PF.pizzaioli.mostraArma(this.m, f); this.molle(); this.segnaScia(anim, t); if (this.m.gonna && !this.senzaStoffa) this.m.gonna.passo(Math.sin(this.ora * 0.03) * 6);
    this.m.uniformi.uLividi.value += ((1 - f.vita / PF.regole.vita) - this.m.uniformi.uLividi.value) * 0.05;
  }
  /* Cambio di lato: la posa si specchia e il corpo gira passando dalla parte della telecamera */
  gira() { this.dir = this.f.dir; this.Q = specchia(this.Q); this.giro = this.f.stato === 'vola' ? 0 : -Math.PI; const p = this.piedi; this.piedi = { S: null, D: null }; this.voltato = true; }

  /* Respiro, molleggio, fatica, sguardo che segue l'avversario */
  vivo(P, nome) {
    const f = this.f, o = this.ora, stanco = 1 - f.vita / PF.regole.vita, w = 0.075 + 0.045 * stanco, r = Math.sin(o * w), r2 = Math.sin(o * w - 0.9), quieto = ['guardia', 'giu', 'pa', 'pb', 'sconfitta', 'intro', 'vittoria'].includes(nome) ? 1 : 0.25, forte = quieto * (1 + 1.2 * stanco);
    P[K.a[0] + 1] += (r * 0.007 - 0.004) * forte; P[K.s[0]] += (r2 * 1.3 + stanco * 3) * RAD * forte; P[K.t[0]] += r * 0.8 * RAD * forte; P[K.mS[0] + 1] += r2 * 0.01 * forte; P[K.mD[0] + 1] += Math.sin(o * w - 1.3) * 0.012 * forte; P[K.mS[0] + 2] += Math.sin(o * w * 0.5) * 0.012 * forte; P[K.bocca[0]] += stanco * 0.25 * (0.5 + 0.5 * r) * quieto;
    if (nome === 'guardia') { P[K.a[0]] += Math.sin(o * w * 0.5) * 0.008; P[K.b[0] + 1] += Math.sin(o * w * 0.5) * 2 * RAD; if (f.stato === 'cammina') { const v = f.verso; this.pende = (this.pende || 0) + (v * 5 - (this.pende || 0)) * 0.2; } else this.pende = (this.pende || 0) * 0.85; P[K.s[0]] += this.pende * RAD; P[K.a[0] + 2] += this.pende * 0.004; }
    const v = f.altro; if (v && (nome === 'guardia' || nome === 'giu')) P[K.t[0]] -= Math.atan2(v.y * 0.8, Math.max(0.6, Math.abs(v.x - f.x))) * 0.7;
  }

  /* Piedi: chi appoggia resta fermo sul selciato anche se il corpo si sposta; quando è troppo lontano fa un passo vero */
  piante(P, nome) {
    const f = this.f, vel = this.xPrima === undefined ? 0 : (f.x - this.xPrima) * f.dir; this.xPrima = f.x; const libero = IN_ARIA[f.stato] || this.giro !== 0;
    for (const s of 'SD') {
      const i = K['f' + s][0], q = this.piedi[s] || (this.piedi[s] = { e: 0, ex: 0, mondo: null, passo: 0 }), altro = this.piedi[s === 'S' ? 'D' : 'S'], z = P[i + 2], x = P[i];
      if (libero || P[i + 1] > 0.012) { q.e *= 0.7; q.ex *= 0.7; q.passo = 0; q.mondo = null; }
      else if (q.passo > 0) { q.u += 1 / q.passo; const u = piano(q.u); q.e = q.da + (q.a - q.da) * u; q.ex = q.dax * (1 - u); P[i + 1] += Math.sin(Math.PI * Math.min(1, q.u)) * 0.055; P[i + 3] += Math.sin(Math.PI * Math.min(1, q.u) * 2) * 16 * RAD; if (q.u >= 1) q.passo = 0; q.mondo = [x + q.ex, f.x + f.dir * (z + q.e)]; }
      else {
        if (q.mondo) { q.e = (q.mondo[1] - f.x) * f.dir - z; q.ex = q.mondo[0] - x; } else q.mondo = [x + q.ex, f.x + f.dir * (z + q.e)];
        const d = Math.hypot(q.e, q.ex), soglia = f.stato === 'cammina' ? 0.1 : f.stato === 'attacco' ? 0.16 : 0.085, occupato = altro && altro.passo > 0;
        if ((d > soglia && !occupato) || d > 0.3) { q.passo = f.stato === 'cammina' ? 8 : 6; q.u = 0; q.da = q.e; q.dax = q.ex; q.a = Math.max(-0.14, Math.min(0.14, vel * 6)); }
      }
      P[i + 2] += q.e; P[i] += q.ex;
    }
  }
  /* Pancia e cappello: masse attaccate con una molla */
  molle() {
    const p = this.m.sch.W.vita, h = this.m.sch.W.testa, f = this.f, ora = [f.x * f.dir + p.z, f.y + p.y, f.x * f.dir + h.z, f.y + h.y], V = this.vecchio;
    if (V && V.dir === f.dir) {
      const v = ora.map((q, i) => q - V.p[i]), a = v.map((q, i) => Math.max(-0.05, Math.min(0.05, q - V.v[i]))), B = this.pancia, C = this.cap;
      for (const [i, acc] of [[2, a[0]], [1, a[1]]]) { B[i + 3] += -0.13 * B[i] - 0.17 * B[i + 3] - acc * 1.1; B[i] = Math.max(-0.05, Math.min(0.055, B[i] + B[i + 3])); }
      C[2] += -0.16 * C[0] - 0.2 * C[2] - a[2] * 5; C[0] = Math.max(-0.4, Math.min(0.4, C[0] + C[2])); this.vecchio = { p: ora, v, dir: f.dir };
    } else this.vecchio = { p: ora, v: [0, 0, 0, 0], dir: f.dir };
  }
  /* Punto che colpisce, per la scia */
  segnaScia(anim, t) {
    const f = this.f, m = f.stato === 'attacco' ? f.mossa : null; if (m && anim.con && t >= m.avvio - 4 && t <= m.avvio + m.attivi + 2) { const p = this.m.sch.punto(anim.con), s = this.m.giro.localToWorld(p); this.scia.push([s.x, s.y, s.z]); if (this.scia.length > 9) this.scia.shift(); } else if (this.scia.length) this.scia.shift();
  }
}
PF.Animatore = Animatore;
})();
