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
    id: 'porzione', name: 'Porzione', short: 'PORZIONE', title: "'O Popolano Generoso",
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
      intro: ["'A pizza è amore, e io te ne voglio dà' tanto!", "Guagliò, stasera si mangia... tu."],
      win: ["Chi magn' 'a pizza mia nun se scorda ma'.", "Proverbio: chi va cu' 'o pizzaiuolo, s'impasta."],
      lose: ["M'haje spezzato 'o cornicione... e 'o core."],
      hit: ["Ahià, 'o cornicione!", "Mannagg' 'a pala!"],
      taunt: "Vien' ccà, ca t'imparo 'a ricetta d''a vergogna!"
    }
  },
  {
    id: 'tramontoscuro', name: 'Tramontoscuro', short: 'TRAMONTOSCURO', title: "'O Patriarca d''o Portafoglio",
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
      intro: ["Faccio pizze dal 1938. Tu si' 'na distrazione.", "Siede, guagliò. Dura poco."],
      win: ["A 'e mie tempi si vinceva cu' 'a pazienza.", "Portafoglio chiuso. Pratica chiusa."],
      lose: ["Nel 1938 m'avevano detto ca sarebbe finita diversa."],
      hit: ["Ehm. Colpito.", "'O reumatismo, però..."],
      taunt: "Guagliò, 'o portafoglio mio tène cchiù forza d''e braccia tuoje."
    }
  },
  {
    id: 'capuozzo', name: 'Capuozzo', short: 'CAPUOZZO', title: "'O Influencer d''a Domenica",
    desc: "Sempre in diretta. Parla in hashtag. La telecamera aggiunge danno.",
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
      intro: ["Ragà, live speciale: 'nfamo 'nu pizzaiuolo. #epico", "Iscrivetevi, ca oggi volano pizze. #fight"],
      win: ["Like, iscrizione e campanella: la combo perfetta. #vinto", "Clipatelo e mandatelo a mammà. #ez"],
      lose: ["Ragà... nun clipate chesta parte. #sad"],
      hit: ["#ahi", "Nun toccà 'o telefono!"],
      taunt: "#facile #dovestai #pizzaiuolooccasionale"
    }
  },
  {
    id: 'martucciello', name: 'Martucciello', short: 'MARTUCCIELLO', title: "'O Scienziato dell'Impasto",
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
      intro: ["Chesta nun è 'na rissa: è 'nu esperimento controllato.", "Idratazione 90%. Aggressività 100%."],
      win: ["Risultato pubblicato: tu si' 'na variabile dipendente.", "Peer review: tutti d'accordo ca hai perso."],
      lose: ["Dati anomali... devo ripetere l'esperimento."],
      hit: ["Interessante. Fa male.", "Campione compromesso!"],
      taunt: "Te spiego 'a scienza d''o schiaffo: forza per massa, fratè."
    }
  },
  {
    id: 'pepe', name: 'Pepè', short: 'PEPÈ', title: "'O Kalòs",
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
      intro: ["'A mano sa già tutto. Tu ancora niente.", "Kalòs. Chesta è 'a parola ca stasera impari."],
      win: ["'O vento nun se ferma: se lascia guardà.", "Senza bilancia, senza pietà."],
      lose: ["Pure 'a luna, certe sere, se ne va."],
      hit: ["Hmm.", "'O vento porta..."],
      taunt: "Respira. È 'll'ultima cosa ca te riesce buona stasera."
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
    special: { arch: 'arc', name: 'PROVOLA VULCANICA', params: { dmg: 80, speed: 6, burn: 25 } },
    ex: { dmgMul: 1.5, note: 'Provola affumicata: brucia di più' },
    super: { name: 'ISCRIVETEVI AL CANALE', dmg: 300, hits: 5, style: 'slam', line: "ISCRIVETEVIIIII! E ATTIVATE 'A CAMPANELLA!" },
    ai: { aggro: 0.55, spam: 0.5, defense: 0.4, taunt: 0.7 },
    quotes: {
      intro: ["Bentornati sul canale! Ogge: comm' se vince 'nu torneo.", "Prima d''a ricetta: 'na lezione 'e rispetto."],
      win: ["Se 'o video t'è piaciuto: like. A iscritto nuovo: schiaffo nuovo.", "Tutorial completato. Tu si' 'o capitolo finale."],
      lose: ["Sto video... nun esce. Editiamo tutto."],
      hit: ["Stacco 'a ripresa!", "Chesto nun era 'nt'â scaletta!"],
      taunt: "Iscrivetevi, attivate 'a campanella, e preparate 'e condoglianze."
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
      intro: ["Eccellenza, 'sta pizza è pe' vuje. 'E mmazzate so' pe' isso.", "Cu' chi cumanna vaco sempe d'accordo. Cu' te, no."],
      win: ["Dedicata a chi cumanna. Dimane, a chi vene appriesso.", "'O merito è tutto d''o capo, s'intende."],
      lose: ["E mo chi ce 'o dice ô capo?"],
      hit: ["Io conosco gente importante!", "'A dedica! M'hê scassato 'a dedica!"],
      taunt: "'Na fotografia cu' 'o vincitore? Statte fermo, ca so' io."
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
      intro: ["'O furno mio l'aggio fravecato io, mattone pe' mattone.", "Stasera se fraveca. 'O muro si' tu."],
      win: ["Lavoro fernuto. 'E macerie levatelle tu.", "Fatto a regola d'arte."],
      lose: ["È caduta pure 'a mpalcatura..."],
      hit: ["'O casco! Addò sta 'o casco?", "Chesto nun steva 'int'ô preventivo!"],
      taunt: "Te faccio 'nu preventivo: tre diente, senza fattura."
    }
  },
  {
    id: 'cosmico', name: "'O Pizzaiuolo Cosmico", short: 'COSMICO', title: "'A Toque Infinita",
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
      intro: ["Aggio visto nascere 'e stelle. Tu si' 'na briciola.", "'O forno cosmico è caldo da millenni. Tu si' 'a cena."],
      win: ["Pure 'e galassie, quanno hanno fame, chiamano a me.", "'A tua sconfitta era scritta 'int'e costellazioni. Brutta calligrafia, ma chiara."],
      lose: ["Impossibile. Ricalcolo 'o cosmo."],
      hit: ["'Un granello 'e polvere.", "Mmm. Pepe."],
      taunt: "'E stelle fanno silenzio. Tu fai ridere."
    }
  }
];

