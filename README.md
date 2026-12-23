# Pizza Fighter Turbo

Picchiaduro uno contro uno fra pizzaioli napoletani, in 3D, da giocare nel browser.

**Per giocare:** doppio clic su `index.html`. Non serve installare niente né la connessione.

Prima ci si sfotte: scegli la risposta giusta fra tre e parti col primo colpo più forte. Poi si passa alle mani.

Otto pizzaioli, ognuno con la sua arma e la sua mossa speciale. Si gioca contro il computer, in due sulla stessa tastiera, oppure si guardano due CPU.

**Torneo:** batti gli altri sette, sempre più bravi, e in fondo trovi 'O Pizzaiuolo Cosmico. Si salva a ogni vittoria.

Si combatte in giro per Napoli, a casa dell'avversario. Dove abita il Cosmico lo scopri alla fine.

| Lottatore | Speciale | Casa sua |
|---|---|---|
| Porzione | Cornicione atomico: onda d'urto che butta a terra | Lungomare, Mergellina |
| Tramontoscuro | Portafoglio volante: pizza lanciata dritta e veloce | Castel dell'Ovo |
| Capuozzo | Taglio in diretta: tre forbiciate in corsa | Galleria Umberto |
| Martucciello | Impasto appiccicoso 90%: chi lo prende si muove a metà velocità | Metro Toledo |
| Sustanco | Pizza coi fiocchi: tre fiocchi a ventaglio, lungo, medio e corto | Quartieri Spagnoli |
| Pepè | Pala rotante: più colpi da vicino, spezza i proiettili | Chiostro di Santa Chiara |
| Forgillo | Pizza con dedica: va e torna, può colpire due volte | Piazza del Plebiscito |
| Tigriello | Mattone a volo: lento, pesante, manda a terra | Spaccanapoli |

## Comandi

| | Giocatore 1 | Giocatore 2 |
|---|---|---|
| Muovi, salta, abbassati | A D W S | frecce |
| Colpo leggero, medio, forte | J K L | , . - |
| Speciale | U | M |
| Presa (da vicino) | J + K | , + . |
| Sfottò | I | N |

**Speciali:** la barra sotto la vita si riempie col tempo. Quando è piena si illumina e hai fino a tre speciali; se le finisci, aspetta che si riempia di nuovo.

**Dal telefono:** giralo in orizzontale. La leva è a sinistra, i pulsanti a destra.

Per parare tieni la direzione opposta all'avversario. Esc mette in pausa, 0 toglie l'audio, F mette a schermo intero. Funzionano anche i joypad.

## Per chi ci mette le mani

- `docs/PIANO.md`: stato, decisioni, mappa del codice.
- `?diagnosi` in fondo all'indirizzo: mostra in alto velocità, stato, memoria usata dalla grafica ed errori. Se la pagina si chiude di colpo, alla riapertura racconta l'ultima cosa che faceva. Resta tutto sul dispositivo.
- `node --test`: le prove.
- `node strumenti/scolpisci.mjs porzione`: riscolpisce un lottatore.
- `node strumenti/suoni.mjs impacchetta`: rifà i file dei suoni (le istruzioni sono in testa al file).
- `vecchio/`: la versione precedente, ancora giocabile.

I personaggi sono parodie. Musiche create con Suno, effetti con ElevenLabs, voci con VoxCPM2: voci inventate, nessuna persona vera è stata clonata. Three.js è distribuito con licenza MIT (`vendor/three/LICENSE`).
