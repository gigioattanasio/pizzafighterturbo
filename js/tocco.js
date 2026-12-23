/* Comandi a sfioramento per telefoni e tavolette: leva a sinistra, pulsanti a destra, in trasparenza sopra il gioco.
   Compaiono al primo tocco dello schermo e spariscono se si usa la tastiera. Danno le stesse intenzioni di tasti e joypad. */
(function () {
'use strict';
const PF = globalThis.PF = globalThis.PF || {};
/* [nome, tasti che preme, scritta, quanto dista dall'angolo in basso a destra (in "passi" da mezzo pulsante), grandezza] */
const PULSANTI = [
  ['L', ['L'], 'Leggero', 5.3, 1.35, 1], ['M', ['M'], 'Medio', 3.35, 2.1, 1], ['H', ['H'], 'Forte', 1.35, 2.75, 1],
  ['S', ['S'], 'Speciale', 1.5, 5.15, 1.18], ['presa', ['L', 'M'], 'Presa', 3.6, 4.25, 0.8], ['T', ['T'], 'Sfottò', 3.15, 0.35, 0.72]
];
const VUOTO = () => ({ sx: 0, dx: 0, su: 0, giu: 0 });

/* Dallo spostamento del dito alle direzioni: destra e sinistra hanno lo spicchio più largo, così non si salta per sbaglio */
function direzioni(x, y, raggio) {
  const r = VUOTO(), d = Math.hypot(x, y); if (d < raggio * 0.28) return r; const a = Math.atan2(Math.abs(y), Math.abs(x)) * 180 / Math.PI;
  if (a < 62) r[x > 0 ? 'dx' : 'sx'] = 1; if (a > 32 && (y > 0 || d > raggio * 0.5)) r[y > 0 ? 'giu' : 'su'] = 1; return r;
}
/* Due colpetti di leva nello stesso verso fanno lo scatto: col dito sono più lenti che coi tasti, quindi qui si riscrivono alla velocità giusta */
class Scatto {
  constructor() { this.verso = 0; this.prima = 0; this.quando = -1e9; this.coda = []; }
  passo(verso, ora) {
    if (verso !== this.verso) { if (verso) { if (this.verso === 0 && this.prima === verso && ora - this.quando < 420) { this.coda = [verso, 0, verso]; this.prima = 0; } else this.prima = verso; this.quando = ora; } this.verso = verso; }
    return this.coda.length ? this.coda.shift() : verso;
  }
}

const S = { attivo: false, dita: new Map(), leva: null, giu: {}, tocchi: {} }, scatto = new Scatto(); let campo, base, pomo, el = {}, posti = [], raggio = 50, azioni = {};
const crea = (classe, testo) => { const e = document.createElement('div'); e.className = classe; if (testo) { const s = document.createElement('span'); s.textContent = testo; e.append(s); } return e; };

/* cose = { cambia(attivo), pausa(), sblocca() } */
function avvia(cose) {
  azioni = cose; campo = document.querySelector('#tocco'); base = crea('leva'); pomo = crea('pomo'); base.append(pomo); campo.append(base);
  for (const [n, , testo] of PULSANTI) { el[n] = crea('tasto t-' + n, testo); campo.append(el[n]); }
  el.pausa = crea('tasto t-pausa'); campo.append(el.pausa);
  addEventListener('pointerdown', e => { if (e.pointerType === 'touch') accendi(true); }, true); addEventListener('keydown', () => accendi(false), true);
  campo.addEventListener('pointerdown', preme); campo.addEventListener('pointermove', muove); for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) campo.addEventListener(t, lascia);
  addEventListener('resize', disponi); addEventListener('blur', molla); for (const t of ['contextmenu', 'gesturestart', 'dblclick']) document.addEventListener(t, e => { if (S.attivo) e.preventDefault(); });
  if (globalThis.matchMedia && matchMedia('(hover: none) and (pointer: coarse)').matches) accendi(true);
}
function accendi(si) { if (S.attivo === si) return; S.attivo = si; document.body.classList.toggle('tocco', si); if (!si) molla(); disponi(); azioni.cambia && azioni.cambia(si); }
/* Le misure seguono lo schermo del telefono, non quello di gioco: così si sfruttano le fasce ai lati */
function disponi() {
  if (!campo || !S.attivo) return; const s = getComputedStyle(campo), n = k => parseFloat(s.getPropertyValue(k)) || 0, L = innerWidth, A = innerHeight, b = { d: n('padding-right'), s: n('padding-left'), g: n('padding-bottom') };
  const lato = Math.max(46, Math.min(84, Math.min(A * 0.17, L * 0.115))), p = lato / 2; raggio = lato * 0.92; campo.style.setProperty('--lato', lato + 'px'); campo.style.setProperty('--raggio', raggio + 'px'); posti = [];
  for (const [nome, tasti, , x, y, g] of PULSANTI) { const cx = L - b.d - 8 - x * p, cy = A - b.g - 8 - (y + 0.35) * p; metti(el[nome], cx, cy, lato * g); posti.push({ nome, tasti, x: cx, y: cy, r: lato * g / 2 }); }
  S.casa = { x: b.s + raggio * 1.35 + 8, y: A - b.g - raggio * 1.35 - 6 }; if (!S.leva) metti(base, S.casa.x, S.casa.y); const q = Math.max(38, lato * 0.62), cy = L < A ? q : A * 0.225; metti(el.pausa, L / 2, cy, q); posti.push({ nome: 'pausa', x: L / 2, y: cy, r: q / 2 });
}
function metti(e, x, y, lato) { e.style.translate = `calc(${x.toFixed(1)}px - 50%) calc(${y.toFixed(1)}px - 50%)`; if (lato) e.style.setProperty('--l', lato.toFixed(1) + 'px'); }
/* Il pulsante più vicino al dito: basta sfiorarlo, e si può scivolare dall'uno all'altro */
function sotto(x, y, largo = 1.3) { let m = null, d0 = 1e9; for (const p of posti) { const d = Math.hypot(x - p.x, y - p.y) / p.r; if (d < largo && d < d0) { d0 = d; m = p; } } return m; }

function preme(e) {
  if (e.pointerType === 'mouse' && e.button) return; e.preventDefault(); try { campo.setPointerCapture(e.pointerId); } catch (_) { /* dito già alzato */ } const p = sotto(e.clientX, e.clientY);
  if (p && p.nome === 'pausa') { azioni.pausa && azioni.pausa(); return; } if (p) { S.dita.set(e.pointerId, null); passa(e.pointerId, p); return; }
  if (e.clientX < innerWidth * 0.48 && !S.leva) { S.leva = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0 }; metti(base, e.clientX, e.clientY); base.classList.add('su'); return; } S.dita.set(e.pointerId, null);
}
function muove(e) {
  const l = S.leva; if (l && l.id === e.pointerId) { l.dx = e.clientX - l.x; l.dy = e.clientY - l.y; const d = Math.hypot(l.dx, l.dy);
    /* se il dito va oltre il bordo la base lo segue: invertire direzione resta immediato */
    if (d > raggio) { const k = 1 - raggio / d; l.x += l.dx * k; l.y += l.dy * k; l.dx *= 1 - k; l.dy *= 1 - k; metti(base, l.x, l.y); } pomo.style.translate = `${l.dx.toFixed(1)}px ${l.dy.toFixed(1)}px`; return; }
  if (S.dita.has(e.pointerId)) { const p = sotto(e.clientX, e.clientY, 1.05); if (p && p.nome !== 'pausa') passa(e.pointerId, p); }
}
function passa(id, p) { if (S.dita.get(id) === p) return; S.dita.set(id, p); for (const k of p.tasti) S.tocchi[k] = 1; conta(); if (navigator.vibrate) try { navigator.vibrate(9); } catch (_) { /* senza vibrazione va bene uguale */ } }
function lascia(e) { if (S.leva && S.leva.id === e.pointerId) lasciaLeva(); else if (S.dita.delete(e.pointerId)) conta(); }
function lasciaLeva() { S.leva = null; base.classList.remove('su'); pomo.style.translate = ''; if (S.casa) metti(base, S.casa.x, S.casa.y); }
function conta() { S.giu = {}; const accesi = new Set([...S.dita.values()].filter(Boolean)); for (const p of accesi) for (const k of p.tasti) S.giu[k] = 1; for (const [n] of PULSANTI) el[n].classList.toggle('su', [...accesi].some(p => p.nome === n)); }
function molla() { if (!campo) return; S.dita.clear(); S.tocchi = {}; conta(); lasciaLeva(); }

