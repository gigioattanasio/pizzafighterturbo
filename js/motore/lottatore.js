/* Un lottatore: stato, movimento e mosse. Ogni stato conta i propri fotogrammi in t. */
(function () {
'use strict';
const PF = globalThis.PF = globalThis.PF || {};
const LIBERI = { fermo: 1, cammina: 1, accovacciato: 1 };
const INTOCCABILI = { vola: 1, aTerra: 1, rialza: 1, presaSubisce: 1, presaEsegue: 1, sciolto: 1, vittoria: 1, sconfitta: 1, intro: 1 };

class Lottatore {
  constructor(id, indice) {
    this.id = id; this.indice = indice; this.dati = PF.lottatori[id]; this.comandi = new PF.Comandi(); this.roundVinti = 0;
    this.energia = 0; this.sbloccata = false;                     // la barra delle speciali vale per tutto l'incontro, non per un round
    this.perRound();
  }
  /* Tutto quello che vale per un solo round si azzera qui, senza eccezioni */
  perRound() {
    this.x = this.indice ? 1.05 : -1.05; this.y = 0; this.vx = 0; this.vy = 0; this.dir = this.indice ? -1 : 1;
    this.vita = PF.regole.vita; this.vitaRossa = this.vita; this.ko = false;
    this.mossa = null; this.aSegno = false; this.colpiCatena = 0; this.combo = 0; this.dannoCombo = 0; this.carica = false; this.spinta = 0;
    this.durata = 0; this.reazione = null; this.haColpitoInAria = false; this.altro = null; this.impastato = 0;
    this.comandi.azzera(); this.vai('fermo');
  }
  vai(stato, durata = 0) { this.stato = stato; this.t = 0; this.durata = durata; if (stato !== 'attacco') this.mossa = null; }

  get aTerraOra() { return this.y <= 0; }
  get libero() { return !!LIBERI[this.stato]; }
  get intoccabile() { return !!INTOCCABILI[this.stato] || this.ko || (this.mossa && this.t < (this.mossa.invulnerabile || 0)); }
  get basso() { return this.stato === 'accovacciato' || (this.stato === 'attacco' && this.mossa.id[0] === 'c') || (this.stato === 'parata' && this.bassa) || (this.stato === 'colpito' && this.bassa); }
  get inRecupero() { return this.stato === 'attacco' && this.t >= this.mossa.avvio + this.mossa.attivi; }

  /* Barra delle speciali. Si riempie col tempo e si sblocca solo da piena: da lì ogni speciale consuma una carica.
     Finché ne resta una intera si può continuare, e intanto si ricarica; finite le cariche si richiude fino alla prossima barra piena */
  get puoSpeciale() { return this.sbloccata && this.energia >= PF.regole.tempoCarica; }
  ricarica(inc) {
    const pieno = PF.regole.cariche * PF.regole.tempoCarica; if (this.energia >= pieno) return;
    this.energia = Math.min(pieno, this.energia + (this.dati.ricarica || 1)); if (this.energia >= pieno) { const era = this.sbloccata; this.sbloccata = true; inc.evento('barraPiena', { chi: this.indice, riaperta: !era }); }
  }
  spendi() { this.energia -= PF.regole.tempoCarica; if (this.energia < PF.regole.tempoCarica) this.sbloccata = false; }
  /* Area che può essere colpita: [x0, x1, y0, y1] nel mondo */
  corpo() {
    const m = this.dati.mezzo, sotto = this.stato === 'aria' || (this.stato === 'attacco' && this.y > 0) ? 0.3 : 0;
    return [this.x - m, this.x + m, this.y + sotto, this.y + (this.basso ? 1.18 : this.dati.alto)];
  }
  /* l'ultimo colpo di una raffica è più forte degli altri */
  colpoOra() { const m = this.mossa; if (!m.ripeti || this.t + m.ripeti < m.avvio + m.attivi) return m; return m.finale || (m.finale = { ...m, ...m.ultimo }); }
  attiva() { const m = this.mossa; return this.stato === 'attacco' && m.area && this.t >= m.avvio && this.t < m.avvio + m.attivi; }
  area() { const [a, b, c, d] = this.mossa.area, s = this.dir; return s > 0 ? [this.x + a, this.x + b, this.y + c, this.y + d] : [this.x - b, this.x - a, this.y + c, this.y + d]; }
  /* Fin dove arriva una mossa rispetto ai propri piedi */
  portata(m) { return m.portata || m.area[1] + (m.avanza ? m.avanza[2] : 0); }

  attacca(id, inc) {
    const m = id === 'speciale' ? this.dati.speciale : this.dati.mosse[id];
    this.vai('attacco'); this.mossa = m; this.aSegno = false; this.contatto = false; this.sparato = false;
    if (id === 'speciale') inc.evento('speciale', { chi: this.indice, nome: m.nome, x: this.x });
    return true;
  }
  /* Sceglie il colpo dai tasti. La presa viene prima dei colpi singoli. */
  scegli(inc, soloGrado = 0) {
    const c = this.comandi, aria = !this.aTerraOra, giu = c.y < 0;
    if (!aria && !soloGrado && c.presa()) { c.consuma('L', 'M'); return this.attacca('presa', inc); }
    if (!aria) {
      const pugno = ['H', 'M', 'L'].find(k => c.premuto(k));
      if (c.premuto('S') || (pugno && c.quarto())) {
        if (this.puoSpeciale) { this.spendi(); c.consuma('S', 'L', 'M', 'H'); c.consumaMossa(); return this.attacca('speciale', inc); }
        /* barra non pronta: il tasto speciale avvisa soltanto, la sequenza con un pugno dà il pugno normale */
        if (c.premuto('S')) { c.consuma('S'); inc.evento('barraVuota', { chi: this.indice }); }
      }
    }
    for (const [k, g] of [['H', 3], ['M', 2], ['L', 1]]) {
      if (!c.premuto(k) || g < soloGrado) continue;
      c.consuma(k); if (!aria && !soloGrado) this.dir = Math.sign(this.altro.x - this.x) || this.dir;
      return this.attacca((aria ? 'a' : giu ? 'c' : '') + k, inc);
    }
    return false;
  }

  passo(inc) {
    const c = this.comandi, R = PF.regole, D = this.dati, lento = this.impastato > 0 ? 0.5 : 1; this.t++; if (this.impastato > 0) this.impastato--;
    if (Math.abs(this.spinta) > 0.0005) { this.x += this.spinta; this.spinta *= 0.86; } else this.spinta = 0;
    if (this.libero) { const d = Math.sign(this.altro.x - this.x); if (d && d !== this.dir) { this.dir = d; this.girato = inc.ora; } }

    switch (this.stato) {
      case 'fermo': case 'cammina': case 'accovacciato': {
        if (!inc.siLotta) { if (this.stato !== 'fermo') this.vai('fermo'); break; }
        if (this.scegli(inc)) break;
        if (c.premuto('T') && this.stato !== 'accovacciato') { c.consuma('T'); this.vai('sfotto', 78); inc.evento('sfotto', { chi: this.indice }); break; }
        if (c.y > 0) { this.vai('stacca'); this.verso = c.avanti; break; }
        if (c.y < 0) { if (this.stato !== 'accovacciato') this.vai('accovacciato'); break; }
        if (lento === 1 && c.doppio(1)) { this.vai('scatto', 18); this.verso = 1; inc.evento('scatto', { chi: this.indice }); break; }
        if (lento === 1 && c.doppio(-1)) { this.vai('scatto', 20); this.verso = -1; inc.evento('scatto', { chi: this.indice }); break; }
        if (c.avanti) { if (this.stato !== 'cammina' || this.verso !== c.avanti) { this.vai('cammina'); this.verso = c.avanti; } this.x += this.dir * lento * (c.avanti > 0 ? D.avanti : -D.indietro); }
        else if (this.stato !== 'fermo') this.vai('fermo');
        break;
      }
      case 'scatto': { const n = this.durata, k = Math.sin(Math.PI * Math.min(1, this.t / n)); this.x += this.dir * this.verso * D.scatto * (this.verso > 0 ? 1 : 0.85) * k * Math.PI / 2 / n;
        if (this.t > 9 && this.verso > 0 && this.scegli(inc)) break; if (this.t >= n) this.vai('fermo'); break; }
      case 'stacca': if (this.t >= R.saltoPrepara) { this.vai('aria'); this.vy = R.saltoVy; this.vx = this.verso * this.dir * D.saltoVx * lento; this.y = 0.001; this.haColpitoInAria = false; inc.evento('salto', { chi: this.indice }); } break;
      case 'aria': this.vola(inc); if (this.stato === 'aria' && !this.haColpitoInAria && inc.siLotta && this.scegli(inc)) this.haColpitoInAria = true; break;
      case 'atterra': if (this.t >= R.saltoAtterra) this.vai('fermo'); break;
      case 'attacco': this.passoAttacco(inc); break;
      case 'parata': if (this.t >= this.durata) this.vai(c.y < 0 ? 'accovacciato' : 'fermo'); break;
      case 'colpito': if (this.t >= this.durata) { this.vai(c.y < 0 ? 'accovacciato' : 'fermo'); this.altro.combo = 0; } break;
      case 'vola': this.vola(inc); break;
      case 'aTerra': if (!this.ko && this.t >= this.durata) this.vai('rialza', 30); break;
      case 'rialza': if (this.t >= this.durata) this.vai('fermo'); break;
      case 'presaEsegue': if (this.t === this.mossaPresa.lancio) inc.lancia(this, this.altro); if (this.t >= this.durata) this.vai('fermo'); break;
      case 'presaSubisce': this.x = this.altro.x + this.altro.dir * this.distanzaPresa; break;
      case 'sciolto': if (this.t >= this.durata) this.vai('fermo'); break;
      case 'sfotto': if (this.t >= this.durata) { this.carica = true; inc.evento('sfottoRiuscito', { chi: this.indice }); this.vai('fermo'); } break;
      default: break;                                              // vittoria, sconfitta, intro: li guida l'incontro
    }
  }
  /* Moto in aria: il salto parte già staccato da terra, così non resta mai bloccato */
  vola(inc) {
    this.x += this.vx; this.y += this.vy; this.vy -= PF.regole.gravita;
    if (this.y > 0 || this.vy > 0) return false;
    this.y = 0; this.vy = 0; this.vx = 0;
    if (this.stato === 'vola') { this.vai('aTerra', 26); this.altro.combo = 0; inc.evento('tonfo', { chi: this.indice, x: this.x }); if (this.ko) inc.evento('koATerra', { chi: this.indice }); }
    else { this.vai('atterra'); inc.evento('atterra', { chi: this.indice, x: this.x }); }
    return true;
  }
  passoAttacco(inc) {
    const m = this.mossa, c = this.comandi, inAria = m.id[0] === 'a';
    /* Il secondo tasto della presa può arrivare un attimo dopo il primo */
    if ((m.id === 'L' || m.id === 'M' || m.id === 'cL' || m.id === 'cM') && this.t <= PF.regole.finestraPresa) {
      const altro = m.id.endsWith('L') ? 'M' : 'L', questo = m.id.endsWith('L') ? 'L' : 'M';
      if (c.tenuti[questo] && c.premuto(altro, 2)) { c.consuma('L', 'M'); this.attacca('presa', inc); return; }
    }
    if (m.avanza && this.t > m.avanza[0] && this.t <= m.avanza[1]) this.x += this.dir * m.avanza[2] / (m.avanza[1] - m.avanza[0]);
    if (this.t === Math.max(1, m.avvio - 3)) inc.evento('fendente', { chi: this.indice, mossa: m.id });
    if (m.tipo === 'proiettile' && this.t === m.avvio) inc.spara(this, m, m.salve ? m.salve[0] : m.daY);
    else if (m.salve && this.t > m.avvio && (this.t - m.avvio) % m.ogni === 0 && m.salve[(this.t - m.avvio) / m.ogni]) inc.spara(this, m, m.salve[(this.t - m.avvio) / m.ogni]);
    /* raffica: ogni "ripeti" fotogrammi l'arma può colpire di nuovo */
    if (m.ripeti && this.t > m.avvio && (this.t - m.avvio) % m.ripeti === 0 && this.t < m.avvio + m.attivi) { this.contatto = false; inc.evento('giro', { chi: this.indice, x: this.x }); }
    if (m.tipo === 'onda' && this.t === m.avvio) inc.evento('onda', { chi: this.indice, x: this.x });
    if (inAria) { if (this.vola(inc)) return; }
    /* Catena: solo dopo un contatto e solo verso un colpo più pesante (il leggero si può ripetere due volte) */
    if (this.contatto && m.annulla && this.t >= m.avvio + 1) {
      const grado = m.annulla === 1 && this.colpiCatena < 2 ? 1 : m.annulla + 1, era = m.annulla;
      if (this.scegli(inc, grado)) { this.colpiCatena = era === 1 ? this.colpiCatena + 1 : this.colpiCatena; this.inCatena = true; return; }
    }
    if (this.t >= m.avvio + m.attivi + m.recupero) {
      this.colpiCatena = 0;
      if (this.y > 0) this.vai('aria'); else this.vai(c.y < 0 && m.id[0] === 'c' ? 'accovacciato' : 'fermo');
    }
  }
  /* Sta parando? Indietro rispetto a chi attacca; basso o alto deve corrispondere */
  para(altezza, versoColpo) {
    const c = this.comandi;
    if (!(this.libero || this.stato === 'parata')) return false;
    if (c.x !== versoColpo) return false;
    const giu = c.y < 0; if (altezza === 'basso' && !giu) return false; if (altezza === 'sopra' && giu) return false;
    this.bassa = giu; return true;
  }
}
PF.Lottatore = Lottatore;
})();
