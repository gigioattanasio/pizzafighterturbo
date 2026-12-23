/* La sfida a parole prima delle botte: uno sfotte, l'altro sceglie fra tre risposte. Chi vince comincia col primo colpo più forte.
   60 passi al secondo, senza grafica: si prova in Node. */
(function () {
'use strict';
const PF = globalThis.PF = globalThis.PF || {};
const DURATE = { insulto: 120, scelta: 12 * 60, risposta: 110, esito: 130, attesa: 18 }, BRAVURA = { facile: 0.25, normale: 0.45, difficile: 0.7, boss: 0.85 };

class Sfida {
  /* chi = posto (0 o 1) di chi sfotte; frasi = { i, ok, n1, n2 }; cpu = livello se risponde il computer; durata(posto, testo) = passi che servono a dirla */
  constructor({ chi = 0, frasi, cpu = null, caso = Math.random, durata = () => 0 }) {
    this.chi = chi; this.risponde = 1 - chi; this.frasi = frasi; this.cpu = cpu; this.durata = durata; this.t = 0; this.eventi = []; this.su = 0; this.scelta = -1; this.vince = null; this.tempo = DURATE.scelta; this.prima = null;
    const r = [{ testo: frasi.ok, giusta: true }, { testo: frasi.n1, giusta: false }, { testo: frasi.n2, giusta: false }]; for (let i = 2; i > 0; i--) { const j = Math.floor(caso() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; } this.risposte = r;
    if (cpu) { const giusta = r.findIndex(x => x.giusta), altre = [0, 1, 2].filter(i => i !== giusta); this.cpuSceglie = caso() < (BRAVURA[cpu] || BRAVURA.normale) ? giusta : altre[caso() < 0.5 ? 0 : 1]; this.cpuQuando = 130 + Math.floor(caso() * 110); }
    this.fase = 'insulto'; this.dura = Math.max(DURATE.insulto, durata(chi, frasi.i) + 15); this.avviata = false;
  }
  vai(fase, dura = Infinity) { this.fase = fase; this.t = 0; this.dura = dura; this.eventi.push({ tipo: fase }); }
  scegli(i) {
    if (this.fase !== 'scelta' || !this.risposte[i]) return false; this.scelta = i; const r = this.risposte[i]; this.vince = r.giusta ? this.risponde : this.chi; this.vai('risposta', Math.max(DURATE.risposta, this.durata(this.risponde, r.testo) + 15)); return true;
  }
  /* tasti = comandi di chi risponde; conferma = Invio o un colpo di chiunque sia umano. Conta solo la pressione, non il tasto tenuto giù */
  passo(tasti = {}, conferma = 0) {
    this.eventi = []; if (!this.avviata) { this.avviata = true; this.eventi.push({ tipo: 'insulto' }); }
    const p = this.prima || { L: 1, M: 1, H: 1, su: 1, giu: 1, conferma: 1 }, nuovo = k => tasti[k] && !p[k], ok = conferma && !p.conferma; this.prima = { ...tasti, conferma }; this.t++;
    if (this.fase === 'scelta') {
      if (this.cpu) { if (this.t >= this.cpuQuando || (ok && this.t > 40)) this.scegli(this.cpuSceglie); return this.eventi; }
      this.tempo--; if (this.tempo > 0 && this.tempo <= 300 && this.tempo % 60 === 0) this.eventi.push({ tipo: 'conto' });
      if (this.tempo <= 0) { this.eventi.push({ tipo: 'tardi' }); this.scegli(this.risposte.findIndex(r => !r.giusta)); return this.eventi; }
      if (nuovo('su')) { this.su = (this.su + 2) % 3; this.eventi.push({ tipo: 'sposta' }); } if (nuovo('giu')) { this.su = (this.su + 1) % 3; this.eventi.push({ tipo: 'sposta' }); }
      if (this.t > DURATE.attesa) { const i = ['L', 'M', 'H'].findIndex(nuovo); if (i >= 0) this.scegli(i); else if (ok) this.scegli(this.su); }
      return this.eventi;
    }
    if (this.fase === 'finita') return this.eventi;
    if (this.t >= this.dura || (ok && this.t > 25)) { if (this.fase === 'insulto') this.vai('scelta'); else if (this.fase === 'risposta') this.vai('esito', DURATE.esito); else this.vai('finita'); }
    return this.eventi;
  }
}
PF.Sfida = Sfida; Sfida.DURATE = DURATE;
if (typeof module !== 'undefined') module.exports = Sfida;
})();