/* Le intenzioni di questo fotogramma. Un colpetto più breve di un fotogramma conta lo stesso */
function leggi(ora = performance.now()) {
  if (!S.attivo) return {}; const l = S.leva, d = l ? direzioni(l.dx, l.dy, raggio) : VUOTO(), v = scatto.passo(d.dx - d.sx, ora), r = { sx: v < 0 ? 1 : 0, dx: v > 0 ? 1 : 0, su: d.su, giu: d.giu }; for (const k of ['L', 'M', 'H', 'S', 'T']) r[k] = S.giu[k] || S.tocchi[k] ? 1 : 0; S.tocchi = {}; return r;
}
let mostrato = null, carico = null;
function mostra(si) { si = !!(si && S.attivo); if (si === mostrato) return; mostrato = si; campo.hidden = !si; molla(); if (si) disponi(); }
/* L'anello intorno a "Speciale" riprende la barra: quanto è piena, e se si può usare */
function energia(quanta, pronta) { const k = quanta.toFixed(2) + pronta; if (k === carico) return; carico = k; el.S.style.setProperty('--e', quanta.toFixed(3)); el.S.classList.toggle('pronta', pronta); }
PF.tocco = { avvia, leggi, mostra, energia, direzioni, Scatto, get attivo() { return S.attivo; } };
})();
