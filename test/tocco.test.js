'use strict';
/* Comandi a sfioramento: dal dito alle intenzioni, senza browser */
const test = require('node:test'), assert = require('node:assert/strict');
for (const f of ['tocco', 'tasti', 'motore/dati', 'motore/comandi']) require('../js/' + f);
const PF = globalThis.PF, { direzioni, Scatto } = PF.tocco, dir = (x, y) => Object.entries(direzioni(x, y, 50)).filter(e => e[1]).map(e => e[0]).join('+');

test('leva: otto direzioni e zona morta al centro', () => {
  assert.equal(dir(5, 5), ''); assert.equal(dir(40, 0), 'dx'); assert.equal(dir(-40, 0), 'sx'); assert.equal(dir(0, -45), 'su'); assert.equal(dir(0, 40), 'giu');
  assert.equal(dir(30, 32), 'dx+giu'); assert.equal(dir(-30, 32), 'sx+giu'); assert.equal(dir(30, -32), 'dx+su');
});
test('leva: camminando un po\' storti non si salta', () => { assert.equal(dir(40, -20), 'dx'); assert.equal(dir(-40, -20), 'sx'); assert.equal(dir(3, -22), '', 'uno spostamento piccolo verso l\'alto non basta'); });
test('due colpetti nello stesso verso fanno lo scatto, camminare no', () => {
  const prova = passi => { const s = new Scatto(), c = new PF.Comandi(); let scatta = 0; passi.forEach((v, k) => { const d = s.passo(v, k * 1000 / 60); c.leggi({ dx: d > 0, sx: d < 0 }, 1); if (c.doppio(1)) scatta++; }); return scatta; }, n = (v, q) => Array(q).fill(v);
  assert.equal(prova([...n(1, 8), ...n(0, 8), ...n(1, 20)]), 1); assert.equal(prova(n(1, 60)), 0); assert.equal(prova([...n(1, 8), ...n(0, 40), ...n(1, 20)]), 0); assert.equal(prova([...n(-1, 8), ...n(0, 8), ...n(1, 20)]), 0);
});
test('senza schermo tattile i tasti restano quelli di prima', () => { PF.tasti.giu.KeyJ = 1; assert.equal(PF.tasti.leggi(0).L, 1); assert.equal(PF.tasti.leggi(1).L, 0); PF.tasti.giu.KeyJ = 0; assert.equal(PF.tasti.leggi(0).L, 0); });
