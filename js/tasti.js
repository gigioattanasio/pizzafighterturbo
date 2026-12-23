/* Tastiera, joypad e schermo tattile → intenzioni dei due giocatori. Ogni tasto ha un solo significato. */
(function () {
'use strict';
const PF = globalThis.PF = globalThis.PF || {};
const MAPPE = [
  { sx: 'KeyA', dx: 'KeyD', su: 'KeyW', giu: 'KeyS', L: 'KeyJ', M: 'KeyK', H: 'KeyL', S: 'KeyU', T: 'KeyI' },
  { sx: 'ArrowLeft', dx: 'ArrowRight', su: 'ArrowUp', giu: 'ArrowDown', L: 'Comma', M: 'Period', H: 'Slash', S: 'KeyM', T: 'KeyN' }
];
const GLOBALI = { conferma: 'Enter', pausa: 'Escape', muto: 'Digit0', schermo: 'KeyF', colpi: 'F2' };
/* tocchi: tasti premuti dall'ultima lettura, così anche un colpetto più breve di un fotogramma conta */
const giu = {}, tocchi = {};

function avvia() {
  addEventListener('keydown', e => { giu[e.code] = 1; if (!e.repeat) tocchi[e.code] = 1; if (/^Arrow|^Space$|^Slash$|^Quote$|^F2$/.test(e.code)) e.preventDefault(); });
  addEventListener('keyup', e => { giu[e.code] = 0; });
  addEventListener('blur', () => { for (const k in giu) giu[k] = tocchi[k] = 0; });
}
function joypad(i) {
  const g = globalThis.navigator && navigator.getGamepads ? navigator.getGamepads()[i] : null; if (!g) return {};
  const b = n => g.buttons[n] && g.buttons[n].pressed, x = g.axes[0] || 0, y = g.axes[1] || 0;
  return { sx: b(14) || x < -0.45, dx: b(15) || x > 0.45, su: b(12) || y < -0.55, giu: b(13) || y > 0.45, L: b(2), M: b(3), H: b(5) || b(1), S: b(0), T: b(7) };
}
function leggi(i) { const m = MAPPE[i], j = joypad(i), s = i === 0 && PF.tocco ? PF.tocco.leggi() : {}, t = {}; for (const k in m) { t[k] = giu[m[k]] || tocchi[m[k]] || j[k] || s[k] ? 1 : 0; tocchi[m[k]] = 0; } return t; }
PF.tasti = { avvia, leggi, MAPPE, GLOBALI, giu, dimentica() { for (const k in tocchi) tocchi[k] = 0; } };
})();
