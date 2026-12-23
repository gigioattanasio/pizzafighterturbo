/* Dati di lotta: tempi in fotogrammi (60 al secondo), distanze in metri.
   Nessun disegno qui dentro: il motore gira anche in Node. */
(function () {
'use strict';
const PF = globalThis.PF = globalThis.PF || {};

const REGOLE = {
  vita: 1000, tempo: 60, roundPerVincere: 2,
  bordo: 4.1,            // metà larghezza dell'arena
  distanzaMax: 4.6,      // oltre questa distanza la telecamera non segue
  gravita: 0.0057, saltoVy: 0.119, saltoPrepara: 4, saltoAtterra: 4,
  memoriaTasti: 7,       // un colpo premuto poco prima resta valido
  finestraPresa: 3,      // i due tasti della presa possono arrivare sfalsati
  finestraMossa: 20,     // la sequenza basso-avanti scade
  scioglie: 9,           // tempo per liberarsi da una presa
  cariche: 3,            // quante speciali contiene la barra piena
  tempoCarica: 360       // fotogrammi per ricaricarne una: 6 secondi, 18 per tutta la barra
};

/* avvio / attivi / recupero; fermo = pausa d'impatto; stordisce / parato = fotogrammi in cui l'avversario non agisce;
   altezza: 'medio' si para sempre, 'basso' solo accovacciati, 'sopra' solo in piedi;
   area = [x0, x1, y0, y1] davanti ai piedi del lottatore, verificata dai test contro la posizione vera di mani e piedi;
   avanza = [da, a, metri]: spostamento del corpo durante la mossa; annulla = grado nella catena L → M → H → speciale */
const base = {
  L:  { avvio: 5,  attivi: 3, recupero: 9,  danno: 35, fermo: 7,  stordisce: 15, parato: 10, spinta: 0.045, altezza: 'medio', reazione: 'alto',  annulla: 1, area: [0.2, 0.98, 1.2, 1.62] },
  M:  { avvio: 9,  attivi: 4, recupero: 14, danno: 60, fermo: 9,  stordisce: 20, parato: 14, spinta: 0.06,  altezza: 'medio', reazione: 'alto',  annulla: 2, area: [0.2, 1.1, 1.15, 1.6], avanza: [3, 9, 0.12] },
  H:  { avvio: 14, attivi: 5, recupero: 20, danno: 95, fermo: 13, stordisce: 26, parato: 18, spinta: 0.085, altezza: 'medio', reazione: 'corpo', annulla: 3, area: [0.1, 0.8, 0.7, 1.4], avanza: [5, 15, 0.45] },
  cL: { avvio: 6,  attivi: 3, recupero: 9,  danno: 30, fermo: 7,  stordisce: 14, parato: 10, spinta: 0.04,  altezza: 'basso', reazione: 'gambe', annulla: 1, area: [0.2, 0.92, 0.02, 0.55] },
  cM: { avvio: 9,  attivi: 4, recupero: 15, danno: 55, fermo: 9,  stordisce: 19, parato: 13, spinta: 0.05,  altezza: 'medio', reazione: 'corpo', annulla: 2, area: [0.15, 0.9, 0.7, 1.7] },
  cH: { avvio: 12, attivi: 4, recupero: 22, danno: 85, fermo: 11, stordisce: 24, parato: 16, spinta: 0.05,  altezza: 'basso', reazione: 'spazza', atterra: true, area: [0.2, 1.05, 0.02, 0.4] },
  aL: { avvio: 5,  attivi: 10, recupero: 6, danno: 40, fermo: 7,  stordisce: 15, parato: 11, spinta: 0.04,  altezza: 'sopra', reazione: 'alto',  area: [0.1, 0.6, 0.6, 1.15] },
  aM: { avvio: 7,  attivi: 9, recupero: 8,  danno: 65, fermo: 9,  stordisce: 20, parato: 14, spinta: 0.05,  altezza: 'sopra', reazione: 'alto',  area: [0.1, 0.95, 0.5, 1.3] },
  aH: { avvio: 10, attivi: 10, recupero: 10, danno: 90, fermo: 12, stordisce: 24, parato: 18, spinta: 0.06, altezza: 'sopra', reazione: 'alto',  atterra: true, area: [0.0, 0.8, 0.2, 1.1] },
  presa: { avvio: 6, attivi: 2, recupero: 22, danno: 120, portata: 0.86, durata: 52, lancio: 36 }
};
const con = ov => { const o = {}; for (const k in base) o[k] = Object.assign({ id: k }, base[k], ov[k]); return o; };

const LOTTATORI = {
  porzione: {
    nome: 'Porzione', corto: 'PORZIONE',
    avanti: 0.0245, indietro: 0.02, saltoVx: 0.04, scatto: 0.95, mezzo: 0.24, alto: 1.74 ,
    mosse: con({
      L: { nome: 'Schiaffetto', area: [0.2, 0.92, 1.2, 1.6] },
      M: { nome: 'Cazzotto' },
      H: { nome: 'Manrovescio', reazione: 'alto', area: [0.2, 1.08, 1.05, 1.65], avanza: [5, 14, 0.34] },
      cM: { nome: 'Montante', area: [0.1, 0.72, 0.7, 1.78] }, cH: { nome: 'Spazzata' }, aH: { nome: 'Calcio volante', area: [0.1, 1.0, 0.25, 1.0] },
      presa: { nome: 'Tirata di grembiule' }
    }),
    speciale: { id: 'speciale', tipo: 'onda', nome: 'CORNICIONE ATOMICO', avvio: 15, attivi: 6, recupero: 26, danno: 105, fermo: 14, stordisce: 28, parato: 20, spinta: 0.1, altezza: 'medio', reazione: 'corpo', atterra: true, invulnerabile: 8, area: [-0.95, 1.2, 0, 1.2] }
  },
  tramontoscuro: {
    nome: 'Tramontoscuro', corto: 'TRAMONTOSCURO',
    avanti: 0.0238, indietro: 0.0186, saltoVx: 0.036, scatto: 0.85, mezzo: 0.29, alto: 1.7,
    mosse: con({
      L: { nome: 'Buffetto', avvio: 4 }, aL: { area: [0.1, 0.8, 0.7, 1.1] },
      M: { nome: 'Pedata', danno: 66, reazione: 'corpo', avvio: 10, area: [0.2, 1.12, 0.7, 1.25], avanza: [3, 9, 0.06] },
      H: { nome: 'Panzata', danno: 112, area: [0.0, 0.64, 0.75, 1.4], avanza: [5, 16, 0.62] },
      cM: { nome: 'Gomitata', area: [0.1, 0.6, 1.0, 1.7], avanza: [3, 10, 0.26] }, cH: { nome: 'Sgambetto', danno: 95 }, aH: { nome: 'Ventrata', area: [-0.15, 0.55, 0.45, 1.1] },
      presa: { nome: "Abbraccio d''o Patriarca", danno: 130 }
    }),
    speciale: { id: 'speciale', tipo: 'proiettile', nome: 'PORTAFOGLIO VOLANTE', avvio: 14, attivi: 1, recupero: 26, danno: 70, fermo: 9, stordisce: 22, parato: 15, spinta: 0.06, altezza: 'medio', reazione: 'alto', velocita: 0.085, daX: 0.75, daY: 1.25, raggio: 0.16 }
  }
};

/* I sei nuovi usano pugni e calci dei primi due, mescolati: "stile" dice da chi viene ogni mossa, e l'animazione segue la stessa scelta.
   forza moltiplica i danni; peso frena le spinte subite; la speciale è solo loro. */
const T = 'tramontoscuro', P = 'porzione';
function nuovo({ stile = {}, forza = 1, nomi = {}, ritocchi = {}, ...d }) {
  const mosse = {}, tutto = {}; for (const k in base) { const da = tutto[k] = stile[k] || P, m = LOTTATORI[da].mosse[k]; mosse[k] = { ...m, danno: Math.round(m.danno * forza), ...(nomi[k] ? { nome: nomi[k] } : {}), ...ritocchi[k] }; }
  return { corto: d.nome.toUpperCase(), peso: 1, ...d, stile: { ...stile, ...tutto }, mosse, speciale: { id: 'speciale', altezza: 'medio', reazione: 'corpo', ...d.speciale } };
}
const tiro = { tipo: 'proiettile', attivi: 1, reazione: 'alto' };
Object.assign(LOTTATORI, {
  /* Veloce e leggero: tre forbiciate in corsa */
  capuozzo: nuovo({ nome: 'Capuozzo', avanti: 0.0278, indietro: 0.0225, saltoVx: 0.044, scatto: 1.05, mezzo: 0.23, alto: 1.74, peso: 0.88, forza: 0.77,
    stile: { L: T, cM: P, cL: P, aL: T, sfotto: P, vittoria: P, intro: P }, nomi: { L: 'Notifica', M: 'Primo piano', H: 'Stacco netto', cH: 'Sforbiciata', presa: 'Selfie forzato' }, ritocchi: { L: { avvio: 4, recupero: 8 } },
    speciale: { tipo: 'raffica', nome: 'TAGLIO IN DIRETTA', avvio: 14, attivi: 20, recupero: 30, ripeti: 8, danno: 20, fermo: 5, stordisce: 20, parato: 10, spinta: 0.02, reazione: 'alto', forza: 2, area: [0.15, 1.12, 0.75, 1.7], avanza: [10, 32, 1.0], ultimo: { danno: 34, fermo: 12, forza: 3, atterra: true, spinta: 0.08 } } }),
  /* Metodico: l'impasto rallenta chi lo prende */
  martucciello: nuovo({ nome: 'Martucciello', avanti: 0.0252, indietro: 0.021, saltoVx: 0.04, scatto: 1, mezzo: 0.25, alto: 1.76, peso: 1.03, forza: 1.07,
    stile: { M: T, cL: T, aM: T, sfotto: T, vittoria: T, intro: T }, nomi: { L: 'Ipotesi', M: 'Verifica', H: 'Dimostrazione', presa: 'Prelievo del campione' },
    speciale: { ...tiro, aspetto: 'impasto', nome: 'IMPASTO APPICCICOSO 90%', avvio: 15, recupero: 22, danno: 64, fermo: 8, stordisce: 24, parato: 15, spinta: 0.03, reazione: 'corpo', velocita: 0.066, daX: 0.75, daY: 1.05, raggio: 0.22, rallenta: 150 } }),
  /* Tre fiocchi a ventaglio, dal più lungo al più corto: da vicino possono prendere tutti e tre */
  sustanco: nuovo({ nome: 'Sustanco', avanti: 0.0256, indietro: 0.021, saltoVx: 0.041, scatto: 1, mezzo: 0.24, alto: 1.72, peso: 0.97, forza: 1.03,
    stile: { M: T, cL: T, cH: T, aL: T, sfotto: P, vittoria: P, intro: T }, nomi: { L: 'Antipasto', M: 'Passo due', H: 'Montaggio finale', presa: 'Collaborazione' },
    speciale: { ...tiro, attivi: 13, aspetto: 'fiocco', nome: 'PIZZA COI FIOCCHI', avvio: 15, recupero: 25, danno: 36, fermo: 7, stordisce: 24, parato: 14, spinta: 0.04, forza: 2, velocita: 0.056, gravita: 0.0045, daX: 0.6, daY: 1.5, raggio: 0.18, gittata: [1.1, 3.8], ogni: 6,
      salve: [{ y: 1.55, vx: 0.078, sale: 0.066 }, { y: 1.5, vx: 0.056, sale: 0.068 }, { y: 1.45, vx: 0.035, sale: 0.066 }] } }),
  /* Calmo: la pala gira, colpisce vicino e respinge i proiettili */
  pepe: nuovo({ nome: 'Pepè', avanti: 0.0258, indietro: 0.0228, saltoVx: 0.04, scatto: 0.98, mezzo: 0.24, alto: 1.76, forza: 0.9,
    stile: { L: P, cM: T, aM: T, sfotto: T, vittoria: T, intro: T }, nomi: { L: 'Carezza', M: 'Mano leggera', H: 'Vento di grecale', presa: 'Piega a tre' },
    speciale: { tipo: 'raffica', nome: 'PALA ROTANTE', avvio: 13, attivi: 27, recupero: 30, ripeti: 7, danno: 15, fermo: 4, stordisce: 20, parato: 12, spinta: 0.018, forza: 2, invulnerabile: 6, devia: true, area: [-0.2, 1.22, 0.35, 2.0], avanza: [10, 38, 0.5], ultimo: { danno: 34, fermo: 12, forza: 3, atterra: true, spinta: 0.09 } } }),
  /* La pizza con dedica va e torna: chi la schiva all'andata deve guardarsi le spalle */
  forgillo: nuovo({ nome: 'Forgillo', avanti: 0.0242, indietro: 0.021, saltoVx: 0.038, scatto: 0.95, mezzo: 0.26, alto: 1.75, forza: 0.9,
    stile: { L: T, M: P, cM: T, aL: T, sfotto: T, vittoria: P, intro: P }, nomi: { L: 'Riverenza', M: 'Stretta di mano', H: 'Tappeto rosso', presa: 'Foto di gruppo' },
    speciale: { ...tiro, aspetto: 'dedica', nome: 'PIZZA CON DEDICA', avvio: 17, recupero: 28, danno: 40, fermo: 8, stordisce: 20, parato: 12, spinta: 0.05, velocita: 0.084, daX: 0.75, daY: 1.28, raggio: 0.2, ritorna: 34 } }),
  /* Lento e pesante: il mattone fa male e butta giù */
  tigriello: nuovo({ nome: 'Tigriello', avanti: 0.0216, indietro: 0.0172, saltoVx: 0.034, scatto: 0.84, mezzo: 0.27, alto: 1.76, peso: 1.15, forza: 1.0,
    stile: { H: T, cM: P, aH: T, sfotto: T, vittoria: P, intro: T }, nomi: { L: 'Martelletto', M: 'Mazzuola', H: 'Demolizione', cM: 'Impalcatura', presa: 'Sfratto' },
    speciale: { ...tiro, aspetto: 'mattone', nome: 'MATTONE A VOLO', avvio: 19, recupero: 30, danno: 96, fermo: 14, stordisce: 28, parato: 20, spinta: 0.09, atterra: true, reazione: 'corpo', velocita: 0.09, sale: 0.018, gravita: 0.0034, daX: 0.7, daY: 1.55, raggio: 0.15, gittata: [1.3, 3.8] } })
});
/* Il boss: incassa meno, picchia più forte e tira tre pianeti a tre altezze: in piedi, in basso e a mezza via */
LOTTATORI.cosmico = nuovo({ nome: "'O Cosmico", corto: 'COSMICO', boss: true, difesa: 0.86, avanti: 0.0252, indietro: 0.021, saltoVx: 0.041, scatto: 1.02, mezzo: 0.27, alto: 1.86, peso: 1.25, forza: 1.04,
  stile: { L: T, M: T, cL: T, aL: T, aM: T, sfotto: T, vittoria: T, intro: T }, nomi: { L: 'Polvere di stelle', M: 'Cometa', H: 'Supernova', cH: 'Orbita bassa', presa: 'Buco nero' },
  speciale: { ...tiro, attivi: 25, aspetto: 'pianeta', nome: 'PIOGGIA PLANETARIA', avvio: 17, recupero: 27, danno: 40, fermo: 8, stordisce: 22, parato: 14, spinta: 0.05, forza: 2, velocita: 0.074, daX: 0.8, daY: 1.5, raggio: 0.19, salve: [1.5, 0.42, 1.12], ogni: 11 } });
/* difesa: quanto danno passa. Tiene pari gli otto da quando le speciali sono contate */
for (const [id, d] of Object.entries({ porzione: 1.07, tramontoscuro: 0.89, martucciello: 1.03, sustanco: 1.05, forgillo: 1.02, pepe: 1.02, tigriello: 0.92 })) LOTTATORI[id].difesa = d;
LOTTATORI.porzione.peso = 1; LOTTATORI.tramontoscuro.peso = 1.08; LOTTATORI.tramontoscuro.speciale.aspetto = 'portafoglio';

PF.regole = REGOLE; PF.lottatori = LOTTATORI;
})();
