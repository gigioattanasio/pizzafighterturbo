# Pizza Fighter Turbo, seconda versione: piano

## Stato
Fasi 1 e 2 fatte: otto lottatori più il boss, ognuno con guardia, arma e speciale sue; scelta del lottatore e dell'avversario; torneo con finale contro il Cosmico. Nove luoghi di Napoli, uno a testa. Prossimo: rendere unici pugni e calci dei sei nuovi, riscrivere le frasi con l'utente, editor.

Luoghi (`js/grafica/luoghi.js`, abbinamenti in `PF.CASA`): contro la CPU e nel torneo si combatte in casa dell'avversario, negli altri casi in casa di uno dei due. Tutto è costruito e dipinto dal codice, senza foto né materiali di terzi. Un'immagine in Full HD costa 9–12 millisecondi, come l'arena unica di prima. In Piazza del Plebiscito si dà le spalle al Palazzo Reale e si guarda il colonnato.

Pugni e calci di base dei sei nuovi vengono da Porzione e Tramontoscuro (`stile` in `js/motore/dati.js`): da rendere unici uno per uno.

Barra delle speciali (`REGOLE.cariche` e `tempoCarica` in `dati.js`): si riempie col tempo, 6 secondi a carica e 18 in tutto. Si sblocca solo da piena e dà fino a tre speciali; intanto continua a ricaricarsi. Finite le cariche si richiude fino alla prossima barra piena. Resta da un round all'altro e riparte vuota a ogni incontro. Vale anche per CPU e boss.

Telefono e tavolette (`js/tocco.js`): leva a sinistra e pulsanti a destra in trasparenza, visibili solo se si tocca lo schermo. Si gioca solo in orizzontale: in verticale il gioco va in pausa e chiede di girare il telefono. Provato con uno schermo simulato, non ancora su un telefono vero.

Equilibrio misurato facendo combattere la CPU contro sé stessa: ogni lottatore vince fra il 40% e il 61% degli incontri (`difesa` in `dati.js` li tiene pari). Il boss perde circa un quarto delle volte contro una CPU difficile, quasi mai contro una normale. Con persone vere va ancora provato.

Voci: tutte le grida e tutte le frasi, in italiano, perché nessuna voce sintetica provata dice bene il napoletano. Il copione originale in napoletano, con le pronunce, sta in `copioni/napoletano.json` accanto alla versione italiana, per quando si troverà una soluzione. Le frasi sono velocizzate fino al ritmo di ogni personaggio, i versi brevi no.

Prima delle botte c'è la sfida a parole (`js/motore/sfida.js`): uno sfotte, l'altro ha 12 secondi per scegliere fra tre risposte; chi vince parte col primo colpo più forte. Contro la CPU risponde sempre il giocatore; in due ci si alterna. La rivincita va dritta alle botte.

Da migliorare nella fase 1: le animazioni sono scritte a mano da codice e si leggono bene, ma non hanno la naturalezza dei movimenti catturati; i volti sono una prima versione tratta da una sola foto a testa.

