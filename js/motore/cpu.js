/* La CPU usa gli stessi tasti di un giocatore. Vede l'avversario con il ritardo dei riflessi umani. */
(function () {
'use strict';
const PF = globalThis.PF = globalThis.PF || {};
const LIVELLI = {
  facile:    { riflessi: 24, para: 0.3,  punisce: 0.2,  catena: 0.25, pausa: 26, aggressivo: 0.45 },
  normale:   { riflessi: 16, para: 0.55, punisce: 0.55, catena: 0.6,  pausa: 13, aggressivo: 0.65 },
  difficile: { riflessi: 10, para: 0.78, punisce: 0.9,  catena: 0.9,  pausa: 5,  aggressivo: 0.8 },
  boss:      { riflessi: 10, para: 0.78, punisce: 0.9,  catena: 0.9,  pausa: 5,  aggressivo: 0.85 }
};

class Cpu {
  constructor(lottatore, livello = 'normale', seme = 7) {
    this.f = lottatore; this.k = LIVELLI[livello]; this.caso = PF.caso(seme); this.visti = []; this.piano = 'studia'; this.fine = 0; this.coda = []; this.ora = 0; this.para = null;
  }
  prob(p) { return this.caso() < p; }
  tasti(o) { const f = this.f, d = f.dir > 0, t = {}; if (o.avanti) t[d ? 'dx' : 'sx'] = 1; if (o.indietro) t[d ? 'sx' : 'dx'] = 1; for (const k of ['su', 'giu', 'L', 'M', 'H', 'S', 'T']) if (o[k]) t[k] = 1; return t; }
  /* Mette in fila una sequenza di pressioni: [cosa, fotogrammi] */
  fila(...s) { for (const [o, n] of s) for (let i = 0; i < n; i++) this.coda.push(o); }

  pensa(inc) {
    const f = this.f, v = f.altro, k = this.k; this.ora++;
    this.visti.push({ x: v.x, y: v.y, stato: v.stato, mossa: v.mossa, t: v.t, recupera: v.inRecupero, n: v.mossa ? v.mossa.id + '|' + (this.ora - v.t) : '' }); if (this.visti.length > k.riflessi) this.visti.shift();
    const o = this.visti[0], dist = Math.abs(v.x - f.x); if (!inc.siLotta) { this.coda.length = 0; return {}; }

    /* Difesa: una sola decisione per ogni attacco visto */
    const minaccia = o.mossa && o.stato === 'attacco' && !o.recupera && o.mossa.id !== 'presa' && (o.mossa.area ? dist < f.altro.portata(o.mossa) + f.dati.mezzo + 0.35 : true);
    const palla = inc.proiettili.find(p => p.di !== f.indice && !p.fuoco && Math.sign(f.x - p.x) === Math.sign(p.vx) && Math.abs(p.x - f.x) < 1.5 && p.t > k.riflessi * 0.6);
    const chiave = minaccia ? o.n : palla ? 'p' + palla.id : null;
    if (chiave && chiave !== this.vista) { this.vista = chiave; this.difende = this.prob(k.para); this.basso = o.mossa && o.mossa.altezza === 'basso' ? this.prob(0.8) : this.prob(0.15) && !(o.mossa && o.mossa.altezza === 'sopra'); if (this.difende) this.coda.length = 0; }
    if ((chiave && this.difende) || (f.stato === 'parata' && this.difende)) return this.tasti({ indietro: 1, giu: this.basso });
    if (this.coda.length) return this.tasti(this.coda.shift());

    /* Dopo un contatto continua la catena */
    if (f.stato === 'attacco' && f.contatto && f.mossa.annulla) {
      if (this.catenaDi !== f.mossa || this.catenaT > f.t) { this.catenaDi = f.mossa; this.continua = this.prob(k.catena * (f.aSegno ? 1 : 0.4)); } this.catenaT = f.t;
      if (this.continua && f.t % 2) { const g = f.mossa.annulla; const sp = f.puoSpeciale; return this.tasti(g === 1 ? { M: 1 } : g === 2 ? (!sp || this.prob(0.5) ? { H: 1 } : { S: 1 }) : { S: f.aSegno && sp }); }
      return {};
    }
    if (!f.libero && f.stato !== 'aria') return {};
    if (f.stato === 'aria') { if (!f.haColpitoInAria && f.vy < 0.03 && dist < 1.25) this.fila([{ [this.prob(0.5) ? 'H' : 'M']: 1 }, 2]); return this.coda.length ? this.tasti(this.coda.shift()) : {}; }

    /* Occasioni: avversario scoperto, in salto, o che prende in giro */
    if ((o.recupera || o.stato === 'sfotto' || o.stato === 'atterra') && this.occasione !== o.n + o.stato) { this.occasione = o.n + o.stato; if (this.prob(k.punisce)) return this.colpisci(dist, true); }
    if (o.stato === 'aria' && dist < 1.2 && this.salto !== o.n + inc.round && this.prob(k.punisce * 0.08)) { this.fila([{ giu: 1 }, 1], [{ giu: 1, M: 1 }, 3]); return this.tasti({ giu: 1 }); }
    if (['vola', 'aTerra', 'rialza'].includes(v.stato)) { if (dist > 2.2 && v.stato === 'aTerra' && v.t === 2 && this.prob(0.3)) return this.tasti({ T: 1 }); return dist > 1.35 ? this.tasti({ avanti: 1 }) : {}; }

    if (this.ora >= this.fine) this.decidi(dist, inc);
    switch (this.piano) {
      case 'avanza': if (dist < this.tiro) { this.fine = this.ora + k.pausa * this.caso(); return this.colpisci(dist, false); } return this.tasti({ avanti: 1 });
      case 'arretra': return this.tasti({ indietro: 1 });
      case 'abbassa': return this.tasti({ giu: 1, indietro: 1 });
      default: return {};
    }
  }
  decidi(dist, inc) {
    const k = this.k, r = this.caso(), f = this.f, spara = f.dati.speciale.tipo === 'proiettile', perde = f.vita < f.altro.vita && inc.tempo < 900;
    const gitt = f.dati.speciale.gittata || [1.7, 9]; if (f.puoSpeciale && f.dati.speciale.tipo === 'raffica' && dist > 1.15 && dist < 1.9 && r < 0.1) { this.fila([{ S: 1 }, 2]); this.piano = 'studia'; this.fine = this.ora + 50; return; }
    if (f.puoSpeciale && dist > gitt[0] && dist < gitt[1] && spara && r < 0.22 && !inc.proiettili.some(p => p.di === f.indice)) { this.fila([{ S: 1 }, 2]); this.piano = 'studia'; this.fine = this.ora + 45; return; }
    if (dist > 1.5 && dist < 2.7 && this.prob(0.16 * k.aggressivo)) { this.fila([{ su: 1, avanti: 1 }, 6]); this.fine = this.ora + 50; this.piano = 'studia'; return; }
    /* chi è impastato va raggiunto subito */
    if (f.altro.impastato > 20 && this.prob(0.8)) { this.piano = 'avanza'; this.tiro = 0.75 + 0.35 * this.caso(); this.fine = this.ora + 60; return; }
    if (dist > 2.6 && this.prob(0.3)) { this.fila([{ avanti: 1 }, 3], [{}, 3], [{ avanti: 1 }, 2]); this.fine = this.ora + 22; this.piano = 'studia'; return; }
    const attacca = this.prob(perde ? 0.95 : k.aggressivo + 0.15);
    if (attacca) { this.piano = 'avanza'; this.tiro = 0.75 + 0.5 * this.caso(); this.fine = this.ora + 70; }
    else if (dist < 1.5 && this.prob(0.55)) { this.piano = this.prob(0.7) ? 'arretra' : 'abbassa'; this.fine = this.ora + 10 + 22 * this.caso(); }
    else { this.piano = 'studia'; this.fine = this.ora + 6 + k.pausa * this.caso(); }
  }
  /* Sceglie un colpo che da qui arriva davvero */
  colpisci(dist, punisci) {
    const f = this.f, M = f.dati.mosse, arriva = Object.keys(M).filter(id => id[0] !== 'a' && dist < f.portata(M[id]) + (M[id].area ? f.altro.dati.mezzo - 0.06 : -0.03));
    if (!arriva.length) return this.tasti({ avanti: 1 });
    const peso = id => id === 'presa' ? (punisci ? 0.5 : 1.3) : id.endsWith('L') ? 1.6 : id.endsWith('M') ? 1.5 : punisci ? 2 : 0.9;
    let r = this.caso() * arriva.reduce((s, id) => s + peso(id), 0), id = arriva[0]; for (const q of arriva) { r -= peso(q); if (r <= 0) { id = q; break; } }
    const giu = id[0] === 'c' ? { giu: 1 } : {}, premi = id === 'presa' ? { L: 1, M: 1 } : { [id.slice(-1)]: 1 };
    this.fila([{ ...giu, ...premi }, 2]); return this.tasti({ ...giu, ...premi });
  }
}
PF.Cpu = Cpu;
})();
