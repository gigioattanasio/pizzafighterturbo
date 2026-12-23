/* Pizza Fighter: Turbo Edition — character editor.
   Depends on PF.roster, PF.sprites, PF.storage (loaded before this file).
   All user-visible strings are in Italian. */
(function () {
'use strict';
const PF = window.PF = window.PF || {};
if (!PF.roster || !PF.sprites || !PF.storage) return; // shared modules missing: bail out

const $ = id => document.getElementById(id);
const esc = s => String(s == null ? '' : s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;');

/* ---------------------------------------------------------------- constants */
const ANIM_LABELS = {
  idle: 'Fermo', walkF: 'Camminata avanti', walkB: 'Camminata indietro',
  dash: 'Scatto', backdash: 'Scatto indietro', jump: 'Salto', fall: 'Caduta',
  crouch: 'Accovacciato', atkSL: 'Attacco leggero (in piedi)', atkSM: 'Attacco medio (in piedi)',
  atkSH: 'Attacco pesante (in piedi)', atkCL: 'Attacco leggero (basso)', atkCM: 'Attacco medio (basso)',
  atkCH: 'Attacco pesante (basso)', atkAL: 'Attacco leggero (aereo)', atkAM: 'Attacco medio (aereo)',
  atkAH: 'Attacco pesante (aereo)', grab: 'Presa', block: 'Parata', blockC: 'Parata bassa',
  parry: 'Parry', hitL: 'Colpito leggero', hitH: 'Colpito pesante', dizzy: 'Stordito',
  knockdown: 'Atterrato', ko: 'K.O.', win: 'Vittoria', taunt: 'Provocazione',
  special: 'Speciale', super: 'Super', intro: 'Ingresso'
};
const ANIM_KEYS = Object.keys(PF.sprites.ANIMS);
/* Maps attack animations to their frame-data entry (drives strike poses). */
const FD_ANIM = {
  atkSL: 'sL', atkSM: 'sM', atkSH: 'sH', atkCL: 'cL', atkCM: 'cM', atkCH: 'cH',
  atkAL: 'aL', atkAM: 'aM', atkAH: 'aH', grab: 'grab'
};
const FD_KEYS = ['sL', 'sM', 'sH', 'cL', 'cM', 'cH', 'aL', 'aM', 'aH', 'grab'];
const FD_LABELS = {
  sL: 'Leggero (in piedi)', sM: 'Medio (in piedi)', sH: 'Pesante (in piedi)',
  cL: 'Leggero (basso)', cM: 'Medio (basso)', cH: 'Pesante (basso)',
  aL: 'Leggero (aereo)', aM: 'Medio (aereo)', aH: 'Pesante (aereo)', grab: 'Presa'
};
const FD_PARAM_LABELS = { st: 'Startup', ac: 'Attivi', rc: 'Recupero', dmg: 'Danno' };
const HAIR_STYLES = ['stempiato', 'pelato', 'crespo', 'ciuffo', 'lunghi'];
const MOUSTACHES = { none: 'Niente', folti: 'Folti', sottili: 'Sottili', pizzetto: 'Pizzetto' };
const BEARDS = { none: 'Niente', corta: 'Corta', lunga: 'Lunga', pizzetto: 'Pizzetto' };
const HATS = { none: 'Niente', toque: 'Toque', coppola: 'Coppola', bandana: 'Bandana' };
const ACCESSORIES = { none: 'Niente', chain: 'Catena', watch: 'Orologio', glasses: 'Occhiali', tattoo: 'Tatuaggio' };
const SUPER_STYLES = { slam: 'Schianto', barrage: 'Raffica', rush: 'Assalto', trap: 'Trappola' };
const COLOR_FIELDS = [
  ['skin', 'Pelle'], ['shirt', 'Maglietta'], ['apron', 'Grembiule'],
  ['pants', 'Pantaloni'], ['shoes', 'Scarpe']
];
const TABS = [
  ['identita', 'Identità'], ['aspetto', 'Aspetto'], ['sprite', 'Sprite bitmap'],
  ['mosse', 'Mosse'], ['testi', 'Testi & Sfottò']
];

/* ---------------------------------------------------------------- state */
let customs = [];      // custom characters, in display order
let cur = null;        // working copy of the selected character
let readOnly = true;   // default characters are read-only
let tab = 'identita';
let rafId = null;

/* ---------------------------------------------------------------- helpers */
function cloneChar(c) {
  const x = JSON.parse(JSON.stringify(c));
  // strip runtime-only bitmap fields (img element, loaded flag)
  if (x.bitmaps) for (const a in x.bitmaps) {
    const b = x.bitmaps[a] || {};
    x.bitmaps[a] = { src: b.src, frames: b.frames || 1 };
  }
  return x;
}

function slugify(name) {
  let s = String(name || '').toLowerCase();
  try { s = s.normalize('NFD').replace(/[̀-ͯ]/g, ''); } catch (e) {}
  s = s.replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
  if (!s) s = 'custom';
  return s + '_' + Math.random().toString(36).slice(2, 6);
}

function allIds() {
  const ids = {};
  PF.roster.CHARS.forEach(c => ids[c.id] = 1);
  customs.forEach(c => ids[c.id] = 1);
  return ids;
}

function findChar(id) {
  return customs.find(c => c.id === id) || PF.roster.CHARS.find(c => c.id === id) || null;
}

function optsFrom(list, sel) {
  return list.map(v => `<option value="${esc(v)}"${v === sel ? ' selected' : ''}>${esc(v)}</option>`).join('');
}
function optsFromMap(map, sel) {
  return Object.keys(map).map(v =>
    `<option value="${esc(v)}"${v === sel ? ' selected' : ''}>${esc(map[v])}</option>`).join('');
}

function showMsg(text, isErr) {
  const p = $('msgPanel');
  if (!p) return;
  p.className = isErr ? 'err' : 'okk';
  p.textContent = text;
  if (isErr) p.scrollIntoView({ block: 'nearest' });
}
function clearMsg() {
  const p = $('msgPanel');
  if (p) { p.className = ''; p.textContent = ''; }
}

/* ---------------------------------------------------------------- new char */
function newChar() {
  const arch = PF.roster.ARCHETYPES[0];
  const params = {};
  arch.params.forEach(p => params[p.k] = p.def);
  const ids = allIds();
  let id = slugify('Nuovo Pizzaiuolo');
  while (ids[id]) id = slugify('Nuovo Pizzaiuolo');
  return {
    id, custom: true, boss: false,
    name: 'Nuovo Pizzaiuolo', short: 'NUOVO', title: "'O Sfidante",
    desc: 'Un nuovo pizzaiuolo entra in arena.',
    stats: { forza: 3, velocita: 3, impasto: 3, parlantina: 3 },
    look: {
      build: 0.5, skin: '#e0a878', hair: { style: 'ciuffo', color: '#3a2a1a' },
      moustache: 'none', beard: 'none', hat: { type: 'none', color: '#f4f0e6' },
      shirt: '#c23b2e', apron: '#f5efe0', pants: '#3a3630', shoes: '#1c1a18', accessory: 'none'
    },
    fd: PF.roster.mkFd(),
    special: { arch: arch.id, name: 'MOSSA SPECIALE', params },
    ex: { dmgMul: 1.5, note: '' },
    super: { name: 'SUPER FINALE', dmg: 300, hits: 5, style: 'slam', line: '' },
    ai: { aggro: 0.5, spam: 0.3, defense: 0.5, taunt: 0.3 },
    quotes: {
      intro: ['Pronto a impastare?'], win: ['Un’altra vittoria infornata!'],
      lose: ['Rifaccio l’impasto e torno.'], hit: ['Ahià!'],
      taunt: 'Vieni avanti, che il forno è caldo!'
    },
    insults: {}
  };
}

/* ---------------------------------------------------------------- selection */
function select(id) {
  const src = findChar(id);
  if (!src) return;
  cur = cloneChar(src);
  if (!cur.insults) cur.insults = {};
  if (!cur.bitmaps) cur.bitmaps = {};
  readOnly = !cur.custom;
  clearMsg();
  renderAll();
}

function applyReadOnly() {
  ['saveBtn', 'delBtn'].forEach(i => { const b = $(i); if (b) b.disabled = readOnly; });
  const badge = $('roBadge');
  if (badge) badge.hidden = !readOnly;
  document.querySelectorAll('#content .panel input, #content .panel select, #content .panel textarea, #content .panel button')
    .forEach(el => { if (el.id !== 'animSel') el.disabled = readOnly; }); // preview selector stays usable
}

/* ---------------------------------------------------------------- char list */
function renderList() {
  const box = $('charList');
  if (!box) return;
  let html = '<h2>Predefiniti</h2>';
  PF.roster.CHARS.forEach(c => {
    html += `<div class="charitem${cur && cur.id === c.id ? ' sel' : ''}" data-id="${esc(c.id)}">
      <span class="nm">${esc(c.name)}</span>
      ${c.boss ? '<span class="tag boss">Boss</span>' : '<span class="tag">Base</span>'}</div>`;
  });
  html += '<h2>Personalizzati</h2>';
  customs.forEach((c, i) => {
    html += `<div class="charitem${cur && cur.id === c.id ? ' sel' : ''}" data-id="${esc(c.id)}">
      <span class="nm">${esc(c.name)}</span><span class="tag custom">Custom</span>
      <button type="button" class="mini" data-mv="-1" data-i="${i}" title="Sposta su">▲</button>
      <button type="button" class="mini" data-mv="1" data-i="${i}" title="Sposta giù">▼</button></div>`;
  });
  if (!customs.length) html += '<p class="hint">Nessun personaggio personalizzato.</p>';
  box.innerHTML = html;
  box.querySelectorAll('.charitem').forEach(el => {
    el.addEventListener('click', ev => {
      const mv = ev.target && ev.target.getAttribute && ev.target.getAttribute('data-mv');
      if (mv != null) return; // reorder buttons handle themselves
      select(el.getAttribute('data-id'));
    });
  });
  box.querySelectorAll('button[data-mv]').forEach(btn => {
    btn.addEventListener('click', ev => {
      ev.stopPropagation();
      const i = +btn.getAttribute('data-i'), d = +btn.getAttribute('data-mv');
      const j = i + d;
      if (j < 0 || j >= customs.length) return;
      const t = customs[i]; customs[i] = customs[j]; customs[j] = t;
      PF.storage.saveCustomChars(customs);
      renderList();
    });
  });
}

/* ---------------------------------------------------------------- tabs */
function renderTabs() {
  const nav = $('tabs');
  if (!nav) return;
  nav.innerHTML = TABS.map(([id, label]) =>
    `<button type="button" data-tab="${id}" class="${id === tab ? 'on' : ''}">${esc(label)}</button>`).join('');
  nav.querySelectorAll('button').forEach(b =>
    b.addEventListener('click', () => { tab = b.getAttribute('data-tab'); showTab(); }));
  showTab();
}
function showTab() {
  TABS.forEach(([id]) => {
    const p = $('panel' + id.charAt(0).toUpperCase() + id.slice(1));
    if (p) p.style.display = id === tab ? '' : 'none';
  });
  const nav = $('tabs');
  if (nav) nav.querySelectorAll('button').forEach(b =>
    b.classList.toggle('on', b.getAttribute('data-tab') === tab));
}

/* ---------------------------------------------------------------- panel: identità */
function renderIdentita() {
  const p = $('panelIdentita');
  if (!p || !cur) return;
  const st = cur.stats || {}; // imported chars may lack stats
  p.innerHTML = `<h3>Identità</h3>
    <div class="grid">
      <div class="field"><label>Nome</label>
        <input type="text" id="fName" maxlength="24" value="${esc(cur.name)}"></div>
      <div class="field"><label>Nome breve (selezione)</label>
        <input type="text" id="fShort" maxlength="12" value="${esc(cur.short || '')}"></div>
      <div class="field"><label>Titolo</label>
        <input type="text" id="fTitle" value="${esc(cur.title || '')}"></div>
      <div class="field"><label>ID</label>
        <input type="text" value="${esc(cur.id)}" disabled></div>
    </div>
    <div class="field"><label>Descrizione</label>
      <textarea id="fDesc" rows="3">${esc(cur.desc || '')}</textarea></div>
    <p class="hint">Statistiche: Forza ${st.forza} · Velocità ${st.velocita} · Impasto ${st.impasto} · Parlantina ${st.parlantina}</p>`;
  const bind = (id, fn) => { const el = $(id); if (el) el.addEventListener('input', () => fn(el.value)); };
  bind('fName', v => cur.name = v);
  bind('fShort', v => cur.short = v);
  bind('fTitle', v => cur.title = v);
  bind('fDesc', v => cur.desc = v);
}

/* ---------------------------------------------------------------- panel: aspetto */
function lookChanged() {
  try { PF.sprites.clearPortraitCache(); } catch (e) {}
  drawPortraits();
}

function renderAspetto() {
  const p = $('panelAspetto');
  if (!p || !cur) return;
  const L = cur.look;
  const animOpts = '<option value="__all">— Tutte in sequenza —</option>' +
    ANIM_KEYS.map(a => `<option value="${a}">${esc(ANIM_LABELS[a] || a)}</option>`).join('');
  p.innerHTML = `<h3>Aspetto & Anteprima</h3>
    <div class="prevwrap">
      <div>
        <canvas id="preview" width="240" height="320"></canvas>
        <div class="field" style="margin-top:8px"><label>Animazione in anteprima</label>
          <select id="animSel">${animOpts}</select></div>
        <div class="portraits">
          <figure><canvas id="portIdle" width="96" height="96"></canvas><figcaption>Normale</figcaption></figure>
          <figure><canvas id="portHurt" width="96" height="96"></canvas><figcaption>Colpito</figcaption></figure>
          <figure><canvas id="portKo" width="96" height="96"></canvas><figcaption>K.O.</figcaption></figure>
        </div>
      </div>
      <div style="flex:1;min-width:260px">
        <div class="field"><label>Corporatura: <span id="buildVal">${L.build.toFixed(2)}</span></label>
          <input type="range" id="fBuild" min="0.2" max="1" step="0.05" value="${L.build}"></div>
        <div class="grid">
          ${COLOR_FIELDS.map(([k, lab]) =>
            `<div class="field"><label>${lab}</label>
             <input type="color" data-col="${k}" value="${esc(L[k] || '#888888')}"></div>`).join('')}
          <div class="field"><label>Colore capelli</label>
            <input type="color" id="fHairCol" value="${esc((L.hair && L.hair.color) || '#333333')}"></div>
          <div class="field"><label>Colore cappello</label>
            <input type="color" id="fHatCol" value="${esc((L.hat && L.hat.color) || '#f4f0e6')}"></div>
          <div class="field"><label>Stile capelli</label>
            <select id="fHairStyle">${optsFrom(HAIR_STYLES, L.hair && L.hair.style)}</select></div>
          <div class="field"><label>Baffi</label>
            <select id="fMoustache">${optsFromMap(MOUSTACHES, L.moustache)}</select></div>
          <div class="field"><label>Barba</label>
            <select id="fBeard">${optsFromMap(BEARDS, L.beard)}</select></div>
          <div class="field"><label>Cappello</label>
            <select id="fHatType">${optsFromMap(HATS, L.hat && L.hat.type)}</select></div>
          <div class="field"><label>Accessorio</label>
            <select id="fAccessory">${optsFromMap(ACCESSORIES, L.accessory)}</select></div>
        </div>
      </div>
    </div>`;
  const bv = $('fBuild');
  if (bv) bv.addEventListener('input', () => {
    L.build = parseFloat(bv.value);
    const lbl = $('buildVal'); if (lbl) lbl.textContent = L.build.toFixed(2);
    lookChanged();
  });
  p.querySelectorAll('input[data-col]').forEach(el =>
    el.addEventListener('input', () => { L[el.getAttribute('data-col')] = el.value; lookChanged(); }));
  const bind = (id, fn) => { const el = $(id); if (el) el.addEventListener('input', () => { fn(el.value); lookChanged(); }); };
  bind('fHairCol', v => { L.hair = L.hair || {}; L.hair.color = v; });
  bind('fHatCol', v => { L.hat = L.hat || {}; L.hat.color = v; });
  bind('fHairStyle', v => { L.hair = L.hair || {}; L.hair.style = v; });
  bind('fMoustache', v => L.moustache = v);
  bind('fBeard', v => L.beard = v);
  bind('fHatType', v => { L.hat = L.hat || {}; L.hat.type = v; });
  bind('fAccessory', v => L.accessory = v);
  drawPortraits();
  startPreview();
}

function drawPortraits() {
  if (!cur) return;
  [['portIdle', 'idle'], ['portHurt', 'hurt'], ['portKo', 'ko']].forEach(([id, mood]) => {
    const cv = $(id);
    if (!cv) return;
    try {
      const ctx = cv.getContext('2d');
      ctx.clearRect(0, 0, 96, 96);
      ctx.drawImage(PF.sprites.portrait(cur, mood), 0, 0);
    } catch (e) {}
  });
}

/* ---------------------------------------------------------------- preview loop */
function stopPreview() { if (rafId != null) { cancelAnimationFrame(rafId); rafId = null; } }

function startPreview() {
  stopPreview();
  let tick = 0, seqIdx = 0, seqTick = 0;
  const step = () => {
    tick++;
    drawPreviewFrame(tick, seqIdx, seqTick, (ni, nt) => { seqIdx = ni; seqTick = nt; });
    seqTick++;
    rafId = requestAnimationFrame(step);
  };
  rafId = requestAnimationFrame(step);
}

function drawPreviewFrame(tick, seqIdx, seqTick, setSeq) {
  const cv = $('preview');
  if (!cv || !cur) return;
  const sel = $('animSel');
  const mode = sel ? sel.value : 'idle';
  let anim = mode, frame = 0;
  const A = PF.sprites.ANIMS;
  if (mode === '__all') { // play every animation in sequence
    anim = ANIM_KEYS[seqIdx % ANIM_KEYS.length];
    const len = (A[anim] ? A[anim].f : 30) + 20;
    frame = Math.min(seqTick, (A[anim] ? A[anim].f : 30) - 1);
    if (seqTick >= len) setSeq((seqIdx + 1) % ANIM_KEYS.length, -1);
  } else {
    if (!A[anim]) anim = 'idle';
    const period = A[anim].f + (A[anim].loop ? 0 : 20);
    const f = tick % period;
    frame = Math.min(f, A[anim].f - 1);
  }
  try {
    const ctx = cv.getContext('2d');
    const W = cv.width, H = cv.height;
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#0d0a07'; ctx.fillRect(0, 0, W, H);
    // floor
    ctx.strokeStyle = '#4a3524'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(0, H - 40); ctx.lineTo(W, H - 40); ctx.stroke();
    ctx.strokeStyle = 'rgba(74,53,36,.4)'; ctx.lineWidth = 1;
    for (let x = 0; x < W; x += 24) { ctx.beginPath(); ctx.moveTo(x, H - 40); ctx.lineTo(x - 10, H); ctx.stroke(); }
    PF.sprites.draw(ctx, cur, anim, frame, {
      x: W / 2, y: H - 40, fd: cur.fd && cur.fd[FD_ANIM[anim]], t: frame
    });
    ctx.fillStyle = '#f0b429'; ctx.font = '11px monospace';
    ctx.fillText(ANIM_LABELS[anim] || anim, 6, 14);
  } catch (e) {}
}

/* ---------------------------------------------------------------- panel: sprite bitmap */
function renderSprite() {
  const p = $('panelSprite');
  if (!p || !cur) return;
  cur.bitmaps = cur.bitmaps || {};
  p.innerHTML = `<h3>Sprite bitmap</h3>
    <p class="hint">Per ogni animazione puoi caricare un foglio PNG <b>orizzontale</b> (i frame uno affianco all’altro)
    e indicare quanti frame contiene. Le animazioni senza foglio usano lo sprite procedurale
    (e in gioco fanno da riserva, consigliato almeno <b>idle</b>).</p>
    <div id="bmRows"></div>`;
  const rows = $('bmRows');
  if (!rows) return;
  rows.innerHTML = ANIM_KEYS.map(a => {
    const bm = cur.bitmaps[a];
    return `<div class="insultrow" style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
      <span style="flex:0 0 200px">${esc(ANIM_LABELS[a] || a)}</span>
      <input type="file" accept="image/png" data-bm="${a}" style="flex:1;min-width:180px">
      <label class="hint" style="margin:0">Frame</label>
      <input type="number" min="1" max="64" value="${bm ? bm.frames || 1 : 4}" data-fr="${a}" style="width:60px">
      <span class="hint" data-st="${a}" style="margin:0">${bm ? '✔ caricato' : '—'}</span>
      <button type="button" class="mini danger" data-rm="${a}"${bm ? '' : ' disabled'}>Rimuovi</button>
    </div>`;
  }).join('');
  rows.querySelectorAll('input[data-bm]').forEach(inp =>
    inp.addEventListener('change', () => {
      const a = inp.getAttribute('data-bm');
      const file = inp.files && inp.files[0];
      if (!file) return;
      const rd = new FileReader();
      rd.onload = () => {
        const fr = rows.querySelector(`input[data-fr="${a}"]`);
        cur.bitmaps[a] = { src: String(rd.result), frames: Math.max(1, parseInt(fr && fr.value, 10) || 1) };
        const st = rows.querySelector(`span[data-st="${a}"]`);
        if (st) st.textContent = '✔ caricato';
        const rm = rows.querySelector(`button[data-rm="${a}"]`);
        if (rm) rm.disabled = readOnly;
      };
      rd.readAsDataURL(file);
    }));
  rows.querySelectorAll('input[data-fr]').forEach(inp =>
    inp.addEventListener('change', () => {
      const a = inp.getAttribute('data-fr');
      if (cur.bitmaps[a]) cur.bitmaps[a].frames = Math.max(1, parseInt(inp.value, 10) || 1);
    }));
  rows.querySelectorAll('button[data-rm]').forEach(btn =>
    btn.addEventListener('click', () => {
      const a = btn.getAttribute('data-rm');
      delete cur.bitmaps[a];
      btn.disabled = true;
      const st = rows.querySelector(`span[data-st="${a}"]`);
      if (st) st.textContent = '—';
      const fi = rows.querySelector(`input[data-bm="${a}"]`);
      if (fi) fi.value = '';
    }));
}

/* ---------------------------------------------------------------- panel: mosse */
function renderMosse() {
  const p = $('panelMosse');
  if (!p || !cur) return;
  const arches = PF.roster.ARCHETYPES;
  const arch = arches.find(a => a.id === (cur.special && cur.special.arch)) || arches[0];
  if (!cur.special) cur.special = { arch: arch.id, name: '', params: {} };
  if (!cur.special.params) cur.special.params = {};
  if (!cur.ex) cur.ex = { dmgMul: 1.5, note: '' };
  if (!cur.super) cur.super = { name: '', dmg: 300, hits: 5, style: 'slam', line: '' };

  const lim = PF.roster.FD_LIMITS;
  let fdRows = FD_KEYS.map(k => {
    const e = cur.fd[k] || {};
    const cell = prm => `<td><input type="number" data-fd="${k}.${prm}"
        min="${lim[prm][0]}" max="${lim[prm][1]}" step="1" value="${e[prm] != null ? e[prm] : ''}"></td>`;
    return `<tr><td>${esc(FD_LABELS[k])}</td>${cell('st')}${cell('ac')}${cell('rc')}${cell('dmg')}</tr>`;
  }).join('');

  p.innerHTML = `<h3>Mosse</h3>
    <div class="grid">
      <div>
        <div class="field"><label>Mossa speciale (archetipo)</label>
          <select id="fArch">${arches.map(a =>
            `<option value="${esc(a.id)}"${a.id === arch.id ? ' selected' : ''}>${esc(a.name)}</option>`).join('')}</select>
        </div>
        <p class="hint" id="archDesc">${esc(arch.desc)}</p>
        <div class="field"><label>Nome mossa speciale</label>
          <input type="text" id="fSpecName" value="${esc(cur.special.name || '')}"></div>
        <div id="archParams"></div>
        <div class="field"><label>Moltiplicatore danno EX (0.5–3)</label>
          <input type="number" id="fExMul" min="0.5" max="3" step="0.1" value="${cur.ex.dmgMul}"></div>
        <div class="field"><label>Nota EX</label>
          <input type="text" id="fExNote" value="${esc(cur.ex.note || '')}"></div>
      </div>
      <div>
        <div class="field"><label>Nome Super</label>
          <input type="text" id="fSuperName" value="${esc(cur.super.name || '')}"></div>
        <div class="grid">
          <div class="field"><label>Danno Super (100–500)</label>
            <input type="number" id="fSuperDmg" min="100" max="500" step="5" value="${cur.super.dmg}"></div>
          <div class="field"><label>Colpi Super</label>
            <input type="number" id="fSuperHits" min="1" max="20" step="1" value="${cur.super.hits}"></div>
        </div>
        <div class="field"><label>Stile Super</label>
          <select id="fSuperStyle">${optsFromMap(SUPER_STYLES, cur.super.style)}</select></div>
        <div class="field"><label>Grido di battaglia</label>
          <input type="text" id="fSuperLine" value="${esc(cur.super.line || '')}"></div>
      </div>
    </div>
    <h3 style="margin-top:14px">Frame data (colpi normali)</h3>
    <p class="hint">Limiti: startup ${lim.st[0]}–${lim.st[1]}, attivi ${lim.ac[0]}–${lim.ac[1]},
      recupero ${lim.rc[0]}–${lim.rc[1]}, danno ${lim.dmg[0]}–${lim.dmg[1]}. I valori fuori range vengono bloccati.</p>
    <table class="fd"><thead><tr><th>Mossa</th><th>${FD_PARAM_LABELS.st}</th><th>${FD_PARAM_LABELS.ac}</th>
      <th>${FD_PARAM_LABELS.rc}</th><th>${FD_PARAM_LABELS.dmg}</th></tr></thead>
      <tbody>${fdRows}</tbody></table>`;

  renderArchParams(arch);

  const bind = (id, fn, ev) => { const el = $(id); if (el) el.addEventListener(ev || 'input', () => fn(el)); };
  bind('fArch', el => {
    const na = arches.find(a => a.id === el.value) || arches[0];
    cur.special.arch = na.id;
    // re-seed params: keep values for shared keys, defaults otherwise
    const np = {};
    na.params.forEach(pr => {
      const old = cur.special.params[pr.k];
      np[pr.k] = (typeof old === 'number') ? Math.min(pr.max, Math.max(pr.min, old)) : pr.def;
    });
    cur.special.params = np;
    const d = $('archDesc'); if (d) d.textContent = na.desc;
    renderArchParams(na);
  }, 'change');
  bind('fSpecName', el => cur.special.name = el.value);
  bind('fExMul', el => cur.ex.dmgMul = clampNum(parseFloat(el.value), 0.5, 3, 1.5));
  bind('fExNote', el => cur.ex.note = el.value);
  bind('fSuperName', el => cur.super.name = el.value);
  bind('fSuperDmg', el => cur.super.dmg = clampNum(parseInt(el.value, 10), 100, 500, 300));
  bind('fSuperHits', el => cur.super.hits = clampNum(parseInt(el.value, 10), 1, 20, 5));
  bind('fSuperStyle', el => cur.super.style = el.value);
  bind('fSuperLine', el => cur.super.line = el.value);

  p.querySelectorAll('input[data-fd]').forEach(inp => {
    const [k, prm] = inp.getAttribute('data-fd').split('.');
    inp.addEventListener('input', () => {
      const v = parseInt(inp.value, 10);
      inp.classList.toggle('invalid',
        isNaN(v) || v < lim[prm][0] || v > lim[prm][1]);
    });
    inp.addEventListener('change', () => {
      const v = clampNum(parseInt(inp.value, 10), lim[prm][0], lim[prm][1], PF.roster.BASE_FD[k][prm]);
      inp.value = v;
      inp.classList.remove('invalid');
      if (!cur.fd[k]) cur.fd[k] = {};
      cur.fd[k][prm] = v;
    });
  });
}

function clampNum(v, min, max, def) {
  if (typeof v !== 'number' || isNaN(v)) return def;
  return Math.min(max, Math.max(min, v));
}

function renderArchParams(arch) {
  const box = $('archParams');
  if (!box || !cur) return;
  box.innerHTML = arch.params.map(pr => {
    const v = cur.special.params[pr.k] != null ? cur.special.params[pr.k] : pr.def;
    return `<div class="field"><label>${esc(pr.l)}: <span data-pv="${esc(pr.k)}">${v}</span></label>
      <input type="range" data-ap="${esc(pr.k)}" min="${pr.min}" max="${pr.max}" step="0.5" value="${v}"></div>`;
  }).join('');
  box.querySelectorAll('input[data-ap]').forEach(inp =>
    inp.addEventListener('input', () => {
      const k = inp.getAttribute('data-ap');
      const v = parseFloat(inp.value);
      cur.special.params[k] = v;
      const lbl = box.querySelector(`span[data-pv="${k}"]`);
      if (lbl) lbl.textContent = v;
    }));
}

/* ---------------------------------------------------------------- panel: testi */
function renderTesti() {
  const p = $('panelTesti');
  if (!p || !cur) return;
  if (!cur.quotes) cur.quotes = { intro: [], win: [], lose: [], hit: [], taunt: '' };
  if (!cur.insults) cur.insults = {};
  const q = cur.quotes;
  const ta = v => esc((Array.isArray(v) ? v : []).join('\n'));
  // sfottò targets: every other character in the full roster
  const targets = PF.roster.CHARS.concat(customs).filter(c => c.id !== cur.id);
  const insultRows = targets.map(t => {
    const e = cur.insults[t.id] || {};
    return `<div class="insultrow"><h4>Contro ${esc(t.name)}</h4>
      <div class="grid">
        <div class="field"><label>Sfottò</label>
          <input type="text" data-ins="${esc(t.id)}.i" value="${esc(e.i || '')}"></div>
        <div class="field"><label>Risposta vincente</label>
          <input type="text" data-ins="${esc(t.id)}.ok" value="${esc(e.ok || '')}"></div>
        <div class="field"><label>Risposta perdente 1</label>
          <input type="text" data-ins="${esc(t.id)}.n1" value="${esc(e.n1 || '')}"></div>
        <div class="field"><label>Risposta perdente 2</label>
          <input type="text" data-ins="${esc(t.id)}.n2" value="${esc(e.n2 || '')}"></div>
      </div></div>`;
  }).join('');

  p.innerHTML = `<h3>Testi</h3>
    <div class="grid">
      <div class="field"><label>Frasi di ingresso (una per riga)</label>
        <textarea id="qIntro" rows="3">${ta(q.intro)}</textarea></div>
      <div class="field"><label>Frasi di vittoria (una per riga)</label>
        <textarea id="qWin" rows="3">${ta(q.win)}</textarea></div>
      <div class="field"><label>Frasi di sconfitta (una per riga)</label>
        <textarea id="qLose" rows="3">${ta(q.lose)}</textarea></div>
      <div class="field"><label>Frasi quando colpito (una per riga)</label>
        <textarea id="qHit" rows="3">${ta(q.hit)}</textarea></div>
      <div class="field"><label>Provocazione (riga singola)</label>
        <input type="text" id="qTaunt" value="${esc(q.taunt || '')}"></div>
    </div>
    <h3 style="margin-top:14px">Matrice degli sfottò</h3>
    <p class="hint">Lascia vuoti i campi che non ti interessano: il gioco userà risposte generiche.</p>
    ${insultRows || '<p class="hint">Nessun altro personaggio nel roster.</p>'}`;

  const lines = v => v.split('\n').map(s => s.trim()).filter(Boolean);
  const bindQ = (id, fn) => { const el = $(id); if (el) el.addEventListener('input', () => fn(el.value)); };
  bindQ('qIntro', v => q.intro = lines(v));
  bindQ('qWin', v => q.win = lines(v));
  bindQ('qLose', v => q.lose = lines(v));
  bindQ('qHit', v => q.hit = lines(v));
  bindQ('qTaunt', v => q.taunt = v);
  p.querySelectorAll('input[data-ins]').forEach(inp =>
    inp.addEventListener('input', () => {
      const [tid, fld] = inp.getAttribute('data-ins').split('.');
      if (!cur.insults[tid]) cur.insults[tid] = { i: '', ok: '', n1: '', n2: '' };
      cur.insults[tid][fld] = inp.value;
      const e = cur.insults[tid];
      if (!e.i && !e.ok && !e.n1 && !e.n2) delete cur.insults[tid];
    }));
}

/* ---------------------------------------------------------------- render all */
function renderAll() {
  renderList();
  renderTabs();
  renderIdentita();
  renderAspetto(); // also restarts the preview loop
  renderSprite();
  renderMosse();
  renderTesti();
  showTab();
  applyReadOnly();
}

/* ---------------------------------------------------------------- actions */
function doSave() {
  if (!cur || readOnly) return;
  const errs = PF.roster.validateChar(cur);
  if (errs.length) {
    showMsg('Impossibile salvare:\n• ' + errs.join('\n• '), true);
    return;
  }
  const clean = cloneChar(cur); // strips bitmap runtime fields
  const i = customs.findIndex(c => c.id === clean.id);
  if (i >= 0) customs[i] = clean; else customs.push(clean);
  PF.storage.saveCustomChars(customs);
  cur = cloneChar(clean);
  renderList();
  showMsg('Personaggio salvato: ' + clean.name, false);
}

function doDuplicate() {
  if (!cur) return;
  const src = findChar(cur.id); // duplicate the last saved version
  if (!src) return;
  const copy = cloneChar(src);
  const ids = allIds();
  let id = slugify(copy.name || 'copia');
  while (ids[id]) id = slugify(copy.name || 'copia');
  copy.id = id;
  copy.custom = true;
  copy.boss = false;
  copy.name = String(copy.name || 'Copia').slice(0, 20) + ' (2)';
  customs.push(copy);
  PF.storage.saveCustomChars(customs);
  select(copy.id);
  showMsg('Duplicato: ' + copy.name + ' (ora modificabile)', false);
}

function doDelete() {
  if (!cur || readOnly) return;
  if (!window.confirm('Eliminare definitivamente "' + cur.name + '"?')) return;
  customs = customs.filter(c => c.id !== cur.id);
  PF.storage.saveCustomChars(customs);
  const first = customs[0] || PF.roster.CHARS[0];
  select(first ? first.id : null);
}

function doImport(file) {
  const rd = new FileReader();
  rd.onload = () => {
    const res = PF.storage.importJSON(String(rd.result));
    customs = PF.storage.loadCustomChars() || [];
    renderList();
    let msg = res.ok ? `Importazione completata: ${res.added} personaggi aggiunti/aggiornati.` : 'Nessun personaggio importato.';
    if (res.errors && res.errors.length) msg += '\nErrori:\n• ' + res.errors.join('\n• ');
    showMsg(msg, !!(res.errors && res.errors.length));
    if (cur) select(cur.id);
  };
  rd.readAsText(file);
}

/* ---------------------------------------------------------------- init */
function init() {
  if (!$('charList') || !$('content')) return;
  customs = PF.storage.loadCustomChars() || [];

  const nb = $('newCharBtn');
  if (nb) nb.addEventListener('click', () => {
    const c = newChar();
    customs.push(c);
    PF.storage.saveCustomChars(customs);
    select(c.id);
  });
  const sb = $('saveBtn'); if (sb) sb.addEventListener('click', doSave);
  const db = $('dupBtn'); if (db) db.addEventListener('click', doDuplicate);
  const rb = $('delBtn'); if (rb) rb.addEventListener('click', doDelete);
  const ex = $('exportBtn'); if (ex) ex.addEventListener('click', () => PF.storage.exportJSON());
  const ib = $('importBtn'), ifile = $('importFile');
  if (ib && ifile) {
    ib.addEventListener('click', () => ifile.click());
    ifile.addEventListener('change', () => {
      const f = ifile.files && ifile.files[0];
      if (f) doImport(f);
      ifile.value = '';
    });
  }
  window.addEventListener('beforeunload', stopPreview);

  const first = customs[0] || PF.roster.CHARS[0];
  if (first) select(first.id);
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
})();
