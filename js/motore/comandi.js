/* Dai tasti premuti alle intenzioni: memoria dei colpi, direzioni nel tempo, sequenze e presa.
   Riceve a ogni fotogramma { sx, dx, su, giu, L, M, H, S, T } e non sa da dove arriva: tastiera, joypad o CPU. */
(function () {
'use strict';
const PF = globalThis.PF = globalThis.PF || {};
const COLPI = ['L', 'M', 'H', 'S', 'T'];

class Comandi {
  constructor() { this.azzera(); }
  azzera() { this.ora = 0; this.tenuti = {}; this.premuti = {}; this.storia = [{ d: 5, t: 0 }]; this.x = 0; this.y = 0; this.avanti = 0; }

  leggi(tasti, dir) {
    this.ora++;
    for (const k of COLPI) {
      if (tasti[k] && !this.tenuti[k]) this.premuti[k] = this.ora;
      this.tenuti[k] = !!tasti[k];
    }
    this.x = (tasti.dx ? 1 : 0) - (tasti.sx ? 1 : 0);
    this.y = (tasti.su ? 1 : 0) - (tasti.giu ? 1 : 0);
    this.avanti = this.x * dir;
    const d = 5 + this.avanti + this.y * 3;                       // come sul tastierino numerico: 2 giù, 3 giù-avanti, 6 avanti
    if (this.storia[this.storia.length - 1].d !== d) { this.storia.push({ d, t: this.ora }); if (this.storia.length > 24) this.storia.shift(); }
  }
  /* Premuto da poco e non ancora usato */
  premuto(k, entro = PF.regole.memoriaTasti) { return this.premuti[k] !== undefined && this.ora - this.premuti[k] < entro; }
  consuma(...ks) { for (const k of ks) delete this.premuti[k]; }
  dimentica() { this.premuti = {}; this.storia = [{ d: this.storia[this.storia.length - 1].d, t: this.ora }]; }

  /* Due tasti insieme, anche sfalsati di pochi fotogrammi */
  presa() {
    const f = PF.regole.finestraPresa, a = this.premuti.L, b = this.premuti.M;
    return a !== undefined && b !== undefined && Math.abs(a - b) <= f && this.ora - Math.max(a, b) < PF.regole.memoriaTasti;
  }
  /* Basso, basso-avanti, avanti: vale solo se fatta adesso, poi scade */
  quarto() {
    const s = this.storia, entro = this.ora - PF.regole.finestraMossa;
    for (let i = s.length - 1; i >= 0 && s[i].t >= entro; i--) {
      if (s[i].d !== 6) continue;
      let j = i - 1; if (j < 0 || s[j].d !== 3 || s[j].t < entro) continue;
      if (j > 0 && s[j - 1].d === 2) return true;
    }
    return false;
  }
  /* Due tocchi nella stessa direzione */
  doppio(verso) {
    const s = this.storia, n = s.length, d = 5 + verso;
    return n >= 3 && s[n - 1].d === d && s[n - 1].t === this.ora && s[n - 2].d === 5 && s[n - 3].d === d && this.ora - s[n - 3].t <= 14;
  }
  consumaMossa() { this.storia = [{ d: this.storia[this.storia.length - 1].d, t: this.ora }]; }
}
PF.Comandi = Comandi;
})();