## Decisioni
- Riscrittura totale; restano personaggi, testi e sfottò (`js/roster.js`).
- Lottatori 3D scolpiti da codice, mostrati di lato come nei picchiaduro classici.
- **Si avvia col doppio clic su `index.html`**, senza installare né compilare. Per questo il codice è fatto di script classici, Three.js è racchiuso in `vendor/three/three.classico.js` e i modelli sono dentro file `.js` compressi.
- Il gioco di prima è intero in `vecchio/` e si apre con `vecchio/index.html`.
- **I volti si modellano sulle immagini di riferimento** scelte dall'utente, mai a memoria: servono fronte, profilo e tre quarti di ogni persona. Fino ad allora restano quelli provvisori della prova. Caricature con tratti presi dal vero, non ritratti; prima di pubblicare somiglianze riconoscibili serve il consenso degli interessati. Le foto non entrano nella repo, che è pubblica.
- **Nomi:** solo cognomi, storpiati: Porzione, Tramontoscuro, Capuozzo, Martucciello, Sustanco, Pepè, Forgillo, Tigriello. Niente nomi di battesimo, nemmeno negli sfottò, e niente nomi veri da nessuna parte.
- Porzione è magro, con i capelli a spazzola e la punta al centro; Tramontoscuro è tondo. Per questo i colpi di pancia sono di Tramontoscuro e Porzione usa manrovescio, calcio volante e tirata di grembiule.
- **Suoni:** quattro musiche create dall'utente con Suno; effetti generati con ElevenLabs, voci generate sul proprio computer con VoxCPM2 da una descrizione: mai voci clonate, mai imitazioni di persone vere. La chiave non entra mai nei file.
- Nessun altro materiale di terzi oltre a Three.js (MIT).
- **Memoria su iPhone.** Le tele dipinte dei luoghi passano alla scheda grafica e si svuotano subito (`Luogo.consegna`): Safari ne teneva più copie e in un torneo la pagina passava da 550 a 1.500 MB. Ora resta sotto i 750. Chi aggiunge una texture ridisegnata durante il gioco deve tenerla fuori dai materiali del luogo. Se la scheda grafica si perde, `Arena.rifai` ricostruisce tutto. Sui telefoni si tengono pronti due luoghi invece di tre.
- **Niente attese senza fine.** Le voci si aspettano al massimo 8 secondi, poi si comincia lo stesso; il cartello del luogo si rialza anche se qualcosa va storto. Prove in `test/safari.test.js`.

## Mappa del codice
| Dove | Cosa |
|---|---|
| `js/motore/` | regole di lotta senza grafica: dati delle mosse, comandi, lottatore, incontro, CPU, sfida a parole. Il torneo sta in `js/gioco.js` |
| `js/tocco.js` | comandi a sfioramento |
| `strumenti/revisione-frasi.mjs` | sito locale per rivedere le frasi una alla volta (`node strumenti/revisione-frasi.mjs`, porta 8138); le scelte vanno in `.claude/revisione/`, solo in locale |
| `strumenti/personaggi.html` | tavola con tutti i personaggi, figura intera e volto |
| `js/grafica/` | armi, modelli, pose e animazioni, stoffa, effetti, inquadratura; `arena.js` ha la base di tutti i luoghi e Mergellina, `luoghi.js` gli altri otto |
| `js/gioco.js` | menu, incontro a schermo, suoni |
| `js/diagnosi.js` | riga di stato per capire un guasto dal telefono: si accende con `?diagnosi`, non spedisce niente |
| `js/audio.js`, `suoni/` | musiche con ripetizione continua, effetti e voci (generati, non modificare a mano) |
| `ritratti/` | facce per barre, scelta e tabellone (fotografate dal gioco) |
| `modelli/` | lottatori già scolpiti (generati, non modificare a mano) |
| `strumenti/` | `scolpisci.mjs` crea i modelli, `impacchetta-three.mjs` prepara Three.js, `suoni.mjs` genera gli effetti e impacchetta effetti e voci (elenco e testi stanno lì), `voci-locali.py` genera le voci, `controlla-voci.py` le riascolta, `pronuncia.mjs` scrive per esteso numeri e sigle (`pronuncia-napoletana.mjs` è quella del copione originale), `ritratti.mjs` salva i ritratti, `provino.html` mostra le animazioni a fotogrammi |
| `stile.css` | barre, menu e scritte |
| `test/` | prove in Node: `node --test` (regole di lotta, colpi coerenti con le animazioni, tasti, luoghi) |

## Fasi
1. Un incontro completo e giocabile. *(fatta)*
2. Gli altri lottatori, con le mosse speciali, e il boss. *(fatta; restano da rendere unici pugni e calci)*
3. Arene e modalità. Torneo, menu di scelta e nove luoghi veri di Napoli. *(fatta)*
4. Editor dei personaggi.
5. Per ultimo: riscrivere le frasi insieme all'utente, più ironiche, ispirate ai dissing fra pizzaioli ma con battute inventate; poi generare le voci mancanti.
