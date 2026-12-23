/* Pizza Fighter: Turbo Edition — roster data, frame data, move archetypes, sfottò matrix.
   Pure data + validation. Shared by game (index.html) and editor (editor.html). */
(function () {
'use strict';
const PF = window.PF = window.PF || {};

/* ---------------------------------------------------------------- frame data
   Frames are @60fps. st=startup, ac=active, rc=recovery, dmg=damage,
   adv=frame advantage on block, low=must block low, ovh=must block high,
   kd=knockdown, cancel=cancel window tier (1 L, 2 M, 3 H). */
const BASE_FD = {
  sL:  { st: 5,  ac: 3, rc: 8,  dmg: 35,  adv: 1,  cancel: 1 },
  sM:  { st: 8,  ac: 4, rc: 13, dmg: 60,  adv: -1, cancel: 2 },
  sH:  { st: 13, ac: 5, rc: 19, dmg: 95,  adv: -4, cancel: 3, kd: 1 },
  cL:  { st: 6,  ac: 3, rc: 9,  dmg: 30,  adv: 1,  cancel: 1, low: 1 },
  cM:  { st: 9,  ac: 4, rc: 14, dmg: 55,  adv: -2, cancel: 2, low: 1 },
  cH:  { st: 12, ac: 4, rc: 20, dmg: 85,  adv: -6, low: 1, sweep: 1 },
  aL:  { st: 5,  ac: 8, rc: 6,  dmg: 40,  ovh: 1, cancel: 1 },
  aM:  { st: 8,  ac: 8, rc: 8,  dmg: 65,  ovh: 1, cancel: 2 },
  aH:  { st: 11, ac: 8, rc: 10, dmg: 90,  ovh: 1, cancel: 3, kd: 1 },
  grab:{ st: 7,  ac: 3, rc: 18, dmg: 120 }
};

function mkFd(ov) {
  const o = {};
  for (const k in BASE_FD) o[k] = Object.assign({}, BASE_FD[k], (ov && ov[k]) || {});
  return o;
}

/* ------------------------------------------------------------- archetypes
   Special-move library. The editor lets users rebind these with params. */
const ARCHETYPES = [
  { id: 'shockwave', name: "Onda d'urto", desc: 'Esplosione ravvicinata, invincibile allo startup.',
    params: [ { k: 'dmg', l: 'Danno', min: 40, max: 220, def: 110 },
              { k: 'range', l: 'Raggio', min: 40, max: 140, def: 85 },
              { k: 'st', l: 'Startup', min: 4, max: 20, def: 9 } ] },
  { id: 'proj_fast', name: 'Proiettile rapido', desc: 'Proiettile veloce e leggero (shuriken).',
    params: [ { k: 'dmg', l: 'Danno', min: 30, max: 130, def: 60 },
              { k: 'speed', l: 'Velocità', min: 3, max: 12, def: 8 },
              { k: 'st', l: 'Startup', min: 6, max: 24, def: 11 } ] },
  { id: 'proj_heavy', name: 'Proiettile pesante', desc: 'Proiettile lento, grosso e doloroso.',
    params: [ { k: 'dmg', l: 'Danno', min: 50, max: 200, def: 110 },
              { k: 'speed', l: 'Velocità', min: 2, max: 8, def: 4 },
              { k: 'st', l: 'Startup', min: 8, max: 30, def: 15 } ] },
  { id: 'blob', name: 'Blob rallentante', desc: 'Proiettile a mezzaluna che rallenta chi colpisce.',
    params: [ { k: 'dmg', l: 'Danno', min: 20, max: 100, def: 45 },
              { k: 'speed', l: 'Velocità', min: 2, max: 7, def: 3 },
              { k: 'slow', l: 'Rallentamento %', min: 20, max: 70, def: 45 } ] },
  { id: 'rush', name: 'Scatto multihit', desc: 'Scatto in avanti che colpisce più volte.',
    params: [ { k: 'dmg', l: 'Danno per colpo', min: 15, max: 70, def: 28 },
              { k: 'hits', l: 'Numero colpi', min: 2, max: 6, def: 4 },
              { k: 'speed', l: 'Velocità scatto', min: 4, max: 12, def: 7 } ] },
  { id: 'arc', name: 'Parabola incendiaria', desc: 'Proiettile in parabola che lascia una fiammata a terra.',
    params: [ { k: 'dmg', l: 'Danno', min: 40, max: 160, def: 80 },
              { k: 'speed', l: 'Velocità', min: 3, max: 10, def: 6 },
              { k: 'burn', l: 'Danno fuoco/s', min: 10, max: 60, def: 25 } ] },
  { id: 'uppercut', name: 'Antiaereo', desc: 'Montante con invincibilità aerea.',
    params: [ { k: 'dmg', l: 'Danno', min: 50, max: 200, def: 110 },
              { k: 'st', l: 'Startup', min: 3, max: 14, def: 6 },
              { k: 'height', l: 'Altezza', min: 60, max: 160, def: 110 } ] },
  { id: 'planet', name: 'Pioggia planetaria', desc: '(BOSS) Pizze planetarie che cadono dal cielo.',
    params: [ { k: 'dmg', l: 'Danno per pizza', min: 30, max: 120, def: 55 },
              { k: 'count', l: 'Numero pizze', min: 2, max: 8, def: 5 },
              { k: 'speed', l: 'Velocità caduta', min: 2, max: 9, def: 5 } ] }
];

/* ------------------------------------------------------------- characters */
const CHARS = [
  {
    id: 'porzione', name: 'Porzione', short: 'PORZIONE', title: "'O Zio d''a Pizza Docile",
    desc: "Pizza è amore. Urla proverbi mentre ti spiega la vita a schiaffi.",
    stats: { forza: 5, velocita: 2, impasto: 5, parlantina: 4 },
    look: { build: 0.85, skin: '#e0a878', hair: { style: 'stempiato', color: '#3a2a1a' },
      moustache: 'folti', beard: 'none', hat: { type: 'toque', color: '#f4f0e6' },
      shirt: '#c23b2e', apron: '#f5efe0', pants: '#3a3630', shoes: '#1c1a18', accessory: 'chain' },
    fd: mkFd({ sM: { dmg: 66 }, sH: { dmg: 105, st: 14 } }),
    special: { arch: 'shockwave', name: 'CORNICIONE ATOMICO', params: { dmg: 115, range: 90, st: 9 } },
    ex: { dmgMul: 1.5, note: 'Onda doppia' },
    super: { name: 'LA PIZZA È AMORE', dmg: 320, hits: 7, style: 'slam',
      line: "'A PIZZA... È AMOOORE!" },
    ai: { aggro: 0.6, spam: 0.2, defense: 0.4, taunt: 0.5 },
    quotes: {
      intro: ["La pizza è amore. E io, stasera, ti voglio un bene da morire.", "Siediti, giovane. Come antipasto ho gli schiaffi."],
      win: ["Lo dice il proverbio: chi ha il cuore grande ha pure la mano pesante.", "Ti ho cotto piano piano. Docile. Mai aggressivo."],
      lose: ["Hai vinto. Vieni qua, siediti: le botte mettono fame."],
      hit: ["Docile! Ho detto docile!", "Mamma mia, che cottura aggressiva!"],
      taunt: "Ti vedo sciupato. Dopo che t'ho menato, te la faccio una pizza?"
    }
  },
  {
    id: 'tramontoscuro', name: 'Tramontoscuro', short: 'TRAMONTOSCURO', title: "Chillo d''o '38",
    desc: "Fa pizze dal 1938. Flemmatico. Il portafoglio (la pizza) vola più di lui.",
    stats: { forza: 3, velocita: 2, impasto: 5, parlantina: 2 },
    look: { build: 0.45, skin: '#d9a06f', hair: { style: 'pelato', color: '#c8c0b4' },
      moustache: 'sottili', beard: 'corta', hat: { type: 'coppola', color: '#4a4640' },
      shirt: '#e8e0d0', apron: '#8a2f2a', pants: '#2c2c34', shoes: '#1c1a18', accessory: 'watch' },
    fd: mkFd({ sL: { st: 4 }, cH: { dmg: 95 } }),
    special: { arch: 'proj_fast', name: 'PORTAFOGLIO VOLANTE', params: { dmg: 60, speed: 9, st: 10 } },
    ex: { dmgMul: 1.5, note: 'Tre portafogli a ventaglio' },
    super: { name: 'DAL 1938', dmg: 300, hits: 5, style: 'barrage', line: "AGGIO ASPETTATO OTTANT'ANNI PE' CHESTO!" },
    ai: { aggro: 0.35, spam: 0.55, defense: 0.6, taunt: 0.2 },
    quotes: {
      intro: ["Faccio pizze dal '38. Dove vai con quel canotto?", "Faccio in fretta, giovanotto: ho il lievito del '38 che m'aspetta sveglio."],
      win: ["Chiuso a portafoglio. Avanti un altro.", "Ai miei tempi si perdeva meglio."],
      lose: ["È la prima volta che perdo. Le altre non me le ricordo."],
      hit: ["Questa me la segno.", "Piano, giovanotto: sono patrimonio!"],
      taunt: "Ho un tavolino che traballa dal '38. Sta più fermo di te."
    }
  },
  {
    id: 'capuozzo', name: 'Capuozzo', short: 'CAPUOZZO', title: "'O Barbiere d''e Pizze",
    desc: "Sempre in diretta, sempre con le forbici d'oro. La telecamera aggiunge danno.",
    stats: { forza: 3, velocita: 5, impasto: 3, parlantina: 5 },
    look: { build: 0.5, skin: '#e8b48a', hair: { style: 'ciuffo', color: '#181410' },
      moustache: 'none', beard: 'none', hat: { type: 'bandana', color: '#d4af37' },
      shirt: '#1c1c22', apron: '#d4af37', pants: '#22242c', shoes: '#f0f0f0', accessory: 'glasses' },
    fd: mkFd({ sL: { st: 4, rc: 7 }, sM: { st: 7 }, aM: { st: 6 } }),
    special: { arch: 'rush', name: 'TAGLIO IN DIRETTA', params: { dmg: 110, speed: 4.5, st: 14 } },
    ex: { dmgMul: 1.5, note: 'Missile teleguidato' },
    super: { name: 'DIRETTA MONDIALE', dmg: 310, hits: 6, style: 'barrage', line: "RAGÀ GUARDATE CHE GLI FACCIO! #KAPUT" },
    ai: { aggro: 0.85, spam: 0.7, defense: 0.2, taunt: 0.6 },
    quotes: {
      intro: ["Andiamo! Siediti: come li facciamo, corti o scalati?", "Fermo così, che vieni bene. Ora ti meno con la luce buona."],
      win: ["Zac! Hai sentito lo scrocchio? Non era il cornicione.", "Fatti una storia e mandala a mammà."],
      lose: ["Questa la tagliamo. Le forbici ce l'ho."],
      hit: ["Il ciuffo no!", "Aspetta, facciamola un'altra volta: non ero inquadrato!"],
      taunt: "Fatti più in là: nell'inquadratura non ci entra tutta questa figuraccia."
    }
  },
  {
    id: 'martucciello', name: 'Martucciello', short: 'MARTUCCIELLO', title: "'O Professore d''e Tre Cotture",
    desc: "Questa non è pizza, è ricerca. L'impasto al 90% non perdona.",
    stats: { forza: 3, velocita: 3, impasto: 5, parlantina: 3 },
    look: { build: 0.6, skin: '#eabf98', hair: { style: 'crespo', color: '#4a3423' },
      moustache: 'pizzetto', beard: 'corta', hat: { type: 'none', color: '#000000' },
      shirt: '#f0f2f4', apron: '#3a6ea5', pants: '#2c2c34', shoes: '#1c1a18', accessory: 'glasses' },
    fd: mkFd({ cL: { st: 5 }, sM: { rc: 12 } }),
    special: { arch: 'blob', name: 'IMPASTO APPICCICOSO 90%', params: { dmg: 45, speed: 3, slow: 45 } },
    ex: { dmgMul: 1.5, note: 'Blob doppio, 180% di ricerca' },
    super: { name: 'METODO SCIENTIFICO', dmg: 305, hits: 4, style: 'trap', line: "IPOTESI: TU PERDI. ESPERIMENTO: CONFERMATO." },
    ai: { aggro: 0.4, spam: 0.65, defense: 0.55, taunt: 0.3 },
    quotes: {
      intro: ["Ho fatto i conti tre volte: perdi a tutte e tre le temperature.", "Non è una rissa, è un esperimento. Tu sei quello nella gabbietta."],
      win: ["Risultato confermato. Margine d'errore: tu.", "Vapore, frittura e forno: t'ho fatto tre cotture."],
      lose: ["Un momento, rifaccio i conti... No. Ho perso pure con la calcolatrice."],
      hit: ["Interessante. Fa male.", "M'è caduto il decimale!"],
      taunt: "Mena tranquillo: mi serve un dato basso per il grafico."
    }
  },
  {
    id: 'pepe', name: 'Pepè', short: 'PEPÈ', title: "'O Filosofo d''a Muntagna",
    desc: "Eleganza zen. Niente bilancia, solo mani. La pala gira e il mondo tace.",
    stats: { forza: 4, velocita: 4, impasto: 5, parlantina: 2 },
    look: { build: 0.5, skin: '#dda272', hair: { style: 'lunghi', color: '#2a2018' },
      moustache: 'sottili', beard: 'pizzetto', hat: { type: 'none', color: '#000000' },
      shirt: '#2a3440', apron: '#e8e0d0', pants: '#1c1c22', shoes: '#3a2e22', accessory: 'tattoo' },
    fd: mkFd({ sH: { st: 11, adv: -3 }, sM: { adv: 0 } }),
    special: { arch: 'rush', name: 'PALA ROTANTE KALÒS', params: { dmg: 28, hits: 4, speed: 7.5 } },
    ex: { dmgMul: 1.5, note: 'Sei giri di pala' },
    super: { name: 'SILENZIO PERFETTO', dmg: 330, hits: 8, style: 'rush', line: "'O SILENZIO... È PERFETTO." },
    ai: { aggro: 0.3, spam: 0.1, defense: 0.85, taunt: 0.35 },
    quotes: {
      intro: ["La mia mano sa già dove va. La tua faccia, ancora no.", "Kalòs. È la parola che impari stasera."],
      win: ["Il vento non vince: passa. E tu stai per terra.", "Le botte non le ho pesate. Ho fatto a occhio."],
      lose: ["Ho perso. Ma con una bella postura."],
      hit: ["Hmm.", "Sento... un fastidio."],
      taunt: "Respira piano. È gratis, e ti riesce quasi bene."
    }
  },
  {
    id: 'sustanco', name: 'Sustanco', short: 'SUSTANCO', title: "'O Tutorial Infinito",
    desc: "Iscrivetevi al canale. Quaranta minuti di intro, un secondo di schiaffi.",
    stats: { forza: 3, velocita: 4, impasto: 3, parlantina: 5 },
    look: { build: 0.55, skin: '#e8b48a', hair: { style: 'ciuffo', color: '#5a3a1a' },
      moustache: 'folti', beard: 'none', hat: { type: 'coppola', color: '#8a2f2a' },
      shirt: '#c86a2a', apron: '#f0ead8', pants: '#3a3630', shoes: '#1c1a18', accessory: 'watch' },
    fd: mkFd({ sM: { st: 7, dmg: 62 }, cM: { st: 8 } }),
    special: { arch: 'arc', name: 'PIZZA COI FIOCCHI', params: { dmg: 80, speed: 6, burn: 25 } },
    ex: { dmgMul: 1.5, note: 'Fiocchi doppi' },
    super: { name: 'ISCRIVETEVI AL CANALE', dmg: 300, hits: 5, style: 'slam', line: "ISCRIVETEVIIIII! E ATTIVATE 'A CAMPANELLA!" },
    ai: { aggro: 0.55, spam: 0.5, defense: 0.4, taunt: 0.7 },
    quotes: {
      intro: ["Bentornati sul canale! Oggi impastiamo questo qui. Dosi per quattro persone.", "Prima delle botte, una piccola premessa di quaranta minuti."],
      win: ["E anche per oggi è tutto! Se t'è piaciuto, non t'alzare.", "Ti metto il fiocco e ti mando a casa già incartato."],
      lose: ["Ragazzi, questa non rifatela a casa."],
      hit: ["Questo nella ricetta non c'era!", "Taglia! Taglia! ...Come, siamo in diretta?"],
      taunt: "Metti in pausa e prendi appunti: stai sbagliando tutto."
    }
  },
  {
    id: 'forgillo', name: 'Forgillo', short: 'FORGILLO', title: "'O Cerimoniere",
    desc: "Una pizza con dedica per ogni potente di turno. Domani, dedica nuova.",
    stats: { forza: 3, velocita: 3, impasto: 4, parlantina: 5 },
    look: { build: 0.6, skin: '#e0ac80', hair: { style: 'corti', color: '#2a2018' },
      moustache: 'none', beard: 'corta', hat: { type: 'none', color: '#000000' },
      shirt: '#f4f0e6', apron: '#2c3a5a', pants: '#22242c', shoes: '#1c1a18', accessory: 'watch' },
    fd: mkFd({ sM: { dmg: 60 } }),
    special: { arch: 'proj_heavy', name: 'PIZZA CON DEDICA', params: { dmg: 70, speed: 6, st: 13 } },
    ex: { dmgMul: 1.5, note: 'Due dediche' },
    super: { name: 'CENA DI GALA', dmg: 305, hits: 6, style: 'barrage', line: "'O CAPO HA SEMPE RAGGIONE!" },
    ai: { aggro: 0.45, spam: 0.6, defense: 0.5, taunt: 0.6 },
    quotes: {
      intro: ["Questa pizza è dedicata a chi vince. Il nome, per ora, l'ho lasciato in bianco.", "Eccellenza, buonasera! ...Ah, sei tu. Allora sono botte."],
      win: ["Un saluto al presidente. E a quello di domani, per non sbagliare.", "Ho vinto io? Aspetta, che me la dedico."],
      lose: ["L'ho sempre detto che il migliore sei tu. Vuoi una dedica?"],
      hit: ["Ahia! E adesso come lo scrivo, sulla pizza?", "Piano! Stasera ho la foto col sottosegretario!"],
      taunt: "Come ti chiami? Sto scrivendo una pizza: 'Pronta guarigione'."
    }
  },
  {
    id: 'tigriello', name: 'Tigriello', short: 'TIGRIELLO', title: "'O Capomastro",
    desc: "Il forno se l'è costruito da solo. I mattoni avanzati li tira.",
    stats: { forza: 5, velocita: 2, impasto: 4, parlantina: 2 },
    look: { build: 0.8, skin: '#d9a273', hair: { style: 'corti', color: '#2a2018' },
      moustache: 'none', beard: 'corta', hat: { type: 'none', color: '#000000' },
      shirt: '#3a3a40', apron: '#8a5a2a', pants: '#2c2c34', shoes: '#3a2e22', accessory: 'none' },
    fd: mkFd({ sH: { dmg: 112, st: 15 }, cH: { dmg: 95 } }),
    special: { arch: 'proj_heavy', name: 'MATTONE A VOLO', params: { dmg: 120, speed: 5, st: 16 } },
    ex: { dmgMul: 1.5, note: 'Due mattoni' },
    super: { name: 'CHIUSO PER LAVORI', dmg: 330, hits: 5, style: 'slam', line: "MO TE FRAVECO!" },
    ai: { aggro: 0.6, spam: 0.3, defense: 0.45, taunt: 0.25 },
    quotes: {
      intro: ["Il casco non ce l'hai? Peccato: il cartello lo diceva.", "Cinque minuti e ho finito. Come la metropolitana."],
      win: ["Lavoro finito. Le macerie le togli tu.", "Fatto a regola d'arte. Se ti rompi di nuovo, sei in garanzia."],
      lose: ["Ha ceduto il pilastro... E il pilastro ero io."],
      hit: ["Il casco! Dov'è il casco?", "Questo nel preventivo non c'era!"],
      taunt: "Ti faccio un preventivo: tre denti. Il quarto te lo metto per amicizia."
    }
  },
  {
    id: 'cosmico', name: "'O Pizzaiuolo Cosmico", short: 'COSMICO', title: "'O Principale d''o Criato",
    desc: "Entità mitologica. Ha infornato le stelle. Le pizze planetarie non si parano: si subiscono.",
    boss: true,
    stats: { forza: 5, velocita: 5, impasto: 5, parlantina: 5 },
    look: { build: 0.65, skin: '#b8a8e8', hair: { style: 'crespo', color: '#e8e0ff' },
      moustache: 'folti', beard: 'lunga', hat: { type: 'toque', color: '#2a1a4a' },
      shirt: '#1a1030', apron: '#3a2a6a', pants: '#120a24', shoes: '#000000', accessory: 'chain', scale: 1.25 },
    fd: mkFd({ sL: { st: 4, dmg: 45 }, sM: { dmg: 75 }, sH: { dmg: 115, st: 11 }, cH: { dmg: 100 } }),
    special: { arch: 'planet', name: 'PIOGGIA PLANETARIA', params: { dmg: 55, count: 5, speed: 5 } },
    ex: { dmgMul: 1.4, note: 'Otto mondi in caduta libera' },
    super: { name: 'BIG BANG MARGHERITA', dmg: 380, hits: 9, style: 'barrage', line: "'O COSMO... È COTTO A PUNTINO." },
    ai: { aggro: 0.7, spam: 0.5, defense: 0.8, taunt: 0.4 },
    quotes: {
      intro: ["Ho acceso il Sole con un cerino. Pensa quanto ci metto con te.", "Scusa il ritardo: stavo facendo le bolle sulla Luna."],
      win: ["E il settimo giorno, fece a botte.", "Bella invenzione, l'uomo. Domani lo rifaccio meglio."],
      lose: ["Va bene. Quando uscite, spegnete il Sole."],
      hit: ["M'è caduta una galassia.", "Mmh. Pizzica."],
      taunt: "Quando ho fatto te, mortale, squillava il telefono."
    }
  }
];

/* ------------------------------------------------------------- sfottò matrix
   INSULTS[attackerId][targetId] = { i: insult, ok: winning comeback, n1/n2: losing answers }.
   Every character has a specific insult against every other character. */
const INSULTS = {
  porzione: {
    tramontoscuro: { i: "Tramontoscuro, dal '38 fai sempre la stessa pizza: e ancora non l'hai venduta!",
      ok: "Non è invenduta, Porzione: è d'epoca. La tua, domani, è solo fredda." },
    capuozzo: { i: "Capuozzo, con quelle forbici d'oro hai tagliato tutti i nastri di Napoli: la pizza quando la tagli?",
      ok: "Quando stai zitto tu, Porzione. I nastri, almeno, non mi dicono i proverbi." },
    martucciello: { i: "Martucciello, tre cotture per una pizza? La gente la vuole mangiare, non vederla laureata!",
      ok: "E tu ti sei mangiato pure le spiegazioni: per questo sei ignorante." },
    pepe: { i: "Pepè, tutto questo kalòs, ma la tua pizza non ha sapore!",
      ok: "Il sapore arriva piano, Porzione. Tu, a quell'ora, hai già finito di mangiare." },
    sustanco: { i: "Sustanco, dopo un tuo video non ho imparato la pizza: ho maturato la pensione!",
      ok: "Almeno la gente studia qualcosa: a te hanno insegnato solo a mangiare." },
    cosmico: { i: "Cosmico, stai in cielo da millenni e ancora non fai l'asporto?",
      ok: "Lo faccio. La prima consegna è caduta sui dinosauri." },
    forgillo: { i: "Forgillo, hai messo l'ananas sulla margherita: San Gennaro s'è sciolto fuori orario!",
      ok: "È stata l'emozione, Porzione. Con la tua margherita, invece, s'è addormentato." },
    tigriello: { i: "Tigriello, la tua pizza è così dura che a tavola non porti il conto: porti il collaudo!",
      ok: "E la tua è così docile che al primo morso chiede scusa." }
  },
  tramontoscuro: {
    porzione: { i: "Porzione, tu parli coi proverbi perché la tua pizza non ha niente da dire.",
      ok: "La tua parla troppo, Tramontoscuro: racconta sempre di quando c'era il re." },
    capuozzo: { i: "Giovanotto, ai miei tempi le forbici le aveva il barbiere. E tagliava molto meglio.",
      ok: "Ai tuoi tempi la gente moriva di noia, Tramontoscuro: ecco perché ti ci sei abituato." },
    martucciello: { i: "Martucciello, fai ricerca da vent'anni: se non la trovi, chiama, che veniamo a cercarla pure noi.",
      ok: "La tua ricerca è sul calendario: ferma al 1938." },
    pepe: { i: "Pepè mio, senza bilancia sei perso: come a Secondigliano senza GPS.",
      ok: "Io mi perdo, e trovo la pizza. Tu non ti sei mai perso: non ti sei mai mosso." },
    sustanco: { i: "Sustanco, tu per una pizza ci metti quaranta minuti. Io, quaranta secondi e un 'buonasera'.",
      ok: "Quaranta secondi di pizza e due ore di 'quand'ero giovane': faccio prima io." },
    cosmico: { i: "Dicono che c'eri prima del tempo. Strano: io aprivo presto, e non t'ho visto.",
      ok: "Io a te sì, vecchio: per te ho inventato la domenica. E non l'hai mai usata." },
    forgillo: { i: "Forgillo, dal '38 sono cambiati settanta governi. La mia pizza no. La tua dedica, settantuno volte.",
      ok: "Settantuno pizze diverse, Tramontoscuro. Tu ne hai una, e la chiami pure menù." },
    tigriello: { i: "Tigriello, la mia pizza si chiude a portafoglio. Per chiudere la tua ci vogliono le cerniere.",
      ok: "Per aprire il tuo portafoglio, invece, ci vuole il fabbro." }
  },
  capuozzo: {
    porzione: { i: "Porzione, dici che la pizza è amore. E allora perché la tua t'ha chiesto una pausa di riflessione?",
      ok: "Meglio una pausa con me che una storia con te, Capuozzo: dura ventiquattr'ore e sparisce." },
    tramontoscuro: { i: "Tramontoscuro, t'ho mandato la richiesta d'amicizia: m'hai risposto con un telegramma.",
      ok: "'No. STOP.' Si pagava a parola, giovanotto: per la terza non valevi la spesa." },
    martucciello: { i: "Martucciello, m'hai spiegato la tua pizza: m'è finita la batteria. E il telefono era in carica.",
      ok: "Pure la tua testa, Capuozzo: è in risparmio energetico da quando ti conosco." },
    pepe: { i: "Pepè zen, Pepè kalòs. Pepè, il tuo pubblico dorme.",
      ok: "Il silenzio è eleganza, Capuozzo: il tuo casino è solo miseria." },
    sustanco: { i: "Sustanco, i tuoi tutorial li guardano solo le mamme... per addormentare i figli.",
      ok: "E i figli, quando si svegliano, sanno fare la pizza. I tuoi sanno fare solo 'zac'." },
    cosmico: { i: "Cosmico, la luce delle tue stelle è di mille anni fa: aggiorna i contenuti!",
      ok: "E la tua luce, ragazzino, non è ancora arrivata da nessuna parte." },
    forgillo: { i: "Forgillo, hai più fotografie coi politici che clienti.",
      ok: "I miei, dopo la foto, si mangiano la pizza. I tuoi mettono il filtro e se ne vanno." },
    tigriello: { i: "Tigriello, ho provato a tagliare la tua pizza: le forbici hanno chiamato il sindacato.",
      ok: "Per forza, Capuozzo: era la prima volta che le facevi lavorare." }
  },
  martucciello: {
    porzione: { i: "Porzione, il tuo abbraccio dura quattro minuti, la pizza cuoce in novanta secondi. Fatti i conti.",
      ok: "I conti falli tu, Martucciello: in quattro minuti, a te non t'ha abbracciato nemmeno il camice." },
    tramontoscuro: { i: "Tramontoscuro, la pizza a portafoglio è chimica: carta vecchia e mozzarella di plastica.",
      ok: "La chimica è quando due cose s'incontrano e succede qualcosa. A te non è mai successo." },
    capuozzo: { i: "Capuozzo, ho analizzato una tua diretta: può contenere tracce di pizza.",
      ok: "E tu, Martucciello, puoi contenere tracce di simpatia. Ma non è garantito." },
    pepe: { i: "Pepè, senza bilancia non è un impasto: è una seduta spiritica.",
      ok: "Da me lo spirito viene. Da te no, Martucciello: con tutta quell'acqua, non sa nuotare." },
    sustanco: { i: "Sustanco, ho fatto vedere i tuoi video alle cavie: hanno chiesto di tornare nel labirinto.",
      ok: "Meno male, Martucciello: alla tua conferenza hanno chiesto il gatto." },
    cosmico: { i: "Cosmico, l'universo s'allarga sempre: non è grandezza, è troppo lievito.",
      ok: "E tu sei la bolla, mortale: aria dentro, bruciata fuori." },
    forgillo: { i: "Forgillo, ho analizzato la tua pizza: acqua, farina e distinti saluti.",
      ok: "E la tua: acqua, farina e 'si allega documentazione'." },
    tigriello: { i: "Tigriello, il tuo impasto non lievita: aspetta il permesso del Comune.",
      ok: "Il tuo è novanta per cento acqua, Martucciello: non è una pizza, è un'infiltrazione." }
  },
  pepe: {
    porzione: { i: "Porzione, quando ridi tu, sulla mia montagna scatta l'allerta valanghe.",
      ok: "E quando parli tu, Pepè, scende la nebbia." },
    tramontoscuro: { i: "Tramontoscuro, il '38 è passato. Ma tu sei ancora qua.",
      ok: "E dove devo andare? Io ho la casa. Sei tu che stai sempre di passaggio, come il vento." },
    capuozzo: { i: "Capuozzo, il forno ha una luce sola. Tu ne hai portate sei, e stai ancora al buio.",
      ok: "Sono per il video, Pepè: sennò non si capisce se sei tu o una statuina del presepe." },
    martucciello: { i: "Martucciello, hai misurato l'acqua, la farina e il vento. Le parole, mai.",
      ok: "Misurate, Pepè: le mie sono mille, le tue dieci. E non si capisce niente lo stesso." },
    sustanco: { i: "Sustanco, la foglia cade, e non fa un tutorial.",
      ok: "E infatti cade, Pepè. Se s'iscriveva al canale, stava ancora sul ramo." },
    cosmico: { i: "Cosmico, il silenzio dello spazio è la cosa tua che mi piace di più.",
      ok: "L'ho fatto apposta, Pepè: t'avevo sentito arrivare." },
    forgillo: { i: "Forgillo, scrivi il nome dell'Eccellenza sulla pizza. E poi la tagli: è rispetto o vendetta?",
      ok: "È protocollo, Pepè: se uno mi sta antipatico, taglio proprio sul cognome." },
    tigriello: { i: "Tigriello, io la pasta la tocco con due dita. Tu, con la betoniera.",
      ok: "E con due dita quante ne fai, Pepè? Con la betoniera mangia pure l'ultimo della fila." }
  },
  sustanco: {
    porzione: { i: "Porzione, t'ho invitato nel video: hai salutato tutti, ed è partita la sigla finale.",
      ok: "Meno male, Sustanco: è la parte che la gente aspetta di più." },
    tramontoscuro: { i: "Tramontoscuro, volevo fare una puntata su di te: m'hanno detto che ci vuole la Soprintendenza.",
      ok: "Le cose antiche si restaurano, Sustanco. I tuoi video si scordano mentre li guardi." },
    capuozzo: { i: "Capuozzo, facciamo un video insieme: tu porta le forbici, così tagliamo la tua parte.",
      ok: "Se taglio io, Sustanco, di quaranta minuti ne restano tre. E la gente mi ringrazia." },
    martucciello: { i: "Martucciello, ho spiegato la tua ricetta in un video: un iscritto s'è fatto monaco.",
      ok: "M'ha scritto, Sustanco: dice che lì, almeno, non c'è la tua sigla." },
    pepe: { i: "Pepè, t'ho fatto un video: guardi una pizza e non dici niente. Dura due ore. È muto.",
      ok: "L'ho visto. È il tuo migliore, Sustanco." },
    cosmico: { i: "Cosmico, tutorial: 'Come si crea l'universo'. Passo uno: i buchi neri vanno transennati.",
      ok: "Passo due: nei buchi neri mettiamo i tuoi video. Nemmeno la luce arriva alla fine." },
    forgillo: { i: "Forgillo, il mio fiocco me lo copiano tutti. La tua dedica la copi solo tu: con la carta carbone.",
      ok: "Il fiocco senza dedica non è un regalo, Sustanco: è solo un pacco." },
    tigriello: { i: "Tigriello, tutorial: 'Come si digerisce la tua pizza'. Chi arriva alla fine prende il patentino.",
      ok: "Parte due: 'Come si digerisce il tutorial'. Lì il patentino non basta: ci vuole la gru." }
  },
  cosmico: {
    porzione: { i: "Mortale, da quassù il tuo cornicione sembra una mollica.",
      ok: "E tu, da quaggiù, sembri un'antenna. E nemmeno prendi bene." },
    tramontoscuro: { i: "Vecchio, io ho acceso il primo fuoco.",
      ok: "E non l'hai mai spento, sprecone: la legna chi la paga?" },
    capuozzo: { i: "Ragazzino, la mia diretta dura da quindici miliardi di anni.",
      ok: "E dopo quindici miliardi di anni stai ancora dicendo: 'Aspettiamo che entra altra gente'?" },
    martucciello: { i: "Scienziato, le tue formule le ho scritte io. Di notte, e stanco.",
      ok: "Si vede, Cosmico: la gravità t'è venuta pesante." },
    pepe: { i: "Pepè, il vento che senti sono io che respiro.",
      ok: "E chiudi la bocca, Cosmico: c'è corrente." },
    sustanco: { i: "Mortale, io ho fatto il mondo in sei giorni. Senza tutorial.",
      ok: "E nei commenti, Cosmico, ancora ti chiedono a che servono le zanzare." },
    forgillo: { i: "Ho visto cadere re e imperatori. Nessuno aveva bisogno della tua dedica.",
      ok: "E vedi un po' se non sono caduti per quello." },
    tigriello: { i: "Muratore, io ho costruito l'universo senza un mattone.",
      ok: "Si sente, Cosmico: entra freddo da tutte le parti." }
  },
  forgillo: {
    porzione: { i: "Porzione, t'ho dedicato una pizza: 'Al più simpatico del mercoledì'. Il sabato era già preso.",
      ok: "Il mercoledì mi va bene, Forgillo: il sabato, con tutti 'sti simpatici, non si trova parcheggio." },
    tramontoscuro: { i: "Tramontoscuro, la tua dedica l'ho scritta in latino: così la leggi senza occhiali.",
      ok: "L'ho letta, giovanotto. Ci sono tre errori: e uno è l'ananas." },
    capuozzo: { i: "Capuozzo, tu hai i follower, io le Eccellenze. I tuoi mettono il cuore, i miei la firma.",
      ok: "Stai attento, Forgillo: quelli firmano pure le dimissioni." },
    martucciello: { i: "Martucciello, t'ho scritto una dedica scientifica: 'A Martucciello, salvo errori e omissioni'.",
      ok: "L'errore l'ho trovato, Forgillo: sta nella firma." },
    pepe: { i: "Pepè, per venire da te ci vogliono due ore di curve. Da me c'è la fila, ma è in pianura.",
      ok: "Dopo le curve, da me trovano la pizza. Dopo la fila, da te, prendono la residenza." },
    sustanco: { i: "Sustanco, tu dici 'ciao a tutti'. Io saluto uno a uno: nome, cognome e carica.",
      ok: "E quando cambia la carica, Forgillo, rifai la pizza o gratti solo il nome?" },
    tigriello: { i: "Tigriello, t'ho fatto una pizza con scritto 'Viva il cantiere'. Non mangiarla: è per la foto.",
      ok: "E io t'ho fatto un muro con scritto 'A Forgillo'. Non t'appoggiare: è fresco." },
    cosmico: { i: "Cosmico, t'ho scritto una dedica: 'Al Principale'. Se ci fosse una stella con vista mare...",
      ok: "C'è, mortale. È un po' calda: si chiama Sole." }
  },
  tigriello: {
    porzione: { i: "Porzione, il tuo cornicione sporge mezzo metro e non ha nemmeno una colonna!",
      ok: "È fatto apposta, Tigriello: quando piove, là sotto ci si mettono i tuoi clienti." },
    tramontoscuro: { i: "Tramontoscuro, il tuo forno è del '38: non ci vuole il pizzaiolo, ci vuole il geometra.",
      ok: "Il geometra è venuto, giovanotto. Ha visto la data, s'è tolto il cappello e ha chiesto scusa." },
    capuozzo: { i: "Capuozzo, posa le forbici e prendi la cazzuola: vediamo se il cemento ti mette il like.",
      ok: "Il tuo cemento m'ha già scritto in privato, Tigriello: vuole cambiare cantiere." },
    martucciello: { i: "Martucciello, per tre cotture hai fatto tre riunioni. Il cliente, intanto, s'è fatto un panino.",
      ok: "E tu, per una pizza, solo un cartello, Tigriello: 'Ci scusiamo per il disagio'." },
    pepe: { i: "Pepè, tu accarezzi l'impasto per un'ora. Ma dopo, almeno, lo sposi?",
      ok: "Già fatto, Tigriello. E tu, alla betoniera, quando glielo dici? Ti gira intorno da anni." },
    sustanco: { i: "Sustanco, quaranta minuti di video: io, in quaranta minuti, alzo un muro.",
      ok: "Ti manca il minuto quarantuno, Tigriello: è quello dove spiego come si fa stare dritto." },
    forgillo: { i: "Forgillo, tu lisci tutti quanti. Tieni la cazzuola: lo stucco lo dai meglio di me.",
      ok: "Per lisciare te, Tigriello, ci vuole la carta vetrata. E pure quella, a metà, chiede il cambio." },
    cosmico: { i: "Cosmico, queste stelle stanno storte. Chi t'ha fatto il lavoro, un cugino?",
      ok: "Se non ti piacciono, muratore, ne faccio cadere una. Mettiti il casco." }
  }
};

/* Losing answers pool: two are attached to each entry at build time. */
const WRONG_POOL = [
  "E tu... e tu hai le scarpe brutte!",
  "E tu combatti come una bufala!",
  "Specchio riflesso! ...Vale ancora?",
  "Non ho capito, ma mi sono offeso.",
  "Aspetta, ne avevo una bellissima. Me la sono scordata.",
  "Adesso chiamo mio cugino: lui sì che sa rispondere.",
  "Ah sì? E allora... allora il caffè lo pago io!",
  "Posso chiamare un aiuto da casa?",
  "Pure mia madre lo dice. E mi vuole bene.",
  "Può ripetere? Avevo la mozzarella nelle orecchie.",
  "T'avrei risposto male, ma ho la pizza nel forno.",
  "Questa me l'ha già detta il pappagallo del bar. Meglio."
];

let _wi = 0;
for (const a in INSULTS) for (const t in INSULTS[a]) {
  const e = INSULTS[a][t];
  if (!e.n1) { e.n1 = WRONG_POOL[_wi % WRONG_POOL.length]; e.n2 = WRONG_POOL[(_wi + 3) % WRONG_POOL.length]; _wi += 2; }
}

/* ------------------------------------------------------------- validation */
const FD_LIMITS = { st: [2, 30], ac: [1, 12], rc: [4, 30], dmg: [5, 160] };

function validateChar(c) {
  const errs = [];
  if (!c || typeof c !== 'object') return ['Personaggio non valido.'];
  if (!c.id || !/^[a-z0-9_]+$/.test(c.id)) errs.push("ID mancante o non valido (solo a-z, 0-9, _).");
  if (!c.name || !String(c.name).trim()) errs.push('Nome mancante.');
  if (String(c.name || '').length > 24) errs.push('Nome troppo lungo (max 24 caratteri).');
  const L = c.look || {};
  if (typeof L.build !== 'number' || L.build < 0.2 || L.build > 1) errs.push('Corporatura fuori range (0.2–1).');
  for (const col of ['skin', 'shirt', 'apron', 'pants', 'shoes'])
    if (!/^#[0-9a-fA-F]{6}$/.test(L[col] || '')) errs.push('Colore mancante/non valido: ' + col);
  const fdv = c.fd || {};
  for (const k in BASE_FD) {
    const a = fdv[k];
    if (!a) { errs.push('Frame data mancante: ' + k); continue; }
    for (const p of ['st', 'ac', 'rc', 'dmg']) {
      if (k === 'grab' && (p === 'ac')) continue;
      const v = a[p];
      if (typeof v !== 'number' || v < FD_LIMITS[p][0] || v > FD_LIMITS[p][1])
        errs.push(`Frame data ${k}.${p} fuori range (${FD_LIMITS[p][0]}–${FD_LIMITS[p][1]}).`);
    }
  }
  const arch = c.special && c.special.arch;
  if (!ARCHETYPES.some(x => x.id === arch)) errs.push('Mossa speciale non valida.');
  if (!c.super || !c.super.name || typeof c.super.dmg !== 'number' || c.super.dmg < 100 || c.super.dmg > 500)
    errs.push('Super non valida (serve nome e danno 100–500).');
  const q = c.quotes || {};
  for (const key of ['intro', 'win', 'taunt'])
    if (!q[key] || (Array.isArray(q[key]) ? !q[key].length : !String(q[key]).trim()))
      errs.push('Testi mancanti: ' + key);
  return errs;
}

/* ------------------------------------------------------------- roster access */
function getCustomChars() {
  try {
    const raw = localStorage.getItem('pft_save_v1');
    if (!raw) return [];
    const data = JSON.parse(raw);
    return Array.isArray(data.chars) ? data.chars.filter(c => !validateChar(c).length) : [];
  } catch (e) { return []; }
}

function getRoster() {
  const customs = getCustomChars();
  const ids = {};
  const out = [];
  for (const c of CHARS) { ids[c.id] = 1; out.push(c); }
  for (const c of customs) if (!ids[c.id]) { ids[c.id] = 1; out.push(c); }
  return out;
}

function getChar(id) { return getRoster().find(c => c.id === id) || null; }

/* Fallback insults for custom characters (and against them). */
const GENERIC_INSULTS = [
  { i: "La tua pizza è così brutta che il forno s'è fatto il segno della croce!",
    ok: "E tu sei così lento che la tua mozzarella fa la comunione!",
    n1: "Non è vero! ...Quasi.", n2: "Adesso chiamo mia zia." },
  { i: "T'hanno visto in faccia e il cornicione s'è ritirato.",
    ok: "Il mio cornicione s'è ritirato... per non toccarti!",
    n1: "Ehhh... bella mossa.", n2: "Io avevo la febbre, però." },
  { i: "Con tutta 'sta fatica, era meglio se tornavi a fare le pizze fritte.",
    ok: "La pizza fritta è arte: tu sei una cotoletta caduta per terra.",
    n1: "E tu sei antipatico!", n2: "Scusa, devo andare." }
];

function getInsult(attackerId, targetId) {
  const e = INSULTS[attackerId] && INSULTS[attackerId][targetId];
  if (e) return e;
  const custom = getChar(attackerId);
  if (custom && custom.insults && custom.insults[targetId]) return custom.insults[targetId];
  const tcustom = getChar(targetId);
  if (tcustom && tcustom.insults && tcustom.insults['*']) return tcustom.insults['*'];
  return GENERIC_INSULTS[(attackerId.length + targetId.length) % GENERIC_INSULTS.length];
}

PF.roster = {
  CHARS, ARCHETYPES, BASE_FD, FD_LIMITS, INSULTS, GENERIC_INSULTS, WRONG_POOL,
  mkFd, validateChar, getRoster, getChar, getInsult,
  selectable() { return getRoster().filter(c => !c.boss); },
  boss() { return CHARS.find(c => c.boss); }
};
})();
