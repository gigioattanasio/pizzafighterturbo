/* L'incontro: round, tempo, contatti fra i lottatori, vittoria. Produce eventi che grafica e suoni leggono. */
(function () {
'use strict';
const PF = globalThis.PF = globalThis.PF || {};
const tocca = (a, b) => a[0] < b[1] && a[1] > b[0] && a[2] < b[3] && a[3] > b[2];
const DURATE = { annuncio: 95, fineRound: 300 };

/* Numeri casuali ripetibili: stesso seme, stesso incontro */
PF.caso = seme => { let s = (seme >>> 0) || 1; return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };

class Incontro {
  constructor({ a = 'porzione', b = 'tramontoscuro', roundPerVincere = PF.regole.roundPerVincere, tempo = PF.regole.tempo, seme = 1, intro = true, introduzione = [105, 105] } = {}) {
    this.L = [new PF.Lottatore(a, 0), new PF.Lottatore(b, 1)]; this.L[0].altro = this.L[1]; this.L[1].altro = this.L[0];
    this.roundPerVincere = roundPerVincere; this.tempoRound = tempo; this.caso = PF.caso(seme);
    this.round = 1; this.ora = 0; this.eventi = []; this.esiti = []; this.vincitore = null; this.spareggi = 0;
    this.introduzione = introduzione;                               // quanto dura la presentazione di ognuno
    this.nuovoRound(intro);
  }
  evento(tipo, dati = {}) { this.eventi.push(Object.assign({ tipo }, dati)); }
  get siLotta() { return this.fase === 'lotta'; }

  nuovoRound(intro) {
    for (const f of this.L) { const altro = f.altro; f.perRound(); f.altro = altro; }
    this.proiettili = []; this.fermo = 0; this.tempo = this.tempoRound * 60; this.esito = null;
    this.cambia(intro ? 'intro' : 'annuncio'); if (intro) for (const f of this.L) f.vai('intro');
  }
  cambia(fase) { this.fase = fase; this.tf = 0; this.evento(fase, { round: this.round }); }

  /* Un fotogramma. ing = i tasti dei due lottatori */
  passo(ing0 = {}, ing1 = {}) {
    this.eventi = []; this.ora++; this.L[0].comandi.leggi(ing0, this.L[0].dir); this.L[1].comandi.leggi(ing1, this.L[1].dir);
    if (this.fermo > 0) { this.fermo--; return this.eventi; }
    this.tf++;
    if (this.fase === 'intro' && this.tf >= this.introduzione[0] + this.introduzione[1]) { for (const f of this.L) f.vai('fermo'); this.cambia('annuncio'); }
    else if (this.fase === 'annuncio' && this.tf >= DURATE.annuncio) { for (const f of this.L) f.comandi.dimentica(); this.cambia('lotta'); }

    for (const f of this.L) f.passo(this);
    this.separa(); this.contatti(); this.voli();
    for (const f of this.L) if (f.vitaRossa > f.vita && f.stato !== 'colpito' && f.stato !== 'vola') f.vitaRossa = Math.max(f.vita, f.vitaRossa - 6);

    if (this.fase === 'lotta') {
      for (const f of this.L) if (!f.ko) f.ricarica(this);
      this.tempo--; if (this.tempo > 0 && this.tempo <= 600 && this.tempo % 60 === 0) this.evento('conto', { s: this.tempo / 60 });
      /* La fine dipende solo dalla vita e dal tempo, mai dallo stato: vale anche per il KO su presa */
      if (this.L.some(f => f.vita <= 0)) this.chiudi('ko'); else if (this.tempo <= 0) this.chiudi('tempo');
    } else if (this.fase === 'fineRound') this.passoFine();
    return this.eventi;
  }

  /* I corpi non si attraversano e non escono dall'arena */
  separa() {
    const [a, b] = this.L, R = PF.regole; const dentro = f => { f.x = Math.max(-R.bordo, Math.min(R.bordo, f.x)); }; dentro(a); dentro(b);
    const fermi = ['vola', 'aTerra', 'presaSubisce', 'presaEsegue'], solido = f => !fermi.includes(f.stato) && f.y < 0.75;
    if (solido(a) && solido(b) && Math.abs(a.y - b.y) < 0.9) {
      const min = (a.dati.mezzo + b.dati.mezzo) * 0.98, d = b.x - a.x, s = Math.sign(d) || (a.indice ? -1 : 1), manca = min - Math.abs(d);
      if (manca > 0) { a.x -= s * manca / 2; b.x += s * manca / 2; const fa = a.x, fb = b.x; dentro(a); dentro(b); b.x += a.x - fa; a.x += b.x - fb; dentro(a); dentro(b); }
    }
    const lontani = Math.abs(a.x - b.x) - R.distanzaMax; if (lontani > 0) { const s = Math.sign(b.x - a.x); a.x += s * lontani / 2; b.x -= s * lontani / 2; }
  }

  contatti() {
    if (this.fase !== 'lotta') return;
    /* Prima si raccolgono tutti i contatti, poi si applicano: due colpi insieme valgono entrambi */
    const colpi = [];
    for (const f of this.L) {
      if (f.stato !== 'attacco') continue; const m = f.mossa, v = f.altro;
      if (m.id === 'presa') {
        if (f.t < m.avvio || f.t >= m.avvio + m.attivi || f.contatto) continue;
        const afferrabile = !v.intoccabile && v.aTerraOra && !['colpito', 'parata', 'stacca', 'aria'].includes(v.stato);
        if (afferrabile && Math.abs(v.x - f.x) <= m.portata) colpi.push(() => { if (f.stato === 'attacco' && f.mossa === m && v.stato !== 'presaEsegue') this.afferra(f, v, m); });
      } else if (f.attiva() && !f.contatto && !v.intoccabile) {
        const A = f.area(), C = v.corpo(); if (!tocca(A, C)) continue;
        const x = f.dir > 0 ? Math.min(A[1], v.x + 0.02) : Math.max(A[0], v.x - 0.02), y = Math.max(A[2], Math.min(A[3], (Math.max(A[2], C[2]) + Math.min(A[3], C[3])) / 2));
        colpi.push(() => { f.contatto = true; this.colpisci(f, v, f.stato === 'attacco' && f.mossa === m ? f.colpoOra() : m, x, y, f.dir); });
      }
    }
    for (const c of colpi) c();
  }

  colpisci(f, v, m, x, y, verso) {
    const forza = m.forza || m.annulla || (m.id.endsWith('H') || m.id === 'speciale' ? 3 : m.id.endsWith('M') ? 2 : 1);
    if (v.para(m.altezza, verso)) {
      v.vai('parata', m.parato); this.fermo = Math.max(this.fermo, Math.round(m.fermo * 0.7)); this.respingi(f, v, m.spinta * 1.1, verso);
      if (m.id === 'speciale') this.togli(v, Math.min(Math.round(m.danno * 0.12), v.vita - 1));          // il danno su parata non mette mai KO
      this.evento('parata', { chi: v.indice, da: f.indice, x, y, forza, verso }); return;
    }
    f.aSegno = true; const contro = v.stato === 'attacco' && !v.inRecupero, sfotto = v.stato === 'sfotto';
    f.combo = ['colpito', 'vola'].includes(v.stato) ? f.combo + 1 : 1; if (f.combo === 1) f.dannoCombo = 0;
    let danno = m.danno * Math.max(0.35, 1 - 0.1 * (f.combo - 1)); if (contro) danno *= 1.2; if (sfotto) danno *= 1.5; if (f.carica) { danno *= 1.25; f.carica = false; }
    danno = Math.round(danno * (v.dati.difesa || 1)); f.dannoCombo += danno; if (m.rallenta) { v.impastato = m.rallenta; this.evento('impastato', { chi: v.indice, x: v.x }); } this.togli(v, danno); v.carica = false; v.bassa = v.basso; v.mossa = null;
    v.reazione = m.reazione; v.forza = forza; v.versoColpo = verso;
    const cade = v.vita <= 0 || m.atterra || v.y > 0;
    if (cade) this.abbatti(v, verso, v.vita <= 0 ? (m.reazione === 'spazza' ? 0.6 : 1.25) : m.reazione === 'spazza' ? 0.45 : 1);
    else { v.vai('colpito', m.stordisce + (contro ? 4 : 0)); this.respingi(f, v, m.spinta * (1 + 0.15 * (f.combo - 1)), verso); }
    this.fermo = Math.max(this.fermo, m.fermo + (contro ? 3 : 0) + (v.vita <= 0 ? 12 : 0));
    this.evento('colpo', { chi: f.indice, su: v.indice, x, y, forza, danno, verso, contro, sfotto, mossa: m.id, combo: f.combo, reazione: m.reazione, ko: v.vita <= 0 });
  }
  /* Unico punto in cui si perde vita */
  togli(v, danno) { v.vita = Math.max(0, v.vita - danno); if (v.vita <= 0) v.ko = true; }
  abbatti(v, verso, k) { v.vai('vola'); v.vx = verso * 0.036 * Math.max(0.7, k) / v.dati.peso; v.vy = 0.075 * k; v.y = Math.max(v.y, 0.001); v.dir = -verso; v.spinta = 0; }
  /* Contro il bordo arretra chi colpisce */
  respingi(f, v, s, verso) { const muro = verso > 0 ? v.x >= PF.regole.bordo - 0.05 : v.x <= -PF.regole.bordo + 0.05; if (muro && f.aTerraOra) f.spinta = -verso * s; else { v.spinta = verso * s / v.dati.peso; if (f.aTerraOra) f.spinta = -verso * s * 0.25; } }

  afferra(f, v, m) {
    f.contatto = true;
    f.vai('presaEsegue', m.durata); f.mossaPresa = m; v.mossa = null; v.vai('presaSubisce'); v.dir = -f.dir; v.distanzaPresa = f.dati.mezzo + v.dati.mezzo + 0.04; f.spinta = v.spinta = 0;
    v.x = f.x + f.dir * v.distanzaPresa; if (Math.abs(v.x) > PF.regole.bordo) { const s = v.x - Math.sign(v.x) * PF.regole.bordo; v.x -= s; f.x -= s; }
    v.comandi.consuma('L', 'M'); this.evento('presa', { chi: f.indice, su: v.indice, x: (f.x + v.x) / 2 });
  }
  /* Chi è afferrato può liberarsi nei primi fotogrammi con la stessa combinazione */
  liberaSe(v) {
    const f = v.altro; if (v.stato !== 'presaSubisce' || v.t > PF.regole.scioglie || !v.comandi.presa()) return;
    for (const [q, s] of [[f, -f.dir], [v, f.dir]]) { q.vai('sciolto', 24); q.spinta = s * 0.07; q.comandi.consuma('L', 'M'); }
    this.evento('sciolta', { x: (f.x + v.x) / 2, y: 1.3 });
  }
  lancia(f, v) {
    if (v.stato !== 'presaSubisce') return; const m = f.mossaPresa, danno = Math.round(m.danno * (v.dati.difesa || 1)); f.combo = 1; f.dannoCombo = danno; this.togli(v, danno); v.carica = false;
    v.reazione = 'corpo'; v.forza = 3; v.versoColpo = f.dir; this.abbatti(v, f.dir, 1.25); this.fermo = Math.max(this.fermo, v.vita <= 0 ? 20 : 8);
    this.evento('colpo', { chi: f.indice, su: v.indice, x: v.x, y: 1.1, forza: 3, danno, verso: f.dir, mossa: 'presa', combo: 1, reazione: 'corpo', ko: v.vita <= 0 });
  }

  /* tiro = altezza, oppure { y, vx, sale } quando i lanci di una stessa mossa hanno parabole diverse */
  spara(f, m, tiro = m.daY) { const { y, vx = m.velocita, sale = m.sale || 0 } = typeof tiro === 'object' ? tiro : { y: tiro }; this.proiettili.push({ di: f.indice, m, x: f.x + f.dir * m.daX, y, vx: f.dir * vx, vy: sale, t: 0, muto: 0, id: this.ora * 2 + f.indice }); this.evento('sparo', { chi: f.indice, x: f.x + f.dir * m.daX, y }); }
  voli() {
    for (const v of this.L) this.liberaSe(v);
    for (const p of this.proiettili) {
      const m = p.m; p.t++; if (p.muto > 0) p.muto--;
      if (p.fuoco) { if (p.t > p.fuoco.vita) p.finito = true; }
      else {
        if (m.gravita) { p.y += p.vy; p.vy -= m.gravita; }
        /* la pizza con dedica rallenta, si ferma e torna più bassa verso chi l'ha lanciata */
        if (m.ritorna) { const v0 = Math.sign(p.vx0 = p.vx0 || p.vx) * m.velocita; p.vx = v0 * Math.max(-1, 1 - p.t / m.ritorna); if (p.t === m.ritorna) p.muto = 0; if (p.t > m.ritorna) { p.y = Math.max(0.85, p.y - 0.012); if ((p.x - this.L[p.di].x) * Math.sign(v0) < 0.35) { p.finito = true; this.evento('ripresa', { chi: p.di, x: p.x, y: p.y }); } } }
        p.x += p.vx; if (Math.abs(p.x) > PF.regole.bordo + 2.5) p.finito = true;
        if (m.gravita && p.y < m.raggio * 0.6 && !p.finito) {
          if (m.fuoco) { p.fuoco = m.fuoco; p.t = 0; p.vx = p.vy = 0; p.y = 0; p.muto = 0; p.m = { ...m, ...m.fuoco, id: 'fuoco', atterra: false, fermo: 5, stordisce: 16, parato: 10, spinta: 0.05, forza: 1, reazione: 'gambe' }; this.evento('incendio', { x: p.x }); }
          else { p.finito = true; this.evento('proiettileFine', { x: p.x, y: 0.1, aspetto: m.aspetto }); } }
      }
      if (this.fase !== 'lotta' || p.finito || p.muto) continue;
      const v = this.L[1 - p.di], r = m.raggio, zona = p.fuoco ? [p.x - p.fuoco.largo, p.x + p.fuoco.largo, 0, p.fuoco.alto] : [p.x - r, p.x + r, p.y - r, p.y + r];
      if (!p.fuoco && v.mossa && v.mossa.devia && v.attiva() && tocca(zona, v.area())) { p.finito = true; this.evento('proiettileFine', { x: p.x, y: p.y, aspetto: m.aspetto, deviato: true }); continue; }
      if (!v.intoccabile && tocca(zona, v.corpo())) { this.colpisci(this.L[p.di], v, p.m, p.x, Math.max(0.3, p.y), Math.sign(p.vx) || Math.sign(v.x - p.x) || 1); if (m.ritorna && !p.colpi) { p.colpi = 1; p.muto = 30; p.m = { ...m, danno: Math.round(m.danno * 0.6), stordisce: 16, parato: 10, forza: 1 }; } else p.finito = true; if (!p.fuoco) this.evento('proiettileFine', { x: p.x, y: p.y, aspetto: m.aspetto, resta: !p.finito }); }
    }
    for (const p of this.proiettili) for (const q of this.proiettili) if (p !== q && p.di !== q.di && !p.finito && !q.finito && !p.fuoco && !q.fuoco && Math.abs(p.x - q.x) < 0.3 && Math.abs(p.y - q.y) < 0.5) { p.finito = q.finito = true; this.evento('proiettileFine', { x: p.x, y: p.y, aspetto: p.m.aspetto }); }
    this.proiettili = this.proiettili.filter(p => !p.finito);
  }

  chiudi(modo) {
    const [a, b] = this.L, vince = a.vita === b.vita ? null : a.vita > b.vita ? 0 : 1;
    /* "Perfetto" si calcola sulla vita di adesso: non può restare acceso dal round prima */
    this.esito = { round: this.round, modo, vince, perfetto: vince !== null && this.L[vince].vita === PF.regole.vita }; this.esiti.push(this.esito);
    if (vince === null) { a.roundVinti++; b.roundVinti++; } else this.L[vince].roundVinti++;
    this.cambia('fineRound'); this.evento(modo === 'ko' ? 'ko' : 'tempoScaduto', this.esito);
  }
  passoFine() {
    const { vince } = this.esito;
    if (this.tf > 50) for (const f of this.L) {
      if (f.stato === 'vittoria' || f.stato === 'sconfitta' || f.ko || !f.libero) continue;
      if (vince === f.indice) { f.vai('vittoria'); this.evento('esulta', { chi: f.indice, perfetto: this.esito.perfetto }); } else f.vai('sconfitta');
    }
    if (this.tf < DURATE.fineRound) return;
    const n = this.roundPerVincere, [a, b] = this.L.map(f => f.roundVinti);
    if (a >= n || b >= n) {
      if (a === b && this.spareggi < 1) { this.spareggi++; this.L[0].roundVinti = this.L[1].roundVinti = n - 1; }
      else { this.vincitore = a === b ? null : a > b ? 0 : 1; this.cambia('finito'); return; }
    }
    this.round++; this.nuovoRound(false);
  }
}
PF.Incontro = Incontro;
})();