/* ------------------------------------------------------------- sfottò matrix
   INSULTS[attackerId][targetId] = { i: insult, ok: winning comeback, n1/n2: losing answers }.
   Every character has a specific insult against every other character. */
const INSULTS = {
  porzione: {
    tramontoscuro: { i: "Tramontoscù, dal 1938 'a stessa pizza: 'a tien'ancora 'nghetta, nisciuno l'ha voluta!",
      ok: "E tu l'hai magnata tutta: ecco pecché si' 'na porzione sbagliata." },
    capuozzo: { i: "Capuò, leva 'o telefono: 'a pizza se fa cu' 'e mmane, nun cu' 'e filtri!",
      ok: "'E mmane mie fanno cchiù visualizzazioni d''a faccia toja, zì." },
    martucciello: { i: "Martucciè, 'a scienza è bella, ma 'a pizza se magna, nun se misura!",
      ok: "E tu t'haje magnato pure 'e spiegazioni: infatti nun t'è rimasto niente." },
    pepe: { i: "Pepè, tutto 'stu kalòs, ma 'a pizza toja nun sa 'e niente!",
      ok: "'O gusto è comm'â cultura, Porziò: ce ne vuole, e tu si' rimasto senza." },
    sustanco: { i: "Sustà, 'e tutorial toje durano cchiù d''a digestione d''a pizza!",
      ok: "Almeno 'a gente mia impara: a te t'hanno imparato solo a magnà." },
    cosmico: { i: "Cosmico mio, pure 'e stelle so' stanche 'e vedé 'e pizze toje!",
      ok: "'E stelle brillano da millenni: tu duri quanto 'na pizza a mezzanotte." },
    forgillo: { i: "Forgì, tu 'a pizza nun 'a 'nfuorne: 'a dediche!",
      ok: "E 'a toja nun 'a pozzo dedicà a nisciuno, Porziò: se pigliassero collera." },
    tigriello: { i: "Tigriè, 'a pizza toja è accussì tosta ca ce fravecano 'e palazze!",
      ok: "E 'a toja è accussì molla ca ce stuccano 'e mura." }
  },
  tramontoscuro: {
    porzione: { i: "Porziò, tu si' generoso pecché niente 'e tuojo vale niente.",
      ok: "E tu si' ricco solo 'e rimpianti, Tramontoscù: 'a pensione t'a pago io in schiaffi." },
    capuozzo: { i: "Guagliò, a 'e mie tempi 'a gente lavorava, nun faceva 'e dirette.",
      ok: "A 'e tempi tuoi 'a gente moriva 'e noia, Tramontoscù: ecco pecché te si' abituato." },
    martucciello: { i: "Cu' tutta 'sta ricerca, 'na pizza bona ancora nun l'hai fatta.",
      ok: "'A ricerca toja sta 'ncopp'ô calendario: ferma ô 1938." },
    pepe: { i: "Pepè mio, senza bilancia si' perso: comm'a 'nu figlio senza mammà.",
      ok: "'A bilancia serve a chi nun tène 'e mmane: tu tieni solo rimpianti." },
    sustanco: { i: "Sustà, iscriviti a 'na pizzeria vera, ca 'o tubo nun sfama.",
      ok: "'O tubo me paga, Tramontoscù: a te te paga sulo 'a nostalgia." },
    cosmico: { i: "Cosmico o no, quanno pass'io, pure 'e galassie fanno 'a fila.",
      ok: "'A fila pe' che? Pe' vedé 'nu fossile cu' 'o grembiule?" },
    forgillo: { i: "Aggio visto passà cchiù capi ca Natali: tu l'hê salutate a tutte quante.",
      ok: "E nisciuno 'e lloro s'è ricurdato 'e te, Tramontoscù." },
    tigriello: { i: "Guagliò, 'e mattune servono p''o furno, no p''o menù.",
      ok: "E 'e viecchie servono p''e cunsiglie, no p''e mmazzate: assettate." }
  },
  capuozzo: {
    porzione: { i: "Porziò, tu sei tipo #pizzaamore, ma 'o core tuojo è #precotto.",
      ok: "E tu sei virale comm'â varicella, Capuò. #contagioso #indesiderato" },
    tramontoscuro: { i: "#throwback: Tramontoscuro quanno era giovane. 'O video è in bianco e nero. Ed è 'a settimana scorsa.",
      ok: "E tu fai cchiù storie 'e 'na nonna: ma 'e toje nun 'e guarda nisciuno." },
    martucciello: { i: "Martucciello fa 'a pizza 90% idratazione. 'O resto è 100% noia. #ricerca",
      ok: "'A ricerca mia s'ha da capì: tu nun capisci manco 'e scontrini." },
    pepe: { i: "Pepè zen, Pepè kalòs. Pepè, 'o pubblico tuojo dorme. #sad",
      ok: "'O silenzio è eleganza, Capuozzo: 'o chiasso tuojo è solo miseria." },
    sustanco: { i: "Sustà, 'e tutorial toje li guardano solo 'e mamme... pe' addurmintà 'e figlie.",
      ok: "Almeno 'e mamme me guardano: a te nun te segue manco 'a toja." },
    cosmico: { i: "Ragà, live dal cosmo: 'na galassia intera e 'sto guaglione frigge ancora margherite. #cringe",
      ok: "'O cosmo t'ha risposto, Capuò: 'disiscriviti'." },
    forgillo: { i: "Forgì, tu tiene cchiù fotografie cu' 'e putiente ca clienti. #zerbino",
      ok: "E tu tiene cchiù filtri ca farina, Capuò." },
    tigriello: { i: "Tigriè, 'o mattone nun è 'nu contenuto. #cantiere",
      ok: "Viene cchiù vicino, ca te faccio vedé comme diventa virale." }
  },
  martucciello: {
    porzione: { i: "Porziò, 'o cornicione tuojo è tutta aria: esattamente comm'a te.",
      ok: "E tu si' tutto 'mpasto, Martucciè: crudo e appiccicoso." },
    tramontoscuro: { i: "Tramontoscuro, 'a portafoglio-pizza è chimica: carta vecchia e mozzarella 'e plastica.",
      ok: "E tu si' fisica, Martucciello: 'na massa inerte cu' 'o camice." },
    capuozzo: { i: "Capuò, 'a diretta toja tène 'na sola variabile: 'o disagio.",
      ok: "E tu tène 'na sola follower: 'a bilancia. T'ha messo like." },
    pepe: { i: "Pepè, senza controlli 'o tuo impasto è 'na superstizione.",
      ok: "E 'o tuojo è 'na preghiera: speri ca quaccheduno 'o magna." },
    sustanco: { i: "Sustà, 'e video toje durano 40 minuti: 'a scienza dice ca è tortura.",
      ok: "'A scienza dice pure ca t'havisse a essere estinto: eppure eccote." },
    cosmico: { i: "Cosmico, 'e pizze toje so' planetarie: fredde, gassose e senza vita.",
      ok: "E tu si' 'n'asteroide: giri, giri, e nun serve a niente." },
    forgillo: { i: "Forgì, aggio analizzato 'a pizza toja: farina, acqua e complimente.",
      ok: "E 'a toja: farina, acqua e sbadiglie." },
    tigriello: { i: "Tigriè, l'impasto tuojo tene 'a densità d''o cemento armato.",
      ok: "'O cemento regge. 'E teorie toje, no." }
  },
  pepe: {
    porzione: { i: "Porzione, 'a generosità toja è ammirevole: regali pizze ca nisciuno voleva.",
      ok: "E tu regali consigli, Pepè: stesso valore, stesso pubblico." },
    tramontoscuro: { i: "Tramontoscuro, 'o 1938 è passato. Tu si' rimasto.",
      ok: "E tu si' arrivato senza portà niente, Pepè: manco 'a bilancia." },
    capuozzo: { i: "Capuozzo, 'a luce d''o telefono nun è 'a luce d''o forno.",
      ok: "E 'a luce d''o forno tuojo è 'a batteria scarica, Pepè." },
    martucciello: { i: "Martucciello, 'a pizza è mano e core: tu tieni solo provette.",
      ok: "E tu tieni solo pose, Pepè: 'o forno t'aspetta." },
    sustanco: { i: "Sustà, chi sa fa', fa'. Chi nun sa fa', 'nsegna... 'ngopp'ô tubo.",
      ok: "E chi nun sa né fa' né 'nsegnà, filosofeggia, Pepè." },
    cosmico: { i: "Cosmico, 'a perfezione è silenzio: tu fai troppo rumore pe' 'e stelle.",
      ok: "E tu si' silenzio pecché nun t'ascolta nisciuno." },
    forgillo: { i: "Chi s'inchina sempe, 'o cielo nun 'o vede maje.",
      ok: "E chi guarda sempe 'o cielo, fa abbruscià 'a pizza." },
    tigriello: { i: "'A mano leggera fa 'a pizza. 'A mano pesante fa 'e danne.",
      ok: "'A mano mia ha fravecato 'o furno addò tu faje 'e ppose." }
  },
  sustanco: {
    porzione: { i: "Porziò, tutorial: 'Comm' se fa 'na pizza'. Passo uno: nun fa' comm'a Porzione.",
      ok: "Tutorial: 'Comm' se perde 'n'iscritto'. Passo uno: parla comm'a Sustà." },
    tramontoscuro: { i: "Tramontoscù, bentornati! Ogge restauriamo 'nu pizzaiuolo del 1938.",
      ok: "E domane restauriamo 'a carriera toja: ah no, chella è irrecuperabile." },
    capuozzo: { i: "Capuò, collaboriamo: tu porti 'e follower, io porto 'o talento. Ah, aspetta...",
      ok: "Collaboriamo sì: tu stai zitto, io faccio 'e visualizzazioni." },
    martucciello: { i: "Martucciè, 'o tuo impasto 90% è perfetto... pe' attaccà 'e manifesti.",
      ok: "E 'a voce toja è perfetta pe' stuccà 'e mura, Sustà." },
    pepe: { i: "Pepè, kalòs, zen: iscrivetevi, ca ogge smontiamo 'na leggenda.",
      ok: "'Na leggenda nun se smonta, Sustà: se guarda. Tu guarda e impara." },
    cosmico: { i: "Cosmico, tutorial: 'Comm' se sconfigge 'na divinità'. Passo uno: iscrizione.",
      ok: "Passo due: cancellazione. Grazie pe' aver partecipato." },
    forgillo: { i: "Ogge 'mparammo 'a pizza ruffiana. Primmo ingrediente: 'na raccomandazione.",
      ok: "Siconno ingrediente: leva 'o video tuojo, ca nun 'o guarda nisciuno." },
    tigriello: { i: "Tigriè, tutorial: comme se digerisce 'nu mattone. Parte una 'e quaranta.",
      ok: "Parte doje: comme se raccoglie 'nu maestro 'a terra." }
  },
  cosmico: {
    porzione: { i: "Mortale, 'o cornicione tuojo è 'nu puntino 'int'â via lattea d''o mio.",
      ok: "E tu si' 'nu puntino 'int'â fila d''a pizzeria mia, straniero." },
    tramontoscuro: { i: "Aggio visto nascere 'e stelle. Tu si' vecchio uguale.",
      ok: "E t'aggio visto cadere, stella: comm'a 'na pizza sottosopra." },
    capuozzo: { i: "'O cosmo intero è 'a diretta mia, guaglione: tu fai audience a Quarto.",
      ok: "E tu fai paura sulo a Marano, stella cadente." },
    martucciello: { i: "'A scienza toja è 'nu granello 'e farina 'int'â mano mia.",
      ok: "E 'a mano toja è 'nu granello 'e polvere 'int'â scopa mia." },
    pepe: { i: "Kalòs? Aggio inventato io 'a bellezza, mortale: tu si' 'na copia storta.",
      ok: "'A copia è sempe meglio d''o originale, vecchio cosmo." },
    sustanco: { i: "'O canale tuojo tène meno iscritti d''e lune 'e Marte.",
      ok: "E tu tène meno amici d''o spazio: che è vacante, apposta pe' te." },
    forgillo: { i: "Aggio visto cadé rre e imperature. Nisciuno teneva bisogno d''a dedica toja.",
      ok: "Ma tutte quante, primma 'e cadé, s''a so' magnata." },
    tigriello: { i: "Aggio fravecato l'universo senza 'nu mattone, mortale.",
      ok: "E se vede: sta chino 'e buche." }
  },
  forgillo: {
    porzione: { i: "Porziò, te vulevo fa' 'na dedica, ma 'ncopp'â pizza nun ce trase tutta 'sta vocca.",
      ok: "E tu 'a vocca 'a tiene sempe occupata, Forgì: a fa' complimente." },
    tramontoscuro: { i: "Tramontoscù, a te 'a pizza t''a dedico â memoria.",
      ok: "E io t''a torno arreto: nun tratto cu' 'e maggiordome." },
    capuozzo: { i: "Capuò, tu cirche 'e like, io cerco 'e ministre. Ognuno tene 'o livello suojo.",
      ok: "E 'o tuojo sta sotto 'e scarpe lloro. #tappetino" },
    martucciello: { i: "Martucciè, cu' tutta 'sta scienza, manco 'nu sottosegretario t'ha chiammato.",
      ok: "'E complimente nun lievitano, Forgì: s'abboffano e scoppiano." },
    pepe: { i: "Pepè, 'o silenzio tuojo è bello. Ma 'o putere vò sentì l'applauso.",
      ok: "'O viento passa 'ncopp'ê trone, Forgì. E tu passe cu' 'o viento." },
    sustanco: { i: "Sustà, tu tiene l'iscritte, io tengo l'invitate. A cena veneno 'e mieje.",
      ok: "E 'o cunto 'o portano sempe a te, Forgì." },
    tigriello: { i: "Tigriè, io porto 'e pizze a palazzo. Tu 'e palazze 'e puorte 'ncuollo.",
      ok: "E quanno 'o palazzo cade, Forgì, chiammano a me. No a te." },
    cosmico: { i: "Cosmico, t'aggio fatto 'na pizza: Viva l'Universo. Se putesse avé 'nu favore?",
      ok: "L'universo nun fa favure, mortale. E manco sconte." }
  },
  tigriello: {
    porzione: { i: "Porziò, 'o cornicione tuojo sta chino d'aria: ô primmo terremoto, cade.",
      ok: "E tu tiene 'e mattune 'ncapa, Tigriè: ô primmo penziero, crolle." },
    tramontoscuro: { i: "Tramontoscù, tu nun t'hê 'a restaurà: t'hê 'a demolì.",
      ok: "Ce hanno pruvato quatto generaziune, guagliò. Io sto ancora allerta." },
    capuozzo: { i: "Capuò, miette giù 'o telefono e piglia 'a cardarella.",
      ok: "'A cardarella pigliala tu: io piglio visualizzazioni. #muratore" },
    martucciello: { i: "Martucciè, cu' tutta chell'acqua nun faje 'na pizza: faje 'na perdita.",
      ok: "E tu cu' tutto chillu cemento nun faje 'na pizza: faje 'nu marciapiede." },
    pepe: { i: "Pepè, 'a pala toja gira assaje. A me 'a pala me serve pe' scavà.",
      ok: "Scava, Tigriè. 'Nfunno 'nfunno, truove 'o gusto." },
    sustanco: { i: "Sustà, quaranta minute 'e video: io dint'a quaranta minute aizo 'nu muro.",
      ok: "E io aizo 'nu pubblico. 'O muro tuojo nun mette manco 'nu like." },
    forgillo: { i: "Forgì, tu allisce a tutte quante. Passame 'a cazzuola, ca si' pratico.",
      ok: "Io alliscio 'e putiente, Tigriè: a te ce vò 'a carta vetrata." },
    cosmico: { i: "Cosmico, 'sti stelle stanno storte. Chi t'ha fatto 'o lavoro?",
      ok: "'E stelle stanno ferme 'a sempe. Si' tu ca staje pe' cadé." }
  }
};

