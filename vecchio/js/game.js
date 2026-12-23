/* Pizza Fighter: Turbo Edition — game orchestration: scenes, match engine, HUD, modes. */
(function () {
'use strict';
const PF = window.PF = window.PF || {};
const W = 640, H = 360, GROUND = 300;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;

const G = {
  scene: 'title', t: 0, ctx: null, canvas: null,
  opts: null, menuIdx: 0,
  sel: { p1: 0, p2: 1, stage: 0, confirmed: [false, false], mode: 'torneo' },
  fight: null, bracket: null, sfotto: null, endInfo: null,
  survival: null, paused: false
};

const MODES = [
  { id: 'torneo', name: 'TORNEO', desc: "Scala tutto il roster e affronta 'O Pizzaiuolo Cosmico." },
  { id: 'versus', name: 'VERSUS 2P', desc: 'Due giocatori, una tastiera (o un gamepad a testa).' },
  { id: 'allenamento', name: 'ALLENAMENTO', desc: 'Hitbox visibili, frame data, dummy configurabile.' },
  { id: 'sopravvivenza', name: 'SOPRAVVIVENZA', desc: 'Quanti pizzaioli riesci a infornare di fila?' },
  { id: 'opzioni', name: 'OPZIONI', desc: 'Audio, filtro CRT, comandi, difficoltà.' }
];

/* ------------------------------------------------------------ text helper */
function text(ctx, s, x, y, size, col, align, outline) {
  ctx.font = `bold ${size}px "Courier New", monospace`;
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'middle';
  if (outline !== false) {
    ctx.fillStyle = '#1a1008';
    for (const [dx, dy] of [[-2, 0], [2, 0], [0, -2], [0, 2]]) { ctx.fillText(s, x + dx, y + dy); }
  }
  ctx.fillStyle = col || '#f5efe0';
  ctx.fillText(s, x, y);
}

function bar(ctx, x, y, w, h, pct, col, bg) {
  ctx.fillStyle = '#1a1008'; ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
  ctx.fillStyle = bg || '#3a2018'; ctx.fillRect(x, y, w, h);
  ctx.fillStyle = col; ctx.fillRect(x, y, w * clamp(pct, 0, 1), h);
  ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.fillRect(x, y, w * clamp(pct, 0, 1), h * 0.35);
}

/* ------------------------------------------------------------ scene switch */
function setScene(s) { G.scene = s; G.t = 0; PF.input.flush(); }

function anyConfirm() {
  const i1 = PF.input.get(0), i2 = PF.input.get(1);
  return PF.input.startPressed() || i1.pressed.L || i1.pressed.SP || i2.pressed.L || i2.pressed.SP;
}

/* Buffered UI press, consumed on read so one tap = one action. */
function pressedOnce(p, k) {
  if (PF.input.get(p).pressed[k]) { PF.input.consume(p, k); return true; }
  return false;
}

function menuNav(count, idx) {
  let d = 0;
  if (pressedOnce(0, 'u')) d = -1;
  if (pressedOnce(0, 'd')) d = 1;
  if (d) PF.audio.sfx('select');
  return (idx + d + count) % count;
}

/* ------------------------------------------------------------ TITLE */
function updTitle() {
  if (G.t === 1) PF.audio.playSong('title');
  if (G.t > 30 && anyConfirm()) { PF.audio.sfx('confirm'); setScene('menu'); }
}
function drawTitle(ctx) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#1a0e2a'); g.addColorStop(0.6, '#4a1a2a'); g.addColorStop(1, '#c8502a');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // sun-pizza
  const py = 210 + Math.sin(G.t * 0.02) * 4;
  ctx.fillStyle = '#e8b84a'; ctx.beginPath(); ctx.arc(320, py, 90, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#d4552e';
  for (let i = 0; i < 7; i++) { const a = i * 0.9 + 0.4; ctx.beginPath(); ctx.arc(320 + Math.cos(a) * 55, py + Math.sin(a) * 55, 14, 0, Math.PI * 2); ctx.fill(); }
  ctx.fillStyle = '#f5efe0';
  for (let i = 0; i < 5; i++) { const a = i * 1.3; ctx.beginPath(); ctx.arc(320 + Math.cos(a) * 40, py + Math.sin(a) * 40, 8, 0, Math.PI * 2); ctx.fill(); }
  // skyline silhouette
  ctx.fillStyle = '#180a14';
  for (let i = 0; i < 16; i++) { const bw = 30 + (i * 37) % 50, bh = 40 + (i * 53) % 80; ctx.fillRect(i * 42 - 10, H - bh, bw, bh); }
  ctx.beginPath(); ctx.moveTo(420, H); ctx.lineTo(500, 200); ctx.lineTo(580, H); ctx.closePath(); ctx.fill(); // Vesuvio
  const bounce = Math.abs(Math.sin(G.t * 0.05)) * 6;
  text(ctx, 'PIZZA FIGHTER', 320, 90 - bounce, 52, '#ffd76a', 'center');
  text(ctx, 'TURBO EDITION', 320, 132 - bounce, 26, '#ff8a4a', 'center');
  text(ctx, "'O TORNEO MONDIALE D''A PIZZA", 320, 168, 14, '#f5efe0', 'center');
  if (Math.floor(G.t / 30) % 2 === 0) text(ctx, 'PREMI INVIO O UN TASTO ATTACCO', 320, 320, 14, '#ffffff', 'center');
  text(ctx, 'editor personaggi: apri editor.html', 320, 344, 10, '#b8a89a', 'center');
}

/* ------------------------------------------------------------ MENU */
function updMenu() {
  G.menuIdx = menuNav(MODES.length, G.menuIdx);
  if (anyConfirm()) {
    PF.audio.sfx('confirm');
    const m = MODES[G.menuIdx].id;
    if (m === 'opzioni') setScene('options');
    else { G.sel.mode = m; G.sel.confirmed = [false, false]; setScene('select'); PF.audio.playSong('select'); }
  }
}
function drawMenu(ctx) {
  drawTitle(ctx);
  ctx.fillStyle = 'rgba(10,4,8,.72)'; ctx.fillRect(0, 0, W, H);
  text(ctx, 'MENU PRINCIPALE', 320, 60, 26, '#ffd76a', 'center');
  MODES.forEach((m, i) => {
    const y = 120 + i * 44, on = i === G.menuIdx;
    if (on) { ctx.fillStyle = 'rgba(255,215,106,.15)'; ctx.fillRect(140, y - 16, 360, 32); }
    text(ctx, (on ? '▶ ' : '  ') + m.name, 160, y, 20, on ? '#ffd76a' : '#b8a89a');
    if (on) text(ctx, m.desc, 320, y + 20, 10, '#d8c8b8', 'center');
  });
  text(ctx, 'W/S o ▲▼: scegli   INVIO/J: conferma   M: mute', 320, 345, 10, '#8a7a6a', 'center');
}

/* ------------------------------------------------------------ OPTIONS */
const OPT_ROWS = [
  { k: 'musicVol', l: 'Volume musica', type: 'vol' },
  { k: 'sfxVol', l: 'Volume effetti', type: 'vol' },
  { k: 'muted', l: 'Muto', type: 'bool' },
  { k: 'crt', l: 'Filtro CRT', type: 'bool' },
  { k: 'assist', l: "Comandi assistiti (1 tasto = speciale)", type: 'bool' },
  { k: 'difficulty', l: 'Difficoltà CPU (1-8)', type: 'int', min: 1, max: 8 }
];
let optIdx = 0;
function updOptions() {
  optIdx = menuNav(OPT_ROWS.length, optIdx);
  const row = OPT_ROWS[optIdx];
  let d = 0;
  if (pressedOnce(0, 'l')) d = -1;
  if (pressedOnce(0, 'r')) d = 1;
  if (d || (anyConfirm() && row.type === 'bool')) {
    const step = row.type === 'bool' ? 1 : d;
    if (row.type === 'vol') G.opts[row.k] = clamp(G.opts[row.k] + d * 0.1, 0, 1);
    else if (row.type === 'bool') G.opts[row.k] = !G.opts[row.k];
    else G.opts[row.k] = clamp(G.opts[row.k] + step, row.min, row.max);
    PF.storage.saveOpts(G.opts); applyOpts(); PF.audio.sfx('select');
  }
  if (pressedOnce(0, 'T')) setScene('menu'); // taunt key doubles as "back"
}
function applyOpts() {
  PF.audio.setMusicVol(G.opts.musicVol); PF.audio.setSfxVol(G.opts.sfxVol); PF.audio.setMuted(G.opts.muted);
  document.body.classList.toggle('crt', !!G.opts.crt);
}
function drawOptions(ctx) {
  ctx.fillStyle = '#140a12'; ctx.fillRect(0, 0, W, H);
  text(ctx, 'OPZIONI', 320, 46, 26, '#ffd76a', 'center');
  OPT_ROWS.forEach((r, i) => {
    const y = 100 + i * 40, on = i === optIdx;
    text(ctx, (on ? '▶ ' : '  ') + r.l, 120, y, 16, on ? '#ffd76a' : '#b8a89a');
    let v = '';
    if (r.type === 'vol') v = Math.round(G.opts[r.k] * 10) + '/10 ' + '█'.repeat(Math.round(G.opts[r.k] * 10));
    else if (r.type === 'bool') v = G.opts[r.k] ? 'ON' : 'OFF';
    else v = String(G.opts[r.k]);
    text(ctx, v, 520, y, 16, on ? '#ffffff' : '#8a7a6a', 'right');
  });
  text(ctx, '◀ ▶: modifica   I: torna al menu', 320, 345, 10, '#8a7a6a', 'center');
}

/* ------------------------------------------------------------ SELECT */
function selRoster() { return PF.roster.selectable(); }
function selCols() { return selRoster().length > 8 ? 6 : 4; }

function updSelect() {
  const roster = selRoster(), n = roster.length;
  const twoP = G.sel.mode === 'versus';
  for (let p = 0; p < (twoP ? 2 : 1); p++) {
    if (G.sel.confirmed[p]) continue;
    const key = p === 0 ? 'p1' : 'p2', cols = selCols();
    let d = 0;
    if (pressedOnce(p, 'l')) d = -1;
    if (pressedOnce(p, 'r')) d = 1;
    if (pressedOnce(p, 'u')) d = -cols;
    if (pressedOnce(p, 'd')) d = cols;
    if (d) { G.sel[key] = (G.sel[key] + d + n) % n; PF.audio.sfx('select'); }
    if (pressedOnce(p, 'L') || pressedOnce(p, 'SP') || PF.input.startPressed()) {
      G.sel.confirmed[p] = true; PF.audio.sfx('confirm');
    }
  }
  if (!twoP && G.sel.confirmed[0]) {
    // CPU picks someone else
    let c; do { c = Math.floor(Math.random() * n); } while (c === G.sel.p1);
    G.sel.p2 = c; G.sel.confirmed[1] = true;
  }
  if (G.sel.confirmed[0] && G.sel.confirmed[1]) {
    G.sel.stage = Math.floor(Math.random() * 8);
    const roster2 = selRoster();
    G.pending = { c1: roster2[G.sel.p1], c2: roster2[G.sel.p2], stageId: PF.stages[G.sel.stage % PF.stages.length].id, roundsToWin: 2, variant: 0 };
    if (G.sel.mode === 'torneo') {
      buildBracket();
      const opp = G.bracket.order[0];
      G.pending.c2 = opp;
      G.pending.roundsToWin = opp.boss ? 3 : 2;
      G.pending.stageId = opp.boss ? 'orbitale' : PF.stages[1 % PF.stages.length].id;
    }
    if (G.sel.mode === 'sopravvivenza') {
      G.survival = { score: 0, carryHp: PF.fightCore.HP_MAX };
      G.pending.roundsToWin = 1;
      G.pending.carryHp = G.survival.carryHp;
    }
    if (G.sel.mode === 'allenamento') startMatch();
    else startSfotto();
  }
}

function drawSelect(ctx) {
  const roster = selRoster();
  ctx.fillStyle = '#160b16'; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#221224'; for (let i = 0; i < 12; i++) ctx.fillRect(0, i * 32, W, 1);
  text(ctx, 'SCEGLI IL PIZZAIUOLO', 320, 26, 22, '#ffd76a', 'center');
  const twoP = G.sel.mode === 'versus';
  // grid (adaptive cell size when custom characters are added)
  const cols = selCols(), small = roster.length > 8;
  const cw = small ? 60 : 80, chh = small ? 68 : 88, gx0 = small ? 46 : 60, gapX = small ? 72 : 90, gapY = small ? 78 : 96;
  roster.forEach((c, i) => {
    const gx = gx0 + (i % cols) * gapX, gy = 52 + Math.floor(i / cols) * gapY;
    ctx.fillStyle = '#241418'; ctx.fillRect(gx, gy, cw, chh);
    ctx.drawImage(PF.sprites.portrait(c, 'idle'), gx + 4, gy + 4, cw - 8, cw - 8);
    text(ctx, c.short || c.name, gx + cw / 2, gy + chh - 6, small ? 7 : 9, '#d8c8b8', 'center');
    if (i === G.sel.p1) { ctx.strokeStyle = '#ffd76a'; ctx.lineWidth = 3; ctx.strokeRect(gx - 1, gy - 1, cw + 2, chh + 2); text(ctx, 'P1', gx + 8, gy + 8, 9, '#ffd76a', 'center'); }
    if (twoP && i === G.sel.p2) { ctx.strokeStyle = '#6ab8ff'; ctx.lineWidth = 3; ctx.strokeRect(gx + 1, gy + 1, cw - 2, chh - 2); text(ctx, 'P2', gx + cw - 8, gy + 8, 9, '#6ab8ff', 'center'); }
    if (!twoP && G.sel.confirmed[0] && i === G.sel.p2) { ctx.strokeStyle = '#c23b2e'; ctx.lineWidth = 3; ctx.strokeRect(gx + 1, gy + 1, cw - 2, chh - 2); text(ctx, 'CPU', gx + cw - 10, gy + 8, 8, '#c23b2e', 'center'); }
  });
  // big preview panels
  for (const p of [0, 1]) {
    const c = roster[p === 0 ? G.sel.p1 : G.sel.p2];
    const x0 = p === 0 ? 440 : 560, flip = p === 1;
    if (!c) continue;
    ctx.save();
    if (flip) { ctx.translate(x0 + 30, 0); ctx.scale(-1, 1); ctx.translate(-(x0 + 30), 0); }
    PF.sprites.draw(ctx, c, 'idle', G.t % PF.sprites.ANIMS.idle.f, { x: x0 + 30, y: 250, t: G.t });
    ctx.restore();
    text(ctx, c.name, x0 + 30, 270, 11, p === 0 ? '#ffd76a' : '#6ab8ff', 'center');
    text(ctx, c.title, x0 + 30, 284, 8, '#b8a89a', 'center');
    // scherzose stats
    const st = c.stats || {};
    ['forza', 'velocita', 'impasto', 'parlantina'].forEach((k, i) => {
      const yy = 296 + i * 12;
      text(ctx, k.toUpperCase(), x0 - 8, yy, 7, '#8a7a6a');
      for (let b = 0; b < 5; b++) {
        ctx.fillStyle = b < (st[k] || 3) ? (p === 0 ? '#ffd76a' : '#6ab8ff') : '#3a2a2a';
        ctx.fillRect(x0 + 34 + b * 7, yy - 3, 5, 6);
      }
    });
  }
  const msg = !G.sel.confirmed[0] ? 'P1: muovi e premi J per confermare'
    : twoP && !G.sel.confirmed[1] ? 'P2: muovi e premi , per confermare'
    : 'Pronti...';
  text(ctx, msg, 320, 344, 11, '#d8c8b8', 'center');
}

/* ------------------------------------------------------------ SFOTTÒ duel */
function startSfotto() {
  const a = G.pending.c1, d = G.pending.c2;
  const entry = PF.roster.getInsult(a.id, d.id);
  const answers = [
    { t: entry.ok, ok: true }, { t: entry.n1, ok: false }, { t: entry.n2, ok: false }
  ];
  // deterministic-ish shuffle
  for (let i = answers.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [answers[i], answers[j]] = [answers[j], answers[i]];
  }
  G.sfotto = {
    attacker: a, defender: d, insult: entry.i, answers,
    phase: 'insult', t: 0, pick: -1, timer: 60 * 12, meter: [0, 0],
    aiAnswerAt: 150 + Math.random() * 120
  };
  setScene('sfotto');
  PF.audio.playSong('sfotto');
}

function updSfotto() {
  const s = G.sfotto;
  s.t++;
  if (s.phase === 'insult') {
    if (s.t > 90 || (s.t > 20 && anyConfirm())) { s.phase = 'answers'; s.t = 0; }
    return;
  }
  if (s.phase === 'answers') {
    s.timer--;
    const cpuDefends = G.sel.mode !== 'versus';
    let pick = -1;
    if (cpuDefends) {
      // any key makes the CPU answer immediately (no dead air)
      if (s.t >= s.aiAnswerAt || (s.t > 30 && anyConfirm())) {
        const lvl = G.opts.difficulty;
        const correct = s.answers.findIndex(a => a.ok);
        pick = Math.random() < 0.2 + lvl * 0.08 ? correct : [0, 1, 2].filter(i => i !== correct)[Math.floor(Math.random() * 2)];
      }
    } else {
      if (pressedOnce(1, 'L')) pick = 0; else if (pressedOnce(1, 'M')) pick = 1; else if (pressedOnce(1, 'H')) pick = 2;
    }
    // P1 can also steal the answer in versus? No: defender answers. Timeout = wrong.
    if (s.timer <= 0) pick = s.answers.findIndex(a => !a.ok);
    if (pick >= 0) {
      s.pick = pick; s.phase = 'result'; s.t = 0;
      const ok = s.answers[pick].ok;
      if (ok) { s.meter[1] = 30; PF.audio.sfx('crowd'); }
      else { s.meter[0] = 30; PF.audio.sfx('slap'); }
    }
    return;
  }
  if (s.phase === 'result' && (s.t > 100 || (s.t > 30 && anyConfirm()))) {
    startMatch();
  }
}

function typeText(ctx, s, x, y, maxW, chars, size, col) {
  // typewriter with crude word wrap
  const shown = s.slice(0, chars);
  const words = shown.split(' ');
  let line = '', yy = y;
  ctx.font = `bold ${size}px "Courier New", monospace`;
  for (const w of words) {
    if (ctx.measureText(line + w).width > maxW && line) { text(ctx, line, x, yy, size, col); line = ''; yy += size + 4; }
    line += (line ? ' ' : '') + w;
  }
  text(ctx, line, x, yy, size, col);
  return yy;
}

function drawSfotto(ctx) {
  const s = G.sfotto;
  ctx.fillStyle = '#120a14'; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#1c1020'; ctx.fillRect(0, 240, W, 120);
  text(ctx, 'DUELLO DI SFOTTÒ', 320, 24, 20, '#ffd76a', 'center');
  // portraits visual-novel style
  ctx.drawImage(PF.sprites.portrait(s.attacker, s.phase === 'result' && !s.answers[s.pick].ok ? 'happy' : 'idle'), 40, 60, 140, 140);
  ctx.save(); ctx.translate(600 - 140, 60); ctx.scale(-1, 1); ctx.translate(-(600 - 140), 0);
  ctx.drawImage(PF.sprites.portrait(s.defender, s.phase === 'result' && s.answers[s.pick] && s.answers[s.pick].ok ? 'happy' : s.phase === 'result' ? 'hurt' : 'idle'), 460, 60, 140, 140);
  ctx.restore();
  text(ctx, s.attacker.name, 110, 214, 11, '#ffd76a', 'center');
  text(ctx, s.defender.name, 530, 214, 11, '#6ab8ff', 'center');
  if (s.phase === 'insult') {
    typeText(ctx, '«' + s.insult + '»', 200, 90, 320, Math.floor(s.t * 1.2), 13, '#f5efe0');
    text(ctx, '...', 320, 200, 16, '#8a7a6a', 'center');
  } else if (s.phase === 'answers') {
    typeText(ctx, '«' + s.insult + '»', 200, 70, 340, 400, 11, '#b8a89a');
    const cpu = G.sel.mode !== 'versus';
    text(ctx, cpu ? 'La CPU risponde... (premi un tasto per affrettarla)' : 'P2, rispondi! ( , / . / ? )', 320, 232, 12, '#ffd76a', 'center');
    s.answers.forEach((a, i) => {
      text(ctx, `${i + 1}. ${a.t}`, 60, 262 + i * 30, 11, '#f5efe0');
    });
    text(ctx, 'tempo: ' + Math.ceil(s.timer / 60), 560, 248, 10, '#c23b2e', 'center');
  } else {
    const ok = s.answers[s.pick].ok;
    typeText(ctx, '«' + s.answers[s.pick].t + '»', 200, 80, 340, Math.floor(s.t * 1.5), 12, ok ? '#8ae87a' : '#ff8a6a');
    if (s.t > 40) {
      text(ctx, ok ? 'RISPOSTA PERFETTA! La folla esulta!' : 'DISASTRO! La folla ride di te.', 320, 236, 14, ok ? '#8ae87a' : '#ff8a6a', 'center');
      text(ctx, (ok ? s.defender.name : s.attacker.name) + ' inizia con +10% di super!', 320, 258, 11, '#ffd76a', 'center');
    }
  }
}

/* ------------------------------------------------------------ VS screen */
function startVs() {
  setScene('vs');
  PF.audio.sfx('confirm');
}
function updVs() {
  if (G.t > 170 || (G.t > 60 && anyConfirm())) { setScene('fight'); startRound(); }
}
function drawVs(ctx) {
  const f = G.fight;
  const c1 = f.fighters[0].char, c2 = f.fighters[1].char;
  ctx.fillStyle = '#0e0810'; ctx.fillRect(0, 0, W, H);
  // diagonal split
  ctx.save();
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(W * 0.62, 0); ctx.lineTo(W * 0.38, H); ctx.lineTo(0, H); ctx.closePath(); ctx.clip();
  ctx.fillStyle = '#2a1418'; ctx.fillRect(0, 0, W, H);
  PF.sprites.draw(ctx, c1, 'intro', Math.min(G.t, 59), { x: 170, y: 310, t: G.t });
  ctx.restore();
  ctx.save();
  ctx.beginPath(); ctx.moveTo(W, 0); ctx.lineTo(W * 0.62, 0); ctx.lineTo(W * 0.38, H); ctx.lineTo(W, H); ctx.closePath(); ctx.clip();
  ctx.fillStyle = '#141a2a'; ctx.fillRect(0, 0, W, H);
  PF.sprites.draw(ctx, c2, 'intro', Math.min(G.t, 59), { x: 470, y: 310, flip: true, t: G.t });
  ctx.restore();
  ctx.strokeStyle = '#ffd76a'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(W * 0.62, 0); ctx.lineTo(W * 0.38, H); ctx.stroke();
  const slide = Math.min(1, G.t / 30);
  text(ctx, c1.name, 20 + (1 - slide) * -200, 40, 20, '#ffd76a');
  text(ctx, c1.title, 20 + (1 - slide) * -200, 62, 11, '#b8a89a');
  text(ctx, c2.name, 620 - (1 - slide) * -200, 300, 20, '#6ab8ff', 'right');
  text(ctx, c2.title, 620 - (1 - slide) * -200, 322, 11, '#b8a89a', 'right');
  if (G.t > 40) text(ctx, 'VS', 320, 175, 54, '#ff4a3a', 'center');
}

/* ============================================================ FIGHT ENGINE */
function mkFight(c1, c2, stageId, opts) {
  opts = opts || {};
  const F = PF.fightCore;
  const stage = PF.stages.byId(stageId) || PF.stages[0];
  const fight = {
    fighters: [new F.Fighter(c1, 0), new F.Fighter(c2, 1)],
    stage, stageState: {}, projectiles: [], flames: [], particles: [], texts: [],
    cam: { x: 320, zoom: 1 }, shakeT: 0, shakeMag: 0, timeScale: 1,
    phase: 'intro', phaseT: 0, round: 1, wins: [0, 0],
    roundsToWin: opts.roundsToWin || 2,
    timer: 99 * 60, frozen: true,
    combo: [0, 0], comboT: [0, 0], cine: null,
    ai: [null, null], mode: opts.mode || 'torneo',
    lagHp: [F.HP_MAX, F.HP_MAX],
    sfx(n) { PF.audio.sfx(n); },
    shake(m) { this.shakeMag = Math.max(this.shakeMag, m); this.shakeT = 14; },
    burst(x, y, n, col) {
      for (let i = 0; i < n; i++) this.particles.push({
        x, y, vx: (Math.random() - 0.5) * 6, vy: -Math.random() * 5 - 1,
        life: 24 + Math.random() * 20, col, size: 1.5 + Math.random() * 2.5, grav: 0.3
      });
    },
    floatText(s, x, y, col, size) { this.texts.push({ s, x, y, col, size: size || 12, life: 60 }); },
    onHit(att, def, dmg, info) {
      const w = info.weight;
      const hx = (att.x + def.x) / 2, hy = def.y - 70;
      this.sfx('hit' + (w + 1)); if (w >= 2) this.sfx('slap');
      this.burst(hx, hy, 6 + w * 5, w >= 2 ? '#ffd76a' : '#fff2c8');
      this.shake(2 + w * 2.5);
      const hs = 3 + w * 2; att.hitstop = Math.max(att.hitstop, hs); def.hitstop = Math.max(def.hitstop, hs + 1);
      this.stageState.impact = 1; this.stageState.impactX = hx;
      if (w >= 2) this.sfx('crowd');
      this.combo[att.side]++; this.comboT[att.side] = 100;
      att.stats.maxCombo = Math.max(att.stats.maxCombo, this.combo[att.side]);
      if (info.counter) this.floatText('COUNTER!', def.x, def.y - 140, '#ff8a3a', 16);
      this.floatText('-' + dmg, def.x, def.y - 120, '#ff6a5a', 11);
    },
    onBlock(def, att, chip) {
      this.sfx('block'); this.burst((att.x + def.x) / 2, def.y - 70, 3, '#8ab8d8');
      def.hitstop = Math.max(def.hitstop, 3); att.hitstop = Math.max(att.hitstop, 2);
      this.combo[att.side] = Math.max(1, this.combo[att.side]); this.comboT[att.side] = 60;
    },
    onParry(def, att) {
      this.sfx('parry'); this.floatText('PARRY!', def.x, def.y - 140, '#8ae8ff', 18);
      this.burst(def.x, def.y - 80, 12, '#c8f4ff');
      this.timeScale = 0.35; this._slowT = 14;
      att.hitstop = Math.max(att.hitstop, 10);
    },
    onDizzy(def) { this.sfx('dizzy'); this.floatText('GUARD CRUSH!', def.x, def.y - 150, '#ffd76a', 15); },
    onGrab(att, def, dmg) {
      this.sfx('grab'); this.sfx('slap'); this.shake(6);
      this.burst(def.x, def.y - 60, 14, '#f5efe0'); // flour cloud
      this.floatText('PRESA! -' + dmg, def.x, def.y - 130, '#f5efe0', 13);
      this.stageState.impact = 1; this.stageState.impactX = def.x;
    },
    onSuper(f) {
      this.cine = { t: 70, f };
      this.sfx('super');
      this.shake(4);
    },
    onTaunt(f) {
      this.floatText('SFOTTÒ +METER', f.x, f.y - 140, '#ffd76a', 12);
      this.sfx('crowd');
      f._tauntBubble = 90;
    }
  };
  stage.reset(fight.stageState);
  fight.stageState.variant = opts.variant || 0;
  return fight;
}

/* Start a match from the pending matchup (after sfottò, or directly). */
function startMatch() {
  const p = G.pending;
  const c1 = p.c1, c2 = p.c2;
  const isBoss = !!(c2.boss || c1.boss);
  const stageId = isBoss ? 'orbitale' : (p.stageId || PF.stages[0].id);
  const mode = G.sel.mode;
  G.fight = mkFight(c1, c2, stageId, {
    mode,
    roundsToWin: mode === 'allenamento' ? 999 : (p.roundsToWin || (isBoss ? 3 : 2)),
    variant: p.variant || 0
  });
  if (p.carryHp) G.fight._carryHp = p.carryHp;
  // sfottò meter bonus
  if (G.sfotto) { G.fight.fighters[0].meter = G.sfotto.meter[0] * 3.33; G.fight.fighters[1].meter = G.sfotto.meter[1] * 3.33; }
  if (mode !== 'versus') {
    const lvl = isBoss ? 9 : G.opts.difficulty;
    G.fight.ai[1] = new PF.ai.AI(G.fight.fighters[1], lvl, c2.ai);
  }
  startVs();
  PF.audio.playSong(isBoss ? 'boss' : stageId);
}

function startRound() {
  const f = G.fight, F = PF.fightCore;
  f.phase = 'intro'; f.phaseT = 0; f.frozen = true; f.timer = 99 * 60;
  f.projectiles.length = 0; f.flames.length = 0; f.particles.length = 0; f.texts.length = 0;
  f.combo = [0, 0]; f.comboT = [0, 0]; f.cine = null; f.timeScale = 1;
  f.stage.reset(f.stageState);
  f.stageState.variant = (f.stageState.variant + 1) % 3; // different time of day each round
  f.fighters.forEach((fg, i) => {
    fg.x = i === 0 ? 180 : 460; fg.y = F.GROUND; fg.vx = fg.vy = 0;
    fg.hp = F.HP_MAX; fg.guard = 100; fg.stun = 0;
    fg.facing = i === 0 ? 1 : -1;
    fg.enter('intro'); fg.hitstop = 0; fg.slowT = 0;
    fg.meter = Math.min(F.METER_MAX, fg.meter); // meter carries over
  });
  if (f._carryHp) f.fighters[0].hp = f._carryHp; // survival: HP carries between fights
  PF.audio.playSong(f.fighters[1].char.boss || f.fighters[0].char.boss ? 'boss' : f.stage.id);
  PF.audio.sting('round');
}

/* ---- per-player human input assembly (motions, dash double-tap) ---- */
const tapMem = [{ dir: 0, t: -99 }, { dir: 0, t: -99 }];
function humanInput(p, fighter) {
  const raw = PF.input.get(p);
  const inp = {
    held: raw.held, pressed: Object.assign({}, raw.pressed), grab: raw.grab,
    dirX: raw.dirX, dirY: raw.dirY, assist: !!G.opts.assist, qcf: false, qcf2: false, dd: false
  };
  PF.input.setFacing(p, fighter.facing);
  if (inp.pressed.L || inp.pressed.M || inp.pressed.H || inp.pressed.SP) {
    inp.qcf = PF.input.motion(p, 'qcf');
    inp.qcf2 = PF.input.motion(p, 'qcf2');
    inp.dd = PF.input.motion(p, 'dd');
    if (inp.qcf || inp.qcf2) PF.input.clearMotion(p);
  }
  // dash: double tap
  const dx = raw.dirX;
  if (dx !== 0 && tapMem[p].dir !== dx) {
    const now = fighter.tickN;
    if (tapMem[p].dir === 0 && now - tapMem[p].t < 14 && tapMem[p].lastDir === dx) {
      if (dx === fighter.facing) inp.pressed.dashF = 1; else inp.pressed.dashB = 1;
    }
    tapMem[p].lastDir = dx; tapMem[p].t = now; tapMem[p].dir = dx;
  } else if (dx === 0) tapMem[p].dir = 0;
  return inp;
}

const EMPTY_INP = { held: {}, pressed: {}, grab: false, dirX: 0, dirY: 0, assist: true, qcf: false, qcf2: false, dd: false };

/* ---- hit resolution ---- */
function overlap(a, b) { return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y; }

function activeWindow(f) {
  const atk = f.atk;
  if (!atk) return false;
  const d = atk.d;
  if (f.state === 'attack' || f.state === 'grab') return f.sf >= d.st && f.sf < d.st + d.ac;
  if (f.state === 'special') {
    const arch = f.char.special.arch, st = (f.char.special.params.st) || 10;
    if (arch === 'shockwave') return f.sf >= st && f.sf < st + 6;
    if (arch === 'rush') return f.sf > 5 && f.sf < 26;
    if (arch === 'uppercut') return f.sf >= 5 && f.sf < 20;
    return false;
  }
  if (f.state === 'super') return f.sf >= 20 && f.sf < 50;
  return false;
}

function resolveCombat(f) {
  const [a, b] = f.fighters;
  for (const pair of [[a, b], [b, a]]) {
    const att = pair[0], def = pair[1];
    if (!activeWindow(att) || def.state === 'ko') continue;
    const box = att.attackBox();
    if (!box || !overlap(box, def.hurtbox())) continue;
    const isMulti = att.state === 'super' || (att.state === 'special' && att.char.special.arch === 'rush');
    if (att.atk.hitDone && !isMulti) continue;
    if (isMulti) {
      const maxHits = att.state === 'super' ? (att.char.super.hits || 5) : ((att.char.special.params.hits) || 4);
      if (att.atk.hitCount >= maxHits) continue;
      if (att._nextHitT && att.tickN < att._nextHitT) continue;
    }
    let dmg, res;
    if (att.state === 'super') {
      dmg = Math.round(att.char.super.dmg / (att.char.super.hits || 5));
      res = def.receive({ key: 'super', d: att.atk.d, weight: 2, dmg, forceKd: att.atk.hitCount >= (att.char.super.hits || 5) - 1 }, att, f);
    } else if (att.state === 'special') {
      const pr = att.char.special.params, ex = att.atk.ex;
      const mul = ex ? (att.char.ex.dmgMul || 1.5) : 1;
      if (att.char.special.arch === 'rush') dmg = Math.round((pr.dmg || 28) * mul);
      else dmg = Math.round((pr.dmg || 90) * mul);
      res = def.receive({ key: 'special', d: att.atk.d, weight: 2, dmg }, att, f);
    } else if (att.state === 'grab') {
      res = def.receive({ key: 'grab', grab: 1, d: att.atk.d, weight: 2, dmg: att.atk.d.dmg }, att, f);
    } else {
      res = def.receive({ key: att.atk.key, d: att.atk.d, weight: att.atk.weight, dmg: att.atk.d.dmg }, att, f);
    }
    if (res === 'hit' || res === 'grabbed' || res === 'block') {
      if (isMulti) { att.atk.hitCount = (att.atk.hitCount || 0) + 1; att._nextHitT = att.tickN + 6; }
      else att.atk.hitDone = true;
    }
    if (res === 'parry' && !isMulti) att.atk.hitDone = true;
  }
  // projectiles
  for (const pr of f.projectiles) {
    if (pr.dead) continue;
    pr.update(f);
    const target = f.fighters[1 - pr.owner.side];
    if (pr.dead || target.state === 'ko') continue;
    const hb = target.hurtbox();
    if (pr.x + pr.r > hb.x && pr.x - pr.r < hb.x + hb.w && pr.y + pr.r > hb.y && pr.y - pr.r < hb.y + hb.h) {
      const res = target.receive({ key: 'proj', d: { dmg: pr.dmg }, weight: pr.kind === 'planet' ? 2 : 1, dmg: pr.dmg, slow: pr.slow, forceKd: pr.kind === 'planet' }, pr.owner, f);
      pr.dead = true;
      f.burst(pr.x, pr.y, 8, '#e8b84a');
    }
  }
  f.projectiles = f.projectiles.filter(p => !p.dead);
  // flames burn
  for (const fl of f.flames) {
    fl.life--;
    for (const fg of f.fighters) {
      if (fg === fl.owner || fg.state === 'ko' || !fg.grounded) continue;
      if (Math.abs(fg.x - fl.x) < 34 && fg.hp > 0) {
        fg.hp -= fl.dps / 60;
        if (f.phaseT % 30 === 0) f.floatText('BRUCIA!', fg.x, fg.y - 120, '#ff8a3a', 10);
        fg.flash = Math.max(fg.flash, 0.3);
      }
    }
  }
  f.flames = f.flames.filter(x => x.life > 0);
  // pushbox separation
  if (a.grounded && b.grounded && a.state !== 'grabbed' && b.state !== 'grabbed') {
    const minD = 34 * ((a.girth + b.girth) / 2);
    const dx = b.x - a.x;
    if (Math.abs(dx) < minD) {
      const push = (minD - Math.abs(dx)) / 2 * (dx >= 0 ? 1 : -1);
      a.x -= push; b.x += push;
    }
  }
}

/* ---- fight scene update ---- */
function updFight() {
  const f = G.fight;
  if (!f) { setScene('menu'); return; }
  const ts = f.timeScale;

  // training mode rules: infinite time, hp/meter refill, T to exit
  if (f.mode === 'allenamento') {
    f.timer = 99 * 60;
    f.fighters.forEach(fg => {
      if (fg.hp < 250) fg.hp = PF.fightCore.HP_MAX;
      fg.meter = Math.min(PF.fightCore.METER_MAX, fg.meter + 0.4);
    });
    if (PF.input.get(0).pressed.T && f.phase === 'fight') { setScene('menu'); PF.audio.playSong('title'); return; }
  }

  // global slow-mo timer (parry flash etc.)
  if (f._slowT > 0 && --f._slowT <= 0) f.timeScale = 1;

  if (f.phase === 'intro') {
    f.phaseT++;
    if (f.phaseT === 70) { PF.audio.sting('fight'); f.fighters.forEach(x => x.enter('idle')); }
    if (f.phaseT >= 90) { f.phase = 'fight'; f.phaseT = 0; f.frozen = false; }
    // idle update so poses animate
    f.fighters.forEach(fg => { fg.update(EMPTY_INP, f.fighters[1 - fg.side], f); });
    updCamera(f);
    return;
  }

  if (f.phase === 'fight') {
    f.phaseT++;
    f.timer -= ts;
    // inputs
    f.fighters.forEach((fg, i) => {
      let inp;
      if (fg.state === 'ko') inp = EMPTY_INP;
      else if (f.ai[i] && !(f.mode === 'allenamento' && training.dummy === 'fermo')) inp = f.ai[i].think(f.fighters[1 - i], f);
      else if (f.ai[i]) inp = trainingDummyInput(fg);
      else inp = humanInput(i, fg);
      const steps = ts < 1 ? (f.phaseT % Math.round(1 / ts) === 0 ? 1 : 0) : 1;
      for (let s = 0; s < steps; s++) fg.update(inp, f.fighters[1 - i], f);
    });
    const steps = ts < 1 ? (f.phaseT % Math.round(1 / ts) === 0 ? 1 : 0) : 1;
    for (let s = 0; s < steps; s++) resolveCombat(f);

    // combo timers
    for (let i = 0; i < 2; i++) {
      if (f.comboT[i] > 0 && --f.comboT[i] <= 0) f.combo[i] = 0;
      if (f.fighters[1 - i].canAct) f.combo[i] = 0;
    }
    // adaptive music: under 25% HP
    const low = f.fighters.some(fg => fg.hp > 0 && fg.hp < PF.fightCore.HP_MAX * 0.25);
    PF.audio.setIntensity(low && f.phase === 'fight');
    // super cinematic
    if (f.cine) {
      f.cine.t--;
      const other = f.fighters[1 - f.cine.f.side];
      if (f.cine.t > 20) other.hitstop = Math.max(other.hitstop, 2);
      if (f.cine.t <= 0) f.cine = null;
    }
    // KO check
    for (const fg of f.fighters) {
      if (fg.hp <= 0 && fg.state !== 'ko' && fg.state !== 'knockdown' && f.phase === 'fight') {
        fg.hp = 0; fg.enter('knockdown'); fg.vy = -7; fg.vx = -fg.facing * 5;
        f.phase = 'koSlow'; f.phaseT = 0; f.timeScale = 0.22;
        f.stageState.ko = true; f.stageState.koX = fg.x;
        PF.audio.sting('ko'); PF.audio.koBend(); f.shake(10);
        const winner = f.fighters[1 - fg.side];
        if (winner.hp >= PF.fightCore.HP_MAX) { f._perfect = true; PF.audio.sting('perfect'); }
      }
    }
    // time over
    if (f.timer <= 0 && f.phase === 'fight') {
      f.phase = 'koSlow'; f.phaseT = 0; f.timeScale = 0.4; f._timeUp = true;
      PF.audio.sting('timeup');
    }
  }

  if (f.phase === 'koSlow') {
    f.phaseT++;
    f.fighters.forEach(fg => {
      const steps = f.phaseT % 4 === 0 ? 1 : 0;
      for (let s = 0; s < steps; s++) fg.update(EMPTY_INP, f.fighters[1 - fg.side], f);
    });
    if (f.phaseT >= 110) {
      f.phase = 'roundEnd'; f.phaseT = 0; f.timeScale = 1;
      let winnerIdx;
      if (f._timeUp) {
        winnerIdx = f.fighters[0].hp === f.fighters[1].hp ? -1 : (f.fighters[0].hp > f.fighters[1].hp ? 0 : 1);
        f._timeUp = false;
      } else winnerIdx = f.fighters[0].hp > 0 ? 0 : 1;
      f._roundWinner = winnerIdx;
      if (winnerIdx >= 0) {
        f.wins[winnerIdx]++;
        const w = f.fighters[winnerIdx];
        if (w.hp > 0) w.enter('win');
        PF.audio.playSong('victory');
      }
    }
  }

  if (f.phase === 'roundEnd') {
    f.phaseT++;
    f.fighters.forEach(fg => fg.update(EMPTY_INP, f.fighters[1 - fg.side], f));
    if (f.phaseT >= 170) {
      const need = f.roundsToWin;
      if (f.wins[0] >= need || f.wins[1] >= need) {
        f.phase = 'matchEnd'; f.phaseT = 0;
        const wIdx = f.wins[0] >= need ? 0 : 1;
        f._matchWinner = wIdx;
      } else { f.round++; startRound(); }
    }
  }

  if (f.phase === 'matchEnd') {
    f.phaseT++;
    f.fighters.forEach(fg => fg.update(EMPTY_INP, f.fighters[1 - fg.side], f));
    if (f.phaseT === 60) {
      const w = f.fighters[f._matchWinner];
      w._winQuote = (w.char.quotes.win || ['...'])[Math.floor(Math.random() * (w.char.quotes.win || ['...']).length)];
      const l = f.fighters[1 - f._matchWinner];
      l._loseQuote = (l.char.quotes.lose || ['...'])[0];
    }
    if (f.phaseT > 340 || (f.phaseT > 120 && anyConfirm())) endMatch();
  }

  updCamera(f);
  updParticles(f);
}

function trainingDummyInput(fg) {
  const inp = PF.ai.mkInp();
  if (training.dummy === 'parata') inp.held[fg.facing > 0 ? 'l' : 'r'] = 1;
  if (training.dummy === 'parataBassa') { inp.held[fg.facing > 0 ? 'l' : 'r'] = 1; inp.held.d = 1; }
  if (training.dummy === 'salta') inp.held.u = 1;
  return inp;
}
const training = { dummy: 'cpu', hitbox: true, frameData: true };

function updCamera(f) {
  const [a, b] = f.fighters;
  const mid = clamp((a.x + b.x) / 2, 200, 440);
  const dist = Math.abs(a.x - b.x);
  const zoomT = clamp(1.32 - dist / 750, 1.0, 1.28);
  f.cam.x += (mid - f.cam.x) * 0.12;
  f.cam.zoom += (zoomT - f.cam.zoom) * 0.1;
  if (f.shakeT > 0) { f.shakeT--; if (f.shakeT <= 0) f.shakeMag = 0; }
}

function updParticles(f) {
  for (const p of f.particles) { p.x += p.vx; p.y += p.vy; p.vy += p.grav; p.life--; }
  f.particles = f.particles.filter(p => p.life > 0);
  for (const t of f.texts) { t.y -= 0.7; t.life--; }
  f.texts = f.texts.filter(t => t.life > 0);
  if (f.stageState.impact > 0) f.stageState.impact -= 0.03;
}

/* ---- fight scene draw ---- */
function drawFight(ctx) {
  const f = G.fight;
  if (!f) return;
  const desat = f.phase === 'koSlow';
  ctx.save();
  if (desat) { try { ctx.filter = 'saturate(25%) brightness(1.1)'; } catch (e) {} }
  // camera transform
  const shx = f.shakeMag ? (Math.random() - 0.5) * f.shakeMag : 0;
  const shy = f.shakeMag ? (Math.random() - 0.5) * f.shakeMag : 0;
  ctx.save();
  ctx.translate(W / 2 + shx, 330 + shy);
  ctx.scale(f.cam.zoom, f.cam.zoom);
  ctx.translate(-f.cam.x, -330);
  f.stageState.camX = f.cam.x;
  f.stage.draw(ctx, G.t / 60, f.stageState);
  // flames
  for (const fl of f.flames) {
    const h = 14 + Math.sin(G.t * 0.4 + fl.x) * 5;
    ctx.fillStyle = 'rgba(255,120,30,.85)';
    ctx.beginPath(); ctx.moveTo(fl.x - 26, GROUND); ctx.quadraticCurveTo(fl.x, GROUND - h * 2, fl.x + 26, GROUND); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,210,90,.8)';
    ctx.beginPath(); ctx.moveTo(fl.x - 14, GROUND); ctx.quadraticCurveTo(fl.x, GROUND - h, fl.x + 14, GROUND); ctx.closePath(); ctx.fill();
  }
  // shadows
  for (const fg of f.fighters) {
    const air = clamp(1 - (GROUND - fg.y) / 300, 0.3, 1);
    ctx.fillStyle = `rgba(0,0,0,${0.35 * air})`;
    ctx.beginPath(); ctx.ellipse(fg.x, GROUND + 2, 30 * air * fg.girth, 6 * air, 0, 0, Math.PI * 2); ctx.fill();
  }
  // fighters
  for (const fg of f.fighters) {
    const anim = fg.anim();
    const animDef = PF.sprites.ANIMS[anim] || PF.sprites.ANIMS.idle;
    const fr = animDef.loop ? fg.sf % animDef.f : Math.min(fg.sf, animDef.f - 1);
    PF.sprites.draw(ctx, fg.char, anim, fr, {
      x: fg.x, y: fg.y, flip: fg.facing < 0, t: G.t,
      fd: fg.atk && fg.state === 'attack' ? fg.atk.d : null,
      flash: fg.flash, dizzy: fg.state === 'dizzy',
      parryFlash: fg.state === 'parry' ? clamp(1 - fg.sf / 16, 0, 1) : 0,
      aura: fg.state === 'super' ? 'rgba(255,215,106,.5)' : (fg.meter >= 300 && fg.state === 'idle' ? 'rgba(106,184,255,.25)' : null)
    });
    // taunt speech bubble
    if (fg.state === 'taunt' || fg._tauntBubble > 0) {
      if (fg._tauntBubble > 0) fg._tauntBubble--;
      const q = fg.char.quotes.taunt || '...';
      ctx.save();
      ctx.font = 'bold 9px "Courier New", monospace';
      const tw = ctx.measureText(q).width + 12;
      ctx.fillStyle = '#f5efe0'; ctx.strokeStyle = '#241a12'; ctx.lineWidth = 2;
      const bx = clamp(fg.x - tw / 2, -60, 680 - tw), by = fg.y - 165;
      ctx.fillRect(bx, by, tw, 18); ctx.strokeRect(bx, by, tw, 18);
      ctx.beginPath(); ctx.moveTo(fg.x - 4, by + 18); ctx.lineTo(fg.x + 4, by + 18); ctx.lineTo(fg.x, by + 25); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#241a12'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(q, bx + tw / 2, by + 9);
      ctx.restore();
    }
    // training hitboxes
    if (f.mode === 'allenamento' && training.hitbox) {
      const hb = fg.hurtbox();
      ctx.strokeStyle = 'rgba(80,255,120,.8)'; ctx.lineWidth = 1;
      ctx.strokeRect(hb.x, hb.y, hb.w, hb.h);
      const ab = fg.attackBox();
      if (ab && activeWindow(fg)) { ctx.strokeStyle = 'rgba(255,60,60,.9)'; ctx.strokeRect(ab.x, ab.y, ab.w, ab.h); }
    }
  }
  // projectiles
  for (const pr of f.projectiles) {
    if (pr.kind === 'blob') {
      ctx.fillStyle = '#d8e8c8'; ctx.strokeStyle = '#241a12'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(pr.x, pr.y, pr.r * 1.3, pr.r, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.beginPath(); ctx.arc(pr.x - 3, pr.y - 3, pr.r * 0.4, 0, Math.PI * 2); ctx.fill();
    } else if (pr.kind === 'arc') {
      ctx.fillStyle = '#ff8a3a'; ctx.beginPath(); ctx.arc(pr.x, pr.y, pr.r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffd76a'; ctx.beginPath(); ctx.arc(pr.x, pr.y, pr.r * 0.6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#c85a2a'; ctx.fillRect(pr.x - 2, pr.y - pr.r - 4, 4, 5);
    } else {
      const r = pr.kind === 'planet' ? pr.r : pr.r * (pr.kind === 'proj_heavy' ? 1.2 : 0.8);
      PF.sprites.drawPizzetta(ctx, pr.x, pr.y, r, pr.spin);
      if (pr.kind === 'planet') {
        ctx.strokeStyle = '#b8a8e8'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.ellipse(pr.x, pr.y, r * 1.6, r * 0.5, -0.3, 0, Math.PI * 2); ctx.stroke();
      }
    }
  }
  // particles
  for (const p of f.particles) {
    ctx.globalAlpha = clamp(p.life / 20, 0, 1);
    ctx.fillStyle = p.col;
    ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
  }
  ctx.globalAlpha = 1;
  ctx.restore(); // camera
  if (desat) { try { ctx.filter = 'none'; } catch (e) {} }
  ctx.restore();

  drawHUD(ctx, f);
  drawOverlays(ctx, f);
}

/* ---- HUD ---- */
function drawHUD(ctx, f) {
  const HPMAX = PF.fightCore.HP_MAX;
  for (let i = 0; i < 2; i++) {
    const fg = f.fighters[i];
    const flip = i === 1;
    // delayed damage bar (white trail drains behind the real bar)
    f.lagHp[i] += (fg.hp - f.lagHp[i]) * 0.06;
    const wBar = 236;
    const pctLag = f.lagHp[i] / HPMAX, pct = fg.hp / HPMAX;
    // portrait (mood follows damage)
    const mood = fg.hp <= 0 ? 'ko' : fg.hp < HPMAX * 0.3 ? 'hurt' : 'idle';
    ctx.drawImage(PF.sprites.portrait(fg.char, mood), flip ? W - 60 : 10, 8, 46, 46);
    ctx.save();
    if (flip) { ctx.translate(W, 0); ctx.scale(-1, 1); }
    bar(ctx, 66, 14, wBar - 20, 14, pctLag, '#e8e0d0');      // lagging white bar
    bar(ctx, 66, 14, wBar - 20, 14, pct, pct > 0.3 ? '#d8402a' : '#ff8a3a');
    ctx.strokeStyle = '#1a1008'; ctx.lineWidth = 2; ctx.strokeRect(66, 14, wBar - 20, 14);
    // guard gauge
    bar(ctx, 66, 32, wBar - 20, 4, fg.guard / 100, fg.guard < 35 ? '#ff4a3a' : '#6ab8ff');
    ctx.restore();
    text(ctx, fg.char.name, flip ? W - 66 : 70, 46, 10, '#f5efe0', flip ? 'right' : 'left');
    // round pips
    for (let r = 0; r < f.roundsToWin; r++) {
      ctx.fillStyle = r < f.wins[i] ? '#ffd76a' : '#3a2a2a';
      const px = flip ? W - 80 - r * 14 : 76 + r * 14;
      ctx.beginPath(); ctx.arc(px, 58, 5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#1a1008'; ctx.stroke();
    }
    // super meter (3 notches)
    const mx = flip ? W - 250 : 14, my = H - 26;
    for (let nch = 0; nch < 3; nch++) {
      const seg = clamp((fg.meter - nch * 100) / 100, 0, 1);
      const sx = flip ? mx + (2 - nch) * 79 : mx + nch * 79;
      bar(ctx, sx, my, 74, 12, seg, fg.meter >= 300 ? '#ffd76a' : '#4a8ac8');
      ctx.strokeStyle = '#1a1008'; ctx.strokeRect(sx, my, 74, 12);
    }
    if (fg.meter >= 300 && Math.floor(G.t / 14) % 2 === 0)
      text(ctx, 'SUPER PRONTA!', flip ? W - 130 : 130, my - 10, 10, '#ffd76a', 'center');
    // combo
    if (f.combo[i] >= 2) text(ctx, f.combo[i] + ' HITS!', flip ? W - 90 : 90, 90, 18, '#ff8a3a', 'center');
  }
  // timer
  const secs = Math.max(0, Math.ceil(f.timer / 60));
  ctx.fillStyle = '#1a1008'; ctx.fillRect(W / 2 - 26, 8, 52, 34);
  text(ctx, String(secs).padStart(2, '0'), W / 2, 26, 24, secs <= 10 ? '#ff4a3a' : '#f5efe0', 'center');
  if (secs <= 5 && f.phase === 'fight' && f.phaseT % 60 === 0) PF.audio.sfx('count');
  // training panel
  if (f.mode === 'allenamento') {
    ctx.fillStyle = 'rgba(10,6,10,.8)'; ctx.fillRect(4, 60, 150, 96);
    const a = f.fighters[0];
    text(ctx, 'ALLENAMENTO', 12, 70, 10, '#ffd76a');
    text(ctx, '1: dummy ' + training.dummy, 12, 84, 9, '#d8c8b8');
    text(ctx, '2: hitbox ' + (training.hitbox ? 'ON' : 'OFF'), 12, 96, 9, '#d8c8b8');
    text(ctx, '3: reset posizioni', 12, 108, 9, '#d8c8b8');
    text(ctx, 'I: esci', 12, 120, 9, '#d8c8b8');
    if (a.atk && a.state === 'attack') {
      const d = a.atk.d;
      text(ctx, `${a.atk.key}: st${d.st} ac${d.ac} rc${d.rc}`, 12, 136, 9, '#8ae8ff');
      text(ctx, `dmg ${d.dmg} blocco ${d.adv >= 0 ? '+' : ''}${d.adv}`, 12, 148, 9, '#8ae8ff');
    }
  }
}

/* ---- overlays: round announcements, KO, super cinematic ---- */
function drawOverlays(ctx, f) {
  if (f.phase === 'intro') {
    const t = f.phaseT;
    if (t < 65) {
      const s = Math.min(1, t / 10) * (t > 55 ? (65 - t) / 10 : 1);
      ctx.save(); ctx.globalAlpha = s;
      text(ctx, 'ROUND ' + f.round, W / 2, H / 2 - 20, 40, '#ffd76a', 'center');
      ctx.restore();
    } else {
      ctx.save(); ctx.globalAlpha = clamp((90 - t) / 12, 0, 1);
      text(ctx, 'FIGHT!', W / 2, H / 2 - 20, 44, '#ff4a3a', 'center');
      ctx.restore();
    }
  }
  if (f.phase === 'koSlow') {
    const t = f.phaseT, s = t < 10 ? t / 10 : 1;
    ctx.save(); ctx.globalAlpha = s;
    text(ctx, f._timeUp ? 'TEMPO SCADUTO' : 'K.O.!', W / 2, H / 2 - 30, 56, '#ff2a1a', 'center');
    ctx.restore();
    if (f._perfect && t > 30) { text(ctx, 'PERFECT!', W / 2, H / 2 + 30, 26, '#ffd76a', 'center'); f._perfectShown = true; }
  }
  if (f.phase === 'roundEnd') {
    const w = f._roundWinner;
    if (w >= 0) text(ctx, f.fighters[w].char.short + ' VINCE IL ROUND', W / 2, 90, 18, '#ffd76a', 'center');
    else text(ctx, 'PAREGGIO!', W / 2, 90, 18, '#ffd76a', 'center');
  }
  if (f.phase === 'matchEnd') {
    ctx.fillStyle = 'rgba(8,4,8,.82)'; ctx.fillRect(0, 0, W, H);
    const w = f.fighters[f._matchWinner], l = f.fighters[1 - f._matchWinner];
    ctx.drawImage(PF.sprites.portrait(w.char, 'happy'), 250, 50, 140, 140);
    text(ctx, w.char.name + ' VINCE!', W / 2, 210, 24, '#ffd76a', 'center');
    if (w._winQuote) typeText(ctx, '«' + w._winQuote + '»', 140, 240, 360, 400, 12, '#f5efe0');
    if (l._loseQuote && f.phaseT > 90) typeText(ctx, '«' + l._loseQuote + '»', 160, 290, 320, 400, 10, '#8a7a6a');
    if (f.phaseT > 120 && Math.floor(f.phaseT / 30) % 2 === 0) text(ctx, 'premi un tasto...', W / 2, 336, 10, '#b8a89a', 'center');
  }
  // super cinematic overlay
  if (f.cine) {
    const c = f.cine, fg = c.f, t = 70 - c.t;
    ctx.fillStyle = `rgba(0,0,0,${clamp(t / 10, 0, 0.75)})`;
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, W, 60); ctx.fillRect(0, H - 60, W, 60);
    if (t > 8) {
      const sup = fg.char.super;
      text(ctx, sup.name, W / 2, 90, 30, '#ffd76a', 'center');
      if (t > 20) text(ctx, '«' + (sup.line || '') + '»', W / 2, 300, 14, '#f5efe0', 'center');
    }
  }
}

/* ---- end of match: route by mode ---- */
function endMatch() {
  const f = G.fight, playerWon = f._matchWinner === 0;
  PF.audio.setIntensity(false);
  if (f.mode === 'torneo') {
    const br = G.bracket;
    br.results.push({ opp: br.order[br.idx].name, won: playerWon });
    if (!playerWon) { G.endInfo = { kind: 'sconfitta', title: 'IL TORNEO FINISCE QUI', sub: "La marcia funebre dei pizzaioli suona per te." }; PF.audio.playSong('funeral'); setScene('ending'); return; }
    br.idx++;
    if (br.idx >= br.order.length) { G.endInfo = { kind: 'trionfo' }; PF.audio.playSong('victory'); setScene('ending'); return; }
    setScene('bracket');
  } else if (f.mode === 'versus') {
    setScene('select'); G.sel.confirmed = [false, false]; PF.audio.playSong('select');
  } else if (f.mode === 'sopravvivenza') {
    if (playerWon) {
      G.survival.score++;
      G.survival.carryHp = Math.min(PF.fightCore.HP_MAX, f.fighters[0].hp + 300);
      nextSurvivalFight();
    } else {
      G.endInfo = { kind: 'survival', score: G.survival.score };
      PF.audio.playSong('funeral'); setScene('ending');
    }
  } else setScene('menu');
}

/* ---- bracket (torneo) ---- */
function buildBracket() {
  const roster = selRoster();
  const player = roster[G.sel.p1];
  const others = roster.filter(c => c.id !== player.id);
  // shuffle
  for (let i = others.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1));[others[i], others[j]] = [others[j], others[i]]; }
  others.push(PF.roster.boss());
  G.bracket = { order: others, idx: 0, results: [] };
}
function updBracket() {
  if (G.t > 40 && anyConfirm()) {
    PF.audio.sfx('confirm');
    const player = selRoster()[G.sel.p1];
    const opp = G.bracket.order[G.bracket.idx];
    G.pending = {
      c1: player, c2: opp,
      stageId: opp.boss ? 'orbitale' : PF.stages[(G.bracket.idx * 3 + 1) % PF.stages.length].id,
      roundsToWin: opp.boss ? 3 : 2,
      variant: G.bracket.idx % 3
    };
    startSfotto();
  }
}
function drawBracket(ctx) {
  const br = G.bracket;
  ctx.fillStyle = '#120a14'; ctx.fillRect(0, 0, W, H);
  text(ctx, "TORNEO D'A PIZZA — CLASSIFICA", 320, 40, 22, '#ffd76a', 'center');
  const player = selRoster()[G.sel.p1];
  text(ctx, 'Il tuo cammino: ' + player.name, 320, 70, 12, '#f5efe0', 'center');
  br.order.forEach((opp, i) => {
    const y = 110 + i * 32;
    const done = br.results[i];
    const cur = i === br.idx;
    const mark = done ? (done.won ? '✓ VINTO' : '✗ PERSO') : cur ? '▶ PROSSIMO' : '···';
    const col = done ? (done.won ? '#8ae87a' : '#ff6a5a') : cur ? '#ffd76a' : '#8a7a6a';
    if (cur) { ctx.fillStyle = 'rgba(255,215,106,.12)'; ctx.fillRect(120, y - 12, 400, 24); }
    text(ctx, `Incontro ${i + 1}`, 140, y, 12, col);
    text(ctx, opp.name + (opp.boss ? "  ('O FINALE, 3 SU 5!)" : ''), 260, y, 12, opp.boss ? '#c8a8ff' : '#f5efe0');
    text(ctx, mark, 520, y, 12, col, 'right');
  });
  text(ctx, 'premi un tasto per combattere', 320, 336, 11, '#b8a89a', 'center');
}

/* ---- survival ---- */
function nextSurvivalFight() {
  const roster = selRoster();
  const player = roster[G.sel.p1];
  let opp;
  do { opp = roster[Math.floor(Math.random() * roster.length)]; } while (opp.id === player.id && roster.length > 1);
  G.pending = {
    c1: player, c2: opp,
    stageId: PF.stages[Math.floor(Math.random() * PF.stages.length)].id,
    roundsToWin: 1, variant: G.survival.score % 3,
    carryHp: G.survival.carryHp
  };
  G.sfotto = null;
  startMatch();
  // survival difficulty ramps up
  G.fight.ai[1] = new PF.ai.AI(G.fight.fighters[1], Math.min(8, 2 + G.survival.score), opp.ai);
}

/* ---- ending ---- */
function updEnding() {
  if (G.t > 200 && anyConfirm()) { setScene('menu'); PF.audio.playSong('title'); }
}
function drawEnding(ctx) {
  const e = G.endInfo || {};
  ctx.fillStyle = '#0c060e'; ctx.fillRect(0, 0, W, H);
  if (e.kind === 'trionfo') {
    text(ctx, 'CAMPIONE MONDIALE D\'A PIZZA!', 320, 100, 26, '#ffd76a', 'center');
    text(ctx, "Hai sconfitto 'O Pizzaiuolo Cosmico.", 320, 150, 14, '#f5efe0', 'center');
    typeText(ctx, "'O cosmo t'ha guardato e ha ditto: «Chesta pizza... è kalòs».", 140, 190, 360, Math.floor(G.t), 12, '#c8a8ff');
    if (G.t > 120) text(ctx, "'A pizza è amore. Semp'e cchiù forte.", 320, 260, 13, '#ff8a4a', 'center');
  } else if (e.kind === 'survival') {
    text(ctx, 'FINE DELLA SERIE', 320, 110, 26, '#ff6a5a', 'center');
    text(ctx, 'Pizzaioli infornati: ' + (e.score || 0), 320, 160, 18, '#ffd76a', 'center');
    text(ctx, e.score >= 8 ? "Quasi cosmico. Quasi." : "Riprova: 'o forno è ancora caldo.", 320, 200, 12, '#b8a89a', 'center');
  } else {
    text(ctx, e.title || 'SCONFITTA', 320, 110, 26, '#ff6a5a', 'center');
    text(ctx, e.sub || '', 320, 155, 13, '#b8a89a', 'center');
    text(ctx, "Marcia funebre... cu' 'o mandolino.", 320, 210, 12, '#8a7a6a', 'center');
  }
  if (G.t > 200 && Math.floor(G.t / 30) % 2 === 0) text(ctx, 'premi un tasto...', 320, 330, 11, '#b8a89a', 'center');
}

/* ============================================================ dispatch */
function update() {
  G.t++;
  PF.input.poll();
  switch (G.scene) {
    case 'title': updTitle(); break;
    case 'menu': updMenu(); break;
    case 'options': updOptions(); break;
    case 'select': updSelect(); break;
    case 'sfotto': updSfotto(); break;
    case 'vs': updVs(); break;
    case 'bracket': updBracket(); break;
    case 'fight': updFight(); break;
    case 'ending': updEnding(); break;
  }
  PF.input.tick();
}

function draw(ctx) {
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, W, H);
  switch (G.scene) {
    case 'title': drawTitle(ctx); break;
    case 'menu': drawMenu(ctx); break;
    case 'options': drawOptions(ctx); break;
    case 'select': drawSelect(ctx); break;
    case 'sfotto': drawSfotto(ctx); break;
    case 'vs': drawVs(ctx); break;
    case 'bracket': drawBracket(ctx); break;
    case 'fight': drawFight(ctx); break;
    case 'ending': drawEnding(ctx); break;
  }
}

function init() {
  G.opts = PF.storage.loadOpts();
  applyOpts();
  // training hotkeys (raw codes, not on the fighting layout)
  window.addEventListener('keydown', e => {
    if (G.scene !== 'fight' || !G.fight || G.fight.mode !== 'allenamento') return;
    if (e.code === 'Digit1') {
      const modes = ['cpu', 'fermo', 'parata', 'parataBassa', 'salta'];
      training.dummy = modes[(modes.indexOf(training.dummy) + 1) % modes.length];
    }
    if (e.code === 'Digit2') training.hitbox = !training.hitbox;
    if (e.code === 'Digit3') {
      G.fight.fighters[0].x = 180; G.fight.fighters[1].x = 460;
      G.fight.fighters.forEach(fg => { fg.hp = PF.fightCore.HP_MAX; fg.enter('idle'); });
    }
  });
}

PF.game = { G, update, draw, init, setScene };
})();
