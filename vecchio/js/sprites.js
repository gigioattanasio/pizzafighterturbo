/* Pizza Fighter: Turbo Edition — procedural sprite renderer ("hi-bit" skeletal system).
   Shared by game and editor. Renders a pizzaiolo from look-params with keyframed poses,
   easing, squash & stretch. Falls back to user bitmap sheets when provided. */
(function () {
'use strict';
const PF = window.PF = window.PF || {};

/* Animation table: total frames @60fps, loop flag. */
const ANIMS = {
  idle:      { f: 64, loop: 1 }, walkF: { f: 32, loop: 1 }, walkB: { f: 32, loop: 1 },
  dash:      { f: 14 }, backdash: { f: 14 }, jump: { f: 24 }, fall: { f: 24 },
  crouch:    { f: 12, loop: 1 },
  atkSL: { f: 16 }, atkSM: { f: 24 }, atkSH: { f: 37 },
  atkCL: { f: 16 }, atkCM: { f: 24 }, atkCH: { f: 36 },
  atkAL: { f: 20 }, atkAM: { f: 24 }, atkAH: { f: 28 },
  grab: { f: 28 }, block: { f: 12, loop: 1 }, blockC: { f: 12, loop: 1 },
  parry: { f: 16 }, hitL: { f: 16 }, hitH: { f: 26 }, dizzy: { f: 48, loop: 1 },
  knockdown: { f: 44 }, ko: { f: 80, loop: 1 }, win: { f: 96, loop: 1 },
  taunt: { f: 64 }, special: { f: 34 }, super: { f: 60 }, intro: { f: 60 }
};

const TAU = Math.PI * 2;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const easeOut = t => 1 - Math.pow(1 - t, 3);
const easeIn = t => t * t * t;
const easeInOut = t => t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;

/* Color helpers: 3+ tones per material. */
function sh(hex, amt) { // amt -1..1 (dark..light)
  const n = parseInt(hex.slice(1), 16);
  let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  const f = amt < 0 ? 1 + amt : 1, t = amt > 0 ? amt : 0;
  r = clamp(Math.round(r * f + (255 - r * f) * t), 0, 255);
  g = clamp(Math.round(g * f + (255 - g * f) * t), 0, 255);
  b = clamp(Math.round(b * f + (255 - b * f) * t), 0, 255);
  return `rgb(${r},${g},${b})`;
}

/* ------------------------------------------------------------- pose engine
   Returns joint configuration for a given animation frame.
   Angles: 0 = pointing down for legs, forward-horizontal reference for arms. */
function computePose(anim, f, char, fd) {
  const L = char.look || {};
  const build = L.build == null ? 0.5 : L.build;
  const p = {
    crouch: 0, rootY: 0, rot: 0, lean: 0, sqX: 1, sqY: 1,
    headTilt: 0, mood: 'idle', sway: f * 0.06,
    armF: { a1: 0.35, a2: 0.5, ext: 0 }, armB: { a1: -0.2, a2: 0.6, ext: 0 },
    legF: { a1: 0.12, a2: 0.1 }, legB: { a1: -0.12, a2: 0.15 },
    breathe: 0
  };
  const t = f; // frame counter
  const A = ANIMS[anim] || ANIMS.idle;
  const ph = (f % A.f) / A.f;

  function strikePose(weight, crouched, air) {
    // windup -> strike -> recover, phased by real frame data when available
    const d = fd || { st: 6 + weight * 3, ac: 4, rc: 10 + weight * 3 };
    const total = d.st + d.ac + d.rc;
    const fr = clamp(f, 0, total - 1);
    let ext = 0, wind = 0;
    if (fr < d.st) { const u = fr / d.st; wind = Math.sin(u * Math.PI) * 1; ext = -easeIn(u) * 0.6; }
    else if (fr < d.st + d.ac) { ext = easeOut((fr - d.st) / Math.max(1, d.ac)); }
    else { ext = 1 - easeInOut((fr - d.st - d.ac) / Math.max(1, d.rc)); }
    const reach = 0.9 + weight * 0.5;
    p.armF = { a1: lerp(0.3, -0.1, ext) - wind * 0.9, a2: lerp(0.6, 0.05, ext), ext: ext * reach };
    p.armB = { a1: -0.3 - ext * 0.4, a2: 0.7, ext: 0 };
    p.lean = ext * (0.12 + weight * 0.1) - wind * 0.1;
    p.sqX = 1 + ext * 0.06 * (weight + 1); p.sqY = 1 - ext * 0.05 * (weight + 1);
    if (weight >= 2) { // heavy: both arms
      p.armB = { a1: p.armF.a1 + 0.15, a2: p.armF.a2 + 0.1, ext: ext * reach * 0.9 };
      p.legF.a1 = 0.35; p.legB.a1 = -0.3;
    }
    if (crouched) { p.crouch = 0.75; p.armF.a1 += 0.25; }
    if (air) { p.armF.a1 += 0.7; p.legF = { a1: 0.5, a2: 0.9 }; p.legB = { a1: -0.3, a2: 1.1 }; p.crouch = 0; }
    p.mood = 'angry';
  }

  switch (anim) {
    case 'idle':
      p.breathe = Math.sin(ph * TAU) * 1;
      p.rootY = Math.sin(ph * TAU) * 1.2;
      p.sqY = 1 + Math.sin(ph * TAU) * 0.012;
      p.armF.a1 += Math.sin(ph * TAU) * 0.06;
      p.armB.a1 += Math.cos(ph * TAU) * 0.06;
      break;
    case 'walkF': case 'walkB': {
      const s = anim === 'walkF' ? 1 : -1;
      const w = Math.sin(ph * TAU), w2 = Math.sin(ph * TAU + Math.PI);
      p.legF = { a1: w * 0.55 * s, a2: Math.max(0, -w * s) * 0.9 + 0.1 };
      p.legB = { a1: w2 * 0.55 * s, a2: Math.max(0, -w2 * s) * 0.9 + 0.1 };
      p.armF.a1 = 0.3 + w2 * 0.3 * s; p.armB.a1 = -0.2 + w * 0.3 * s;
      p.rootY = Math.abs(Math.cos(ph * TAU)) * -2;
      p.lean = 0.05 * s;
      break;
    }
    case 'dash': case 'backdash': {
      const s = anim === 'dash' ? 1 : -1;
      p.lean = 0.35 * s; p.crouch = 0.25;
      p.armF = { a1: -0.9 * s, a2: 0.8, ext: 0 }; p.armB = { a1: -1.1 * s, a2: 0.9, ext: 0 };
      p.legF = { a1: 0.7 * s, a2: 0.7 }; p.legB = { a1: -0.6 * s, a2: 0.5 };
      break;
    }
    case 'jump':
      p.legF = { a1: 0.4, a2: 0.8 }; p.legB = { a1: -0.2, a2: 1.2 };
      p.armF = { a1: -1.6, a2: 0.4, ext: 0.2 }; p.armB = { a1: -1.9, a2: 0.5, ext: 0.2 };
      p.sqY = 1.06; p.sqX = 0.96;
      break;
    case 'fall':
      p.legF = { a1: 0.3, a2: 0.5 }; p.legB = { a1: -0.35, a2: 0.6 };
      p.armF = { a1: -2.4, a2: 0.3, ext: 0.1 }; p.armB = { a1: -2.7, a2: 0.3, ext: 0.1 };
      break;
    case 'crouch':
      p.crouch = 0.8; p.armF.a2 = 0.9; p.armB.a2 = 0.9;
      break;
    case 'atkSL': strikePose(0, false, false); break;
    case 'atkSM': strikePose(1, false, false); break;
    case 'atkSH': strikePose(2, false, false); break;
    case 'atkCL': strikePose(0, true, false); break;
    case 'atkCM': strikePose(1, true, false); break;
    case 'atkCH': strikePose(2, true, false); p.armF.a1 += 0.5; break; // sweep: low swing
    case 'atkAL': strikePose(0, false, true); break;
    case 'atkAM': strikePose(1, false, true); break;
    case 'atkAH': strikePose(2, false, true); break;
    case 'grab': {
      const e = easeOut(clamp(f / 10, 0, 1)) * (f > 20 ? (1 - (f - 20) / 8) : 1);
      p.armF = { a1: -0.05, a2: 0.15, ext: e * 1.1 }; p.armB = { a1: 0.05, a2: 0.2, ext: e * 1.0 };
      p.lean = e * 0.2; p.mood = 'angry';
      break;
    }
    case 'block':
      p.armF = { a1: -0.15, a2: 1.5, ext: 0.15 }; p.armB = { a1: 0.1, a2: 1.6, ext: 0.1 };
      p.lean = -0.08; p.mood = 'tense';
      break;
    case 'blockC':
      p.crouch = 0.8; p.armF = { a1: 0.1, a2: 1.5, ext: 0.15 }; p.armB = { a1: 0.3, a2: 1.5, ext: 0.1 };
      p.mood = 'tense';
      break;
    case 'parry': {
      const e = easeOut(clamp(f / 5, 0, 1));
      p.armF = { a1: 1.2 * e + 0.2, a2: 0.2, ext: e * 0.55 };
      p.armB = { a1: 1.0 * e - 0.2, a2: 0.2, ext: e * 0.55 };
      p.lean = 0.1; p.mood = 'smirk'; p.sqY = 1.03;
      break;
    }
    case 'hitL': {
      const e = Math.sin(clamp(f / 16, 0, 1) * Math.PI);
      p.lean = -0.25 * e; p.headTilt = -0.3 * e; p.mood = 'hurt';
      p.armF.a1 = -0.8 * e + 0.3; p.armB.a1 = -1 * e - 0.2;
      break;
    }
    case 'hitH': {
      const e = Math.sin(clamp(f / 26, 0, 1) * Math.PI);
      p.lean = -0.5 * e; p.headTilt = -0.5 * e; p.mood = 'hurt';
      p.rootY = -6 * e; p.sqX = 1 - 0.08 * e;
      p.armF = { a1: -1.4 * e + 0.3, a2: 0.4, ext: 0.2 }; p.armB = { a1: -1.6 * e - 0.2, a2: 0.4, ext: 0.2 };
      break;
    }
    case 'dizzy': {
      p.rot = Math.sin(ph * TAU * 2) * 0.08;
      p.headTilt = Math.sin(ph * TAU * 2) * 0.25;
      p.armF = { a1: -0.5, a2: 0.3, ext: 0.1 }; p.armB = { a1: -0.7, a2: 0.3, ext: 0.1 };
      p.mood = 'dizzy';
      break;
    }
    case 'knockdown': {
      const u = clamp(f / 44, 0, 1);
      const b = Math.abs(Math.sin(u * Math.PI * 2.5)) * (1 - u); // bounces
      p.rot = -easeOut(clamp(u * 2, 0, 1)) * 1.45;
      p.rootY = -b * 26 - (1 - u) * 4;
      p.armF = { a1: -1.8, a2: 0.3, ext: 0.2 }; p.armB = { a1: -2.1, a2: 0.4, ext: 0.2 };
      p.legF = { a1: 0.3, a2: 0.4 }; p.legB = { a1: -0.2, a2: 0.5 };
      p.mood = 'ko';
      break;
    }
    case 'ko':
      p.rot = -1.5; p.rootY = -2 + Math.sin(ph * TAU) * 0.6;
      p.armF = { a1: -2.2, a2: 0.2, ext: 0.1 }; p.armB = { a1: 0.4, a2: 0.3, ext: 0 };
      p.mood = 'ko';
      break;
    case 'win': {
      // per-character victory variant chosen by id hash
      const h = (char.id || '').split('').reduce((a, c) => a + c.charCodeAt(0), 0) % 3;
      const bounce = Math.abs(Math.sin(ph * TAU * 2));
      if (h === 0) { // fist pump
        p.armF = { a1: -2.9, a2: 0.2, ext: 0.3 }; p.armB = { a1: 0.3, a2: 0.6, ext: 0 };
        p.rootY = -bounce * 6; p.mood = 'happy';
      } else if (h === 1) { // bow / zen
        p.lean = 0.3 + Math.sin(ph * TAU) * 0.08; p.armF = { a1: 0.5, a2: 0.3, ext: 0 }; p.armB = { a1: 0.5, a2: 0.3, ext: 0 };
        p.mood = 'smirk';
      } else { // phone selfie / wave
        p.armF = { a1: -2.4, a2: -0.5, ext: 0.4 }; p.armB = { a1: -1.2 + Math.sin(ph * TAU * 3) * 0.3, a2: 0.4, ext: 0.1 };
        p.rootY = -bounce * 3; p.mood = 'happy';
      }
      break;
    }
    case 'taunt': {
      const w = Math.sin(ph * TAU * 2);
      p.armF = { a1: -0.4 + w * 0.15, a2: 0.1, ext: 0.9 }; // pointing
      p.armB = { a1: 0.9, a2: 1.2, ext: 0 }; // hand on hip
      p.headTilt = w * 0.1; p.lean = 0.12; p.rootY = Math.abs(w) * -2;
      p.mood = 'smirk';
      break;
    }
    case 'special': {
      const e = easeOut(clamp(f / 12, 0, 1)) * (f > 22 ? Math.max(0, 1 - (f - 22) / 10) : 1);
      p.armF = { a1: -0.2, a2: 0.05, ext: e * 1.3 }; p.armB = { a1: -0.4, a2: 0.1, ext: e * 1.2 };
      p.lean = e * 0.25; p.crouch = 0.15 * e; p.mood = 'angry';
      p.sqX = 1 + e * 0.08; p.sqY = 1 - e * 0.06;
      break;
    }
    case 'super': {
      const u = ph;
      const e = u < 0.4 ? easeOut(u / 0.4) : 1;
      p.armF = { a1: lerp(0.3, -2.9, e), a2: 0.15, ext: e * 0.5 };
      p.armB = { a1: lerp(-0.2, -3.1, e), a2: 0.15, ext: e * 0.5 };
      p.rootY = -e * 8; p.sqY = 1 + e * 0.08; p.sqX = 1 - e * 0.05;
      p.mood = 'angry'; p.headTilt = -0.15 * e;
      break;
    }
    case 'intro': {
      const e = easeOut(clamp(f / 30, 0, 1));
      p.armF = { a1: lerp(-2.8, 0.35, e), a2: 0.5, ext: 0 };
      p.rootY = (1 - e) * -30; p.mood = 'smirk';
      break;
    }
  }
  // heavy builds bounce more
  p.breathe *= (0.7 + build * 0.6);
  return p;
}

/* ------------------------------------------------------------- bitmap cache */
const imgCache = {};
function preload(char) {
  if (!char.bitmaps) return;
  for (const anim in char.bitmaps) {
    const b = char.bitmaps[anim];
    if (b && b.src && !imgCache[b.src]) {
      const im = new Image();
      im.onload = () => { b.loaded = true; };
      im.src = b.src;
      imgCache[b.src] = im;
      b.img = im;
    } else if (b && b.src) { b.img = imgCache[b.src]; b.loaded = true; }
  }
}

/* ------------------------------------------------------------- drawing */
function line(ctx, x1, y1, x2, y2, w, col, hi) {
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#241a12'; ctx.lineWidth = w + 2.5;
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  ctx.strokeStyle = col; ctx.lineWidth = w;
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  if (hi) {
    ctx.strokeStyle = sh(col.startsWith('#') ? col : '#888888', 0.3);
    if (!col.startsWith('#')) ctx.strokeStyle = 'rgba(255,255,255,.35)';
    ctx.lineWidth = Math.max(1, w * 0.3);
    ctx.beginPath(); ctx.moveTo(x1 - 1, y1 - 1); ctx.lineTo(x2 - 1, y2 - 1); ctx.stroke();
  }
}

function drawHead(ctx, L, mood, sway, tilt) {
  const skin = L.skin, hc = (L.hair && L.hair.color) || '#333';
  ctx.save();
  ctx.rotate(tilt || 0);
  // skull
  ctx.fillStyle = '#241a12'; ctx.beginPath(); ctx.arc(0, 0, 12.5, 0, TAU); ctx.fill();
  ctx.fillStyle = skin; ctx.beginPath(); ctx.arc(0, 0, 11.5, 0, TAU); ctx.fill();
  ctx.fillStyle = sh(skin, -0.18); ctx.beginPath(); ctx.arc(0, 2.5, 10.5, 0.15 * Math.PI, 0.85 * Math.PI); ctx.fill();
  // ear
  ctx.fillStyle = sh(skin, -0.1); ctx.beginPath(); ctx.arc(-9, 1, 2.5, 0, TAU); ctx.fill();
  // nose
  ctx.fillStyle = sh(skin, -0.22); ctx.beginPath(); ctx.arc(10, 1.5, 2.6, 0, TAU); ctx.fill();
  ctx.fillStyle = skin; ctx.beginPath(); ctx.arc(10.5, 0.8, 2.2, 0, TAU); ctx.fill();
  // eyes by mood
  const ex = 5.5, ey = -2.5;
  ctx.fillStyle = '#fff';
  if (mood === 'ko' || mood === 'dizzy') {
    ctx.strokeStyle = '#241a12'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(ex - 2, ey - 2); ctx.lineTo(ex + 2, ey + 2);
    ctx.moveTo(ex + 2, ey - 2); ctx.lineTo(ex - 2, ey + 2); ctx.stroke(); // X eyes
  } else {
    ctx.beginPath(); ctx.ellipse(ex, ey, 2.6, mood === 'hurt' ? 1.2 : 3, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#1c1410';
    const pr = mood === 'angry' ? 1.6 : 1.3;
    ctx.beginPath(); ctx.arc(ex + 0.8, ey + (mood === 'happy' || mood === 'smirk' ? 0.5 : 0), pr, 0, TAU); ctx.fill();
  }
  // brows
  ctx.strokeStyle = hc; ctx.lineWidth = 1.8;
  ctx.beginPath();
  if (mood === 'angry') { ctx.moveTo(ex - 3, ey - 4.5); ctx.lineTo(ex + 3, ey - 2.5); }
  else if (mood === 'hurt') { ctx.moveTo(ex - 3, ey - 3); ctx.lineTo(ex + 3, ey - 5.5); }
  else { ctx.moveTo(ex - 3, ey - 4.5); ctx.lineTo(ex + 3, ey - 4.5); }
  ctx.stroke();
  // mouth
  ctx.strokeStyle = '#241a12'; ctx.lineWidth = 1.6; ctx.beginPath();
  if (mood === 'happy' || mood === 'smirk') ctx.arc(4, 4, 3.5, 0.15 * Math.PI, 0.85 * Math.PI);
  else if (mood === 'angry') { ctx.moveTo(1, 6.5); ctx.lineTo(8, 5.5); }
  else if (mood === 'hurt' || mood === 'ko') ctx.arc(5, 6, 2.2, 0, TAU);
  else if (mood === 'dizzy') { ctx.moveTo(2, 6); ctx.quadraticCurveTo(4, 4.5, 6, 6); ctx.quadraticCurveTo(8, 7.5, 9, 6); }
  else { ctx.moveTo(2, 5.5); ctx.lineTo(8, 5.5); }
  ctx.stroke();
  // facial hair
  const mo = L.moustache, bd = L.beard;
  if (mo === 'folti') { ctx.fillStyle = hc; ctx.fillRect(2, 2.2, 8.5, 2.6); }
  else if (mo === 'sottili') { ctx.fillStyle = hc; ctx.fillRect(3, 2.6, 7, 1.2); }
  else if (mo === 'pizzetto') { ctx.fillStyle = hc; ctx.beginPath(); ctx.arc(5, 9.5, 2.4, 0, TAU); ctx.fill(); }
  if (bd === 'corta') { ctx.fillStyle = sh(hc, 0.1); ctx.beginPath(); ctx.arc(2, 5, 8.5, 0.05 * Math.PI, 0.95 * Math.PI); ctx.fill(); ctx.fillStyle = skin; ctx.beginPath(); ctx.arc(3, 3, 8.5, 0.1 * Math.PI, 0.9 * Math.PI); ctx.fill(); }
  else if (bd === 'lunga') {
    ctx.fillStyle = hc; ctx.beginPath();
    ctx.moveTo(-6, 4); ctx.quadraticCurveTo(2, 26 + sway * 2, 8, 6); ctx.quadraticCurveTo(2, 12, -6, 4); ctx.fill();
  }
  // hair
  const hs = L.hair && L.hair.style;
  ctx.fillStyle = hc;
  if (hs === 'crespo') { for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.arc(i * 4.5, -9, 4.5, 0, TAU); ctx.fill(); } }
  else if (hs === 'ciuffo') { ctx.beginPath(); ctx.moveTo(-11, -4); ctx.quadraticCurveTo(-6, -15, 10, -10); ctx.quadraticCurveTo(4, -8, -2, -5); ctx.closePath(); ctx.fill(); }
  else if (hs === 'lunghi') { ctx.beginPath(); ctx.moveTo(-11, -6); ctx.quadraticCurveTo(0, -16, 11, -6); ctx.lineTo(11, 2); ctx.quadraticCurveTo(0, -4, -11, 2); ctx.closePath(); ctx.fill(); ctx.fillRect(-12, -6, 4, 16); }
  else if (hs === 'stempiato') { ctx.beginPath(); ctx.arc(0, -2, 11.8, Math.PI, TAU); ctx.fill(); ctx.fillStyle = skin; ctx.beginPath(); ctx.ellipse(4, -9, 6, 4, -0.3, 0, TAU); ctx.fill(); }
  else if (hs === 'pelato') { ctx.fillStyle = sh(skin, 0.22); ctx.beginPath(); ctx.ellipse(0, -6, 8, 4.5, 0, 0, TAU); ctx.fill(); }
  // hat
  const hat = L.hat || { type: 'none' };
  if (hat.type === 'toque') {
    const bend = 3 + (sway || 0) * 2 + (tilt || 0) * 10;
    ctx.fillStyle = '#241a12'; ctx.beginPath(); ctx.ellipse(0, -10, 12, 4.5, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = hat.color; ctx.beginPath(); ctx.ellipse(0, -10.5, 11, 4, 0, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-9, -11);
    ctx.quadraticCurveTo(-11 - bend, -30, -2 - bend, -32);
    ctx.quadraticCurveTo(9 - bend * 0.5, -30, 9, -11); ctx.closePath(); ctx.fill();
    ctx.fillStyle = sh(hat.color, -0.15); ctx.beginPath();
    ctx.moveTo(3, -11); ctx.quadraticCurveTo(8 - bend * 0.5, -28, 9, -11); ctx.closePath(); ctx.fill();
    ctx.fillStyle = sh(hat.color, 0.25); ctx.beginPath();
    ctx.arc(-3 - bend * 0.7, -27, 3.5, 0, TAU); ctx.fill();
  } else if (hat.type === 'coppola') {
    ctx.fillStyle = '#241a12'; ctx.beginPath(); ctx.ellipse(2, -8.5, 13, 4, -0.12, 0, TAU); ctx.fill();
    ctx.fillStyle = hat.color; ctx.beginPath(); ctx.ellipse(1, -9.5, 12, 3.6, -0.12, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(-2, -11, 9, 5, -0.1, Math.PI, TAU); ctx.fill();
  } else if (hat.type === 'bandana') {
    ctx.fillStyle = hat.color; ctx.beginPath(); ctx.arc(0, -3, 11.8, Math.PI * 1.05, TAU * 0.97); ctx.fill();
    ctx.fillRect(-12, -9, 24, 4.5);
    ctx.beginPath(); ctx.moveTo(-11, -6); ctx.lineTo(-17 - (sway || 0) * 2, 2); ctx.lineTo(-13, 3); ctx.closePath(); ctx.fill();
  }
  // glasses
  if (L.accessory === 'glasses') {
    ctx.strokeStyle = '#181818'; ctx.lineWidth = 1.6;
    ctx.strokeRect(ex - 4.5, ey - 4, 7.5, 6.5);
    ctx.beginPath(); ctx.moveTo(ex - 4.5, ey - 1); ctx.lineTo(-10, ey - 2); ctx.stroke();
    ctx.fillStyle = 'rgba(180,220,255,.28)'; ctx.fillRect(ex - 4.5, ey - 4, 7.5, 6.5);
  }
  ctx.restore();
}

function draw(ctx, char, anim, f, opts) {
  opts = opts || {};
  const L = char.look || {};
  preload(char);
  const s = (L.scale || 1) * (opts.scale || 1);
  // bitmap sheet override
  const bm = char.bitmaps && char.bitmaps[anim];
  if (bm && bm.loaded && bm.img) {
    const fw = bm.fw || (bm.img.width / (bm.frames || 1)), fh = bm.fh || bm.img.height;
    const idx = Math.min((bm.frames || 1) - 1, Math.floor(f / Math.max(1, (ANIMS[anim] || ANIMS.idle).f) * (bm.frames || 1)));
    const hgt = 124 * s;
    ctx.save();
    ctx.translate(opts.x || 0, opts.y || 0);
    if (opts.flip) ctx.scale(-1, 1);
    ctx.globalAlpha = opts.alpha == null ? 1 : opts.alpha;
    ctx.drawImage(bm.img, idx * fw, 0, fw, fh, -hgt * fw / fh / 2, -hgt, hgt * fw / fh, hgt);
    ctx.restore();
    return;
  }
  const fd = opts.fd;
  const p = computePose(anim, f, char, fd);
  const build = L.build == null ? 0.5 : L.build;
  const g = 0.75 + build * 0.75; // girth factor
  const legL = 44 * s, thL = legL * 0.52, snL = legL * 0.48;
  const torL = 40 * s, headR = 12 * s;
  const cr = p.crouch;
  const hipH = (legL * (1 - 0.42 * cr));
  const sway = Math.sin((opts.t != null ? opts.t : f) * 0.06 + (opts.seed || 0)) * (1 + build);
  ctx.save();
  ctx.translate(opts.x || 0, opts.y || 0);
  if (opts.flip) ctx.scale(-1, 1);
  ctx.globalAlpha = opts.alpha == null ? 1 : opts.alpha;
  ctx.translate(0, p.rootY * s);
  ctx.rotate(p.rot || 0);
  ctx.scale(p.sqX, p.sqY);

  const hipX = 0, hipY = -hipH;
  const shH = hipH + torL * (1 - 0.25 * cr);
  const shX = (p.lean * 30) * s, shY = -shH;

  function leg(a1, a2, back) {
    const px = hipX + (back ? -2 : 2) * g * s, py = hipY;
    const kx = px + Math.sin(a1) * thL, ky = py + Math.cos(a1) * thL * (1 - 0.3 * cr);
    const fx = kx + Math.sin(a1 + a2) * snL, fy = ky + Math.cos(a1 + a2) * snL;
    line(ctx, px, py, kx, ky, 8 * g * s, L.pants, true);
    line(ctx, kx, ky, fx, fy, 7 * g * s, sh(L.pants, -0.15), false);
    // shoe
    ctx.fillStyle = '#241a12'; ctx.beginPath(); ctx.ellipse(fx + 3 * s, fy - 1 * s, 6.5 * s, 3.6 * s, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = L.shoes; ctx.beginPath(); ctx.ellipse(fx + 3 * s, fy - 2 * s, 5.8 * s, 3 * s, 0, 0, TAU); ctx.fill();
  }
  function arm(a, back) {
    const ext = a.ext || 0;
    const φ1 = a.a1 + ext * Math.PI / 2;
    const φ2 = φ1 + a.a2 * (1 - ext * 0.85);
    const up = 13 * s * (1 + ext * 0.25), fo = 12 * s * (1 + ext * 0.3);
    const sx = shX + (back ? -3 : 3) * g * s, sy = shY + 2 * s;
    const ex = sx + Math.sin(φ1) * up, ey = sy + Math.cos(φ1) * up;
    const hx = ex + Math.sin(φ2) * fo, hy = ey + Math.cos(φ2) * fo;
    line(ctx, sx, sy, ex, ey, 6.5 * g * s, L.shirt, true);
    line(ctx, ex, ey, hx, hy, 5.5 * g * s, L.skin, false);
    // hand
    ctx.fillStyle = '#241a12'; ctx.beginPath(); ctx.arc(hx, hy, 4.2 * s, 0, TAU); ctx.fill();
    ctx.fillStyle = L.skin; ctx.beginPath(); ctx.arc(hx, hy, 3.5 * s, 0, TAU); ctx.fill();
    if (!back && L.accessory === 'watch') {
      ctx.fillStyle = '#d4af37'; ctx.beginPath(); ctx.arc(ex + Math.sin(φ2) * 3, ey + Math.cos(φ2) * 3, 2.4 * s, 0, TAU); ctx.fill();
    }
    if (!back && L.accessory === 'tattoo') {
      ctx.strokeStyle = '#2a4a6a'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.arc((ex + hx) / 2, (ey + hy) / 2, 2.5 * s, 0, Math.PI * 1.5); ctx.stroke();
    }
    return { hx, hy };
  }

  leg(p.legB.a1, p.legB.a2, true);
  arm(p.armB, true);

  // torso
  const tw = 13 * g * s;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(hipX - tw * 0.85, hipY + 4 * s);
  ctx.quadraticCurveTo((hipX + shX) / 2 - tw * 1.15 - p.lean * 8 * s, (hipY + shY) / 2, shX - tw, shY);
  ctx.lineTo(shX + tw, shY);
  ctx.quadraticCurveTo((hipX + shX) / 2 + tw * 1.15, (hipY + shY) / 2, hipX + tw * 0.85, hipY + 4 * s);
  ctx.closePath();
  ctx.fillStyle = '#241a12'; ctx.lineWidth = 3; ctx.strokeStyle = '#241a12'; ctx.stroke();
  ctx.fillStyle = L.shirt; ctx.fill();
  // torso shading
  ctx.save(); ctx.clip();
  ctx.fillStyle = sh(L.shirt, -0.22); ctx.fillRect(shX - tw - 4, shY - 4, tw * 0.8, shH + 12);
  ctx.fillStyle = 'rgba(255,255,255,.18)'; ctx.fillRect(shX + tw * 0.4, shY, tw * 0.5, shH + 8);
  ctx.restore();
  // apron with sway
  const aw = tw * 0.8, swayX = sway * (2 + build * 2) * s * (1 + Math.abs(p.lean) * 2);
  ctx.beginPath();
  ctx.moveTo(shX - aw, shY + 6 * s);
  ctx.lineTo(shX + aw, shY + 6 * s);
  ctx.lineTo(hipX + aw * 0.7 + swayX, hipY + 14 * s);
  ctx.lineTo(hipX - aw * 0.7 + swayX, hipY + 14 * s);
  ctx.closePath();
  ctx.fillStyle = '#241a12'; ctx.lineWidth = 2.5; ctx.strokeStyle = '#241a12'; ctx.stroke();
  ctx.fillStyle = L.apron; ctx.fill();
  ctx.strokeStyle = sh(L.apron, -0.25); ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(shX - aw, shY + 6 * s); ctx.lineTo(shX - aw - 4 * s, shY - 2 * s);
  ctx.moveTo(shX + aw, shY + 6 * s); ctx.lineTo(shX + aw + 2 * s, shY - 2 * s); ctx.stroke();
  // flour dust stain
  ctx.fillStyle = 'rgba(255,255,255,.35)';
  ctx.beginPath(); ctx.arc(shX - aw * 0.3, shY + 18 * s, 4 * s, 0, TAU); ctx.fill();
  // gold chain accessory
  if (L.accessory === 'chain') {
    ctx.strokeStyle = '#d4af37'; ctx.lineWidth = 2 * s;
    const cy = shY + 10 * s;
    ctx.beginPath(); ctx.moveTo(shX - tw * 0.7, cy - 4 * s);
    ctx.quadraticCurveTo(shX + sway * s, cy + 8 * s, shX + tw * 0.7, cy - 4 * s); ctx.stroke();
    ctx.fillStyle = '#d4af37'; ctx.beginPath(); ctx.arc(shX + sway * s, cy + 8 * s, 2.6 * s, 0, TAU); ctx.fill();
  }
  // head
  const hx = shX + p.lean * 8 * s, hy = shY - headR - 2 * s;
  ctx.translate(hx, hy);
  ctx.scale(s, s);
  drawHead(ctx, L, p.mood, sway, p.headTilt);
  ctx.scale(1 / s, 1 / s);
  ctx.translate(-hx, -hy);

  const frontHand = arm(p.armF, false);
  leg(p.legF.a1, p.legF.a2, false);
  ctx.restore();

  /* ------- overlay effects (screen space) ------- */
  ctx.save();
  ctx.translate(opts.x || 0, opts.y || 0);
  if (opts.flip) ctx.scale(-1, 1);
  if (opts.dizzy) { // orbiting pizzette
    for (let i = 0; i < 3; i++) {
      const a = f * 0.09 + i * TAU / 3;
      const px = Math.cos(a) * 22 * s, py = -118 * s + Math.sin(a) * 7 * s;
      drawPizzetta(ctx, px, py, 5 * s, f * 0.2 + i);
    }
  }
  if (opts.parryFlash) {
    const e = opts.parryFlash;
    ctx.globalAlpha = e;
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 3;
    for (let i = 0; i < 6; i++) {
      const a = i * TAU / 6 + 0.3;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 20 * s, -70 * s + Math.sin(a) * 20 * s);
      ctx.lineTo(Math.cos(a) * (30 + 18 * (1 - e)) * s, -70 * s + Math.sin(a) * (30 + 18 * (1 - e)) * s);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  if (opts.aura) {
    const g2 = ctx.createRadialGradient(0, -60 * s, 4, 0, -60 * s, 80 * s);
    g2.addColorStop(0, opts.aura); g2.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = 0.7; ctx.fillStyle = g2;
    ctx.fillRect(-90 * s, -150 * s, 180 * s, 170 * s);
    ctx.globalAlpha = 1;
  }
  ctx.restore();

  // hit flash: redraw silhouette white
  if (opts.flash) {
    ctx.save();
    ctx.globalAlpha = clamp(opts.flash, 0, 1) * 0.85;
    ctx.globalCompositeOperation = 'lighter';
    ctx.translate(opts.x || 0, opts.y || 0);
    if (opts.flip) ctx.scale(-1, 1);
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.ellipse(0, -60 * s, 26 * g * s, 62 * s, 0, 0, TAU); ctx.fill();
    ctx.restore();
  }
}

/* Mini pizza used for dizzy stars and projectiles. */
function drawPizzetta(ctx, x, y, r, rot) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot || 0);
  ctx.fillStyle = '#241a12'; ctx.beginPath(); ctx.arc(0, 0, r + 1, 0, TAU); ctx.fill();
  ctx.fillStyle = '#e8b84a'; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
  ctx.fillStyle = '#d4552e';
  ctx.beginPath(); ctx.arc(-r * 0.3, -r * 0.2, r * 0.32, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.arc(r * 0.35, r * 0.25, r * 0.3, 0, TAU); ctx.fill();
  ctx.fillStyle = '#f5efe0';
  ctx.beginPath(); ctx.arc(r * 0.1, -r * 0.4, r * 0.22, 0, TAU); ctx.fill();
  ctx.fillStyle = '#3a6a2a'; ctx.fillRect(-1, -1, 2, 2);
  ctx.restore();
}

/* ------------------------------------------------------------- portrait */
const portCache = {};
function portrait(char, mood) {
  mood = mood || 'idle';
  const key = char.id + '|' + mood + '|' + JSON.stringify([char.look && char.look.shirt, char.look && char.look.hat]);
  if (portCache[key]) return portCache[key];
  const cv = document.createElement('canvas');
  cv.width = 96; cv.height = 96;
  const ctx = cv.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  // backdrop
  const g = ctx.createLinearGradient(0, 0, 0, 96);
  g.addColorStop(0, sh(char.look.shirt, 0.1)); g.addColorStop(1, sh(char.look.shirt, -0.5));
  ctx.fillStyle = g; ctx.fillRect(0, 0, 96, 96);
  ctx.save();
  ctx.translate(48, 62); ctx.scale(3.1, 3.1);
  drawHead(ctx, char.look, mood, 0, mood === 'hurt' ? -0.15 : 0);
  ctx.restore();
  // shoulders
  ctx.fillStyle = '#241a12'; ctx.beginPath(); ctx.ellipse(48, 104, 40, 18, 0, Math.PI, TAU); ctx.fill();
  ctx.fillStyle = char.look.apron; ctx.beginPath(); ctx.ellipse(48, 103, 38, 16, 0, Math.PI, TAU); ctx.fill();
  portCache[key] = cv;
  return cv;
}
function clearPortraitCache() { for (const k in portCache) delete portCache[k]; }

PF.sprites = { ANIMS, draw, portrait, preload, computePose, drawPizzetta, sh, clearPortraitCache };
})();