/* Losing answers pool: two are attached to each entry at build time. */
const WRONG_POOL = [
  "Ehhhh... pur'a mamma toja.",
  "Nun è vero! ...Forse.",
  "Mo chiamo 'a polizia!",
  "Scusa, che haje ditto? Stavo a pensà 'a pizza.",
  "E tu... e tu tieni 'e scarpe brutte!",
  "Io almeno aggio 'o forno a legna!",
  "Piango accussì forte ca nun te sento.",
  "Ripeti, ca tenevo 'a mozzarella 'int'â recchia."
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
  { i: "'A pizza toja è accussì brutta ca 'o forno s'è fatto 'a croce!",
    ok: "E tu si' accussì lento ca 'a mozzarella toja fa 'a comunione!",
    n1: "Nun è vero! ...Quasi.", n2: "Mo chiamo mia zia." },
  { i: "T'hanno visto 'a faccia e 'o cornicione s'è ritirato.",
    ok: "'O cornicione mio s'è ritirato... 'int'â faccia toja!",
    n1: "Ehhh... bella mossa.", n2: "Io tenevo 'a febbre, però." },
  { i: "Cu' tutta 'sta fatica, meglio ca tornavi a fà 'e pizze fritte.",
    ok: "'A pizza fritta è arte: tu si' 'na cotoletta caduta 'nterra.",
    n1: "E tu si' antipatico!", n2: "Scusa, devo annà'." }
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
