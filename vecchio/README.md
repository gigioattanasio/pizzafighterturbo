# PIZZA FIGHTER: TURBO EDITION

Picchiaduro 2D comico-demenziale sui pizzaioli napoletani. Vanilla JS/HTML/CSS, WebAudio, Canvas 2D.
**Nessuna build, nessuna dipendenza, nessun server: doppio click e giochi.**

## Avvio

- **Gioco**: apri `index.html` con doppio click (Chrome, Safari, Firefox — anche da `file://`).
- **Editor personaggi**: apri `editor.html`. I personaggi creati compaiono nel gioco (stesso `localStorage`); se apri i file da posizioni/browser diversi usa **Esporta/Importa JSON** (presente in entrambe le pagine).

## Comandi

| Azione | P1 | P2 | Gamepad |
|---|---|---|---|
| Muovi / accovacciati / salta | A / S / W (D avanti) | Frecce | Croce / stick sx |
| Attacco leggero / medio / pesante | J / K / L | , / . / ?(/) | X / Y / RB |
| Speciale (assistito) | U | M | A |
| Taunt (sfottò) | I | N | RT |
| Presa | J+K insieme | ,+. insieme | X+Y |
| Start / conferma | Invio | Invio | Start |
| Mute globale | M | M | — |

**Mosse arcade** (disattivabili in Opzioni → "Comandi assistiti"): `↓↘→ + pugno` = speciale,
`↓↘→ + pesante` = EX (1 tacca), `↓↘→↓↘→ + pugno` = SUPER (3 tacche).
Con l'assist attivo: `U` = speciale, `U` con pesante tenuto = EX, `U` a 3 tacche = SUPER.

**Difesa**: tieni indietro = parata alta, giù+indietro = parata bassa (i colpi bassi vanno parati bassi,
gli attacchi aerei e alcuni medi vanno parati in piedi). **Parry**: tocca *avanti* nei 6 frame prima
dell'impatto → niente danno, lampo bianco, +meter. Parare troppo consuma la guardia (guard crush → stordito).

**Taunt**: ruba il 5% del meter all'avversario se completato impunito; se vieni colpito durante
il taunt il danno è **doppio**. Il meter sale colpendo, subendo e facendo taunt.

**Touch**: su dispositivi touch compare un pad virtuale (solo P1). **Gamepad**: rilevato via Gamepad API.

## Modalità

- **TORNEO** — scala tutto il roster (6 incontri) con classifica tra un match e l'altro, duello di
  sfottò pre-match (risposta multipla alla Monkey Island: chi vince parte con +10% meter),
  finale contro **'O Pizzaiuolo Cosmico** al meglio dei 5 sulla stazione orbitale FORNO-1.
- **VERSUS 2P** — due giocatori locali (tastiera + tastiera o gamepad).
- **ALLENAMENTO** — hitbox visibili (verde = corpo, rosso = attacco), frame data a schermo,
  dummy configurabile: `1` cambia dummy (CPU/fermo/parata/parata bassa/salta), `2` hitbox on/off, `3` reset.
- **SOPRAVVIVENZA** — avversari infiniti, HP che si trascina (+recupero parziale), difficoltà crescente.

## Roster

Porzione (Cornicione Atomico), Tramontoscuro (Portafoglio Volante), Capuozzo
(Margherita Missile), Martucciello (Impasto Appiccicoso 90%), Pepè (Pala Rotante Kalòs),
Sustanco (Provola Vulcanica) + boss segreto non selezionabile: **'O Pizzaiuolo Cosmico**
(Pioggia Planetaria — legge gli input, è ingiusto il giusto).
Matrice di sfottò completa: ogni personaggio ha un insulto specifico (e la risposta giusta)
contro ogni altro — 42 coppie, più insulti generici per i personaggi custom.

## Editor (editor.html)

Crea/duplica/elimina/riordina personaggi; aspetto procedurale (corporatura, pelle, capelli, barba,
baffi, copricapi, divisa, accessori) con anteprima animata di tutte le 31 animazioni e ritratti HUD;
upload sprite sheet PNG per animazione (fallback automatico al procedurale); libreria di archetipi
di speciali parametrizzabili + editor frame data con limiti di bilanciamento; testi e matrice sfottò
completa; validazione che impedisce di salvare personaggi che rompono il gioco; export/import JSON.

## Struttura

```
PizzaFighterTurbo/
├── index.html        il gioco
├── editor.html       editor personaggi
├── js/
│   ├── roster.js     dati: personaggi, frame data, archetipi, matrice sfottò, validazione
│   ├── sprites.js    renderer procedurale scheletrico (condiviso gioco/editor)
│   ├── storage.js    localStorage versionato + export/import JSON
│   ├── musicdata.js  14 brani chiptune (tarantella/neomelodico/boss/fanfare)
│   ├── audio.js      sequencer WebAudio + SFX sintetizzati + musica adattiva
│   ├── stages.js     8 scenari, 4+ parallasse, varianti orario, reazioni ai colpi/KO
│   ├── input.js      tastiera/gamepad/touch, buffer 8 frame, motion ↓↘→
│   ├── fighter.js    state machine, hitbox, parry, combo/cancel, juggle, super
│   ├── ai.js         8 livelli, personalità per personaggio, boss che legge gli input
│   ├── game.js       scene (titolo/menu/select/sfottò/VS/fight/bracket), HUD, camera, regia
│   └── main.js       boot + loop a fixed timestep 60fps
└── README.md
```

## Verifiche eseguite (punto 7 delle specifiche)

1. **Fixed timestep 60fps** con accumulatore; misura fps con `index.html?fps`. Particelle e stage
   preallocano (niente GC spike); render verificato strutturalmente.
2. **Animazioni mai sovrascritte**: la state machine usa un solo stato per frame; test headless
   AI-vs-AI (7 match, ~60.000 frame) senza errori e con KO/speciali/super/parry registrati.
3. **Stage full-paint**: ogni scenario riempie [-400,1040]×[-80,360] a ogni frame (smoke test su tutte
   le varianti e camX decentrata).
4. **Flusso completo end-to-end testato headless**: title → menu → select → sfottò → VS → round →
   KO slow-mo → bracket → boss (3 su 5) → finale trionfo → menu. Super cinematografica e parry
   inclusi nel percorso. Test unitari mirati: finestra parry 6 frame, parata alta/bassa (mixup),
   danno doppio durante taunt.
5. **Editor**: creazione/salvataggio/validazione/export-import verificati a livello di moduli
   (`validateChar` blocca dati fuori range; `importJSON` rifiuta JSON rotti); i personaggi custom
   entrano nel roster di gioco (`getRoster` merge).
6. **file:// doppio click**: tutto script classici (no moduli ES), nessuna fetch, nessun asset esterno.
   Touch pad presente; gamepad via Gamepad API. *Non testato fisicamente su Safari/mobile: nessun
   browser disponibile in questa macchina — i test sono headless (node) su tutta la logica.*
7. **Nessun errore in console** nei flussi testati headless (stub DOM/canvas/audio).

## Tagli e degradazioni documentate (punto 8)

- **Annunciatore**: invece della voce sintetica, stinger musicali distintivi per ROUND/FIGHT/K.O./PERFECT
  (opzione esplicitamente consentita dalle specifiche).
- **Filtro CRT**: scanline + vignettatura + bloom leggero via overlay CSS; la curvatura è simulata
  con bordi arrotondati (niente shader WebGL).
- **Annuncio classifica torneo**: lista testuale degli incontri invece di tabellone grafico.
- **Sfottò**: scambio singolo per match (attacca sempre P1); in Sopravvivenza solo nel primo incontro.
- **Versus touch**: il pad virtuale copre solo P1 (P2 usa tastiera/gamepad).
- NON tagliati: parry, super cinematografiche, musica adattiva, editor separato, boss.
